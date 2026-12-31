import { N, SPEC, lerp, type Strokes, type Point, type Pair } from './machine.ts'

export const MAX_STROKES = 80
export const MAX_VERTICES = 48000
export const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

export function bounds(lines: Strokes) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const line of lines) {
    for (const [x, y] of line) {
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
  }
  return { left, top, right, bottom, width: right - left, height: bottom - top }
}

/** Preserve aspect ratio and source stroke order. Never join unrelated contours. */
export function normalize(input: Strokes): Strokes {
  if (input.length > MAX_STROKES) throw new Error('tooManyStrokes')
  let count = 0
  const lines: Strokes = []
  for (const line of input) {
    const clean: Point[] = []
    for (const p of line) {
      if (++count > MAX_VERTICES) throw new Error('tooComplex')
      if (!Number.isFinite(p[0]) || !Number.isFinite(p[1]) || Math.max(Math.abs(p[0]), Math.abs(p[1])) > 1e8)
        throw new Error('invalidDrawing')
      if (!clean.length || distance(p, clean[clean.length - 1]) > 1e-8) clean.push(p)
    }
    if (clean.length > 1) lines.push(clean)
  }
  if (!lines.length) throw new Error('empty')
  const box = bounds(lines)
  const scale = Math.min(SPEC.travelX / box.width, SPEC.travelY / box.height)
  const cx = (box.left + box.right) / 2
  const cy = (box.top + box.bottom) / 2
  return lines.map((line) => line.map(([x, y]) => [(x - cx) * scale, (y - cy) * scale]))
}

/** A closed mechanical revolution is divided into ink and travel intervals.
 * Apportion by arc length with a lower bound per segment. Quantize the
 * cumulative allocation, not each interval, so the last index is exactly N.
 */
export function schedule(input: Strokes) {
  const lines = normalize(input)
  const intervals: { line: Point[]; lengths: number[]; ink: boolean; weight: number; min: number }[] = []
  for (let j = 0; j < lines.length; j++) {
    const line = lines[j]
    const lengths = [0]
    for (let k = 1; k < line.length; k++) lengths.push(lengths[k - 1] + distance(line[k - 1], line[k]))
    intervals.push({ line, lengths, ink: true, weight: lengths.at(-1)!, min: 5 })
    const last = line.at(-1)!
    const next = lines[(j + 1) % lines.length][0]
    const d = distance(last, next)
    if (d > 0.001 || lines.length > 1) {
      intervals.push({ line: [last, next], lengths: [0, d], ink: false, weight: d * 1.16 + 2, min: 5 })
    }
  }
  const spare = N - intervals.reduce((s, p) => s + p.min, 0)
  const total = intervals.reduce((s, p) => s + p.weight, 0)
  const coords: Pair<Float64Array> = [new Float64Array(N), new Float64Array(N)]
  const down = new Uint8Array(N)
  let cursor = 0,
    allocated = 0
  for (const { line, lengths, ink, weight, min } of intervals) {
    allocated += min + (spare * weight) / total
    const samples = Math.round(allocated) - cursor
    let k = 1
    for (let j = 0; j < samples; j++) {
      let t = j / samples
      if (ink) {
        const d = lengths.at(-1)! * t
        while (k < lengths.length - 1 && lengths[k] < d) k++
        t = (d - lengths[k - 1]) / (lengths[k] - lengths[k - 1])
      } else {
        // Continuous acceleration at the ends of every pen-up return.
        t = t ** 3 * (10 + t * (-15 + t * 6))
      }
      coords[0][cursor] = lerp(line[k - 1][0], line[k][0], t)
      coords[1][cursor] = lerp(line[k - 1][1], line[k][1], t)
      down[cursor++] = ink ? 1 : 0
    }
  }
  return { coords, down }
}
