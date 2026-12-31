import type { Point, Strokes } from '../core/machine.ts'
import { distance, MAX_STROKES } from '../core/schedule.ts'

/** Iterative Ramer–Douglas–Peucker. Repeated endpoints are permitted. */
export function simplify(line: Point[], tolerance: number) {
  if (line.length < 3) return line.slice()
  const keep = new Uint8Array(line.length)
  const stack = [0, line.length - 1]
  keep[0] = keep[line.length - 1] = 1
  while (stack.length) {
    const b = stack.pop()!,
      a = stack.pop()!
    const [x, y] = line[a],
      dx = line[b][0] - x,
      dy = line[b][1] - y
    const l = dx * dx + dy * dy
    let best = tolerance * tolerance,
      at = -1
    for (let i = a + 1; i < b; i++) {
      const u = line[i][0] - x,
        v = line[i][1] - y
      const t = l ? Math.max(0, Math.min(1, (u * dx + v * dy) / l)) : 0
      const ds = (u - t * dx) ** 2 + (v - t * dy) ** 2
      if (ds > best) {
        best = ds
        at = i
      }
    }
    if (at !== -1) {
      keep[at] = 1
      stack.push(a, at, at, b)
    }
  }
  return line.filter((_, i) => keep[i])
}

/** Continuous-coverage marching squares. Key an edge by its lower
 * grid index and orientation so adjacent cells share one crossing.
 * A padded background closes contours along all four image edges. */
export function trace(
  field: Uint8Array,
  width: number,
  height: number,
  level = 128,
  invert = false,
): Strokes {
  if (field.length !== width * height || !width || !height || width * height > 2e6)
    throw Error('invalidDrawing')
  const w = width + 2,
    h = height + 2
  const pixels = new Uint8Array(w * h)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const a = field[y * width + x]
      pixels[(y + 1) * w + x + 1] = invert ? 255 - a : a
    }
  const limit = Math.min(254.5, Math.max(0.5, Math.floor(level) - 0.5))
  const links = new Map<number, number[]>()
  const join = (a: number, b: number) => {
    if (!links.has(a)) links.set(a, [])
    if (!links.has(b)) links.set(b, [])
    links.get(a)!.push(b)
    links.get(b)!.push(a)
    if (links.size > 48000) throw Error('tooComplex')
  }
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x
      const a = pixels[i],
        b = pixels[i + 1],
        c = pixels[i + w + 1],
        d = pixels[i + w]
      const tag = (a > limit ? 1 : 0) | (b > limit ? 2 : 0) | (c > limit ? 4 : 0) | (d > limit ? 8 : 0)
      if (!tag || tag === 15) continue
      const top = 2 * i,
        right = 2 * i + 3,
        bottom = 2 * (i + w),
        left = 2 * i + 1
      switch (tag) {
        case 1:
        case 14:
          join(left, top)
          break
        case 2:
        case 13:
          join(top, right)
          break
        case 3:
        case 12:
          join(left, right)
          break
        case 4:
        case 11:
          join(right, bottom)
          break
        case 6:
        case 9:
          join(top, bottom)
          break
        case 7:
        case 8:
          join(left, bottom)
          break
        case 5:
        case 10:
          if (a + b + c + d > 4 * limit === (tag === 5)) {
            join(top, right)
            join(bottom, left)
          } else {
            join(top, left)
            join(right, bottom)
          }
      }
    }
  const point = (edge: number): Point => {
    const i = edge >> 1
    const vertical = !!(edge & 1)
    const t = (limit - pixels[i]) / (pixels[i + (vertical ? w : 1)] - pixels[i])
    return [(i % w) - 1 + (vertical ? 0 : t), Math.floor(i / w) - 1 + (vertical ? t : 0)]
  }
  const lines: Strokes = []
  while (links.size) {
    const first = links.keys().next().value!
    let edge = first,
      prev = -1
    const path: Point[] = []
    do {
      const neighbors = links.get(edge)
      if (!neighbors || neighbors.length !== 2) throw Error('invalidDrawing')
      const next = neighbors[0] === prev ? neighbors[1] : neighbors[0]
      path.push(point(edge))
      links.delete(edge)
      prev = edge
      edge = next
    } while (edge !== first)
    if (path.length < 9) continue
    path.push(path[0])
    const p = simplify(path, 0.68)
    if (p.length > 3) lines.push(p)
    if (lines.length > MAX_STROKES) throw Error('tooManyStrokes')
  }
  if (!lines.length) throw Error('empty')
  return nearFirst(lines)
}

/** Start each closed contour as near as possible to the previous lift. */
export function nearFirst(paths: Strokes) {
  const pending = paths.slice(1)
  const ordered = [paths[0]]
  while (pending.length) {
    const end = ordered.at(-1)!.at(-1)!
    let best = Infinity,
      target = 0,
      index = 0
    pending.forEach((line, i) => {
      for (let j = 0; j < line.length - 1; j++) {
        const d = distance(end, line[j])
        if (d < best) {
          best = d
          target = i
          index = j
        }
      }
    })
    const line = pending.splice(target, 1)[0]
    ordered.push([...line.slice(index, -1), ...line.slice(0, index + 1)])
  }
  return ordered
}

export interface Raster {
  values: Uint8Array
  width: number
  height: number
  light: boolean
}
export async function readRaster(file: File): Promise<Raster> {
  const bitmap = await createImageBitmap(file)
  try {
    const ratio = Math.min(880 / Math.max(bitmap.width, bitmap.height), 4)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const { width: w, height: h } = canvas
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(bitmap, 0, 0, w, h)
    const { data } = ctx.getImageData(0, 0, w, h)
    let luma = 0,
      count = 0,
      background = 0
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (x > 0 && y > 0 && x < w - 1 && y < h - 1) continue
        const p = 4 * (y * w + x)
        luma += ((data[p] * 0.2126 + data[p + 1] * 0.7152 + data[p + 2] * 0.0722) * data[p + 3]) / 255
        background += data[p + 3] / 255
        count++
      }
    const light = luma / Math.max(1, background) > 127
    const mask = background / count < 0.4
    const values = new Uint8Array(w * h)
    for (let i = 0; i < values.length; i++) {
      const p = i * 4,
        l = data[p] * 0.2126 + data[p + 1] * 0.7152 + data[p + 2] * 0.0722
      values[i] = mask ? data[p + 3] : Math.round(((light ? 255 - l : l) * data[p + 3]) / 255)
    }
    return { values, width: w, height: h, light }
  } finally {
    bitmap.close()
  }
}
