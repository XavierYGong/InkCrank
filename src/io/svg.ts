import { SVGPathData as Path } from 'svg-pathdata'
import { TAU, type Point, type Strokes } from '../core/machine.ts'
import { MAX_STROKES, MAX_VERTICES } from '../core/schedule.ts'

/** Flatten path commands locally. Never attach imported elements to the
 * document or pass the original markup to the renderer. */
export function flatten(d: string) {
  if (d.length > 360000) throw Error('tooComplex')
  const commands = new Path(d).toAbs().normalizeST().qtToC().aToC().normalizeHVZ()
  if (commands.commands.length > 18000) throw Error('tooComplex')
  const paths: Strokes = []
  let line: Point[] = []
  let count = 0
  for (const p of commands.commands) {
    if (p.type === Path.MOVE_TO) {
      line = [[p.x, p.y]]
      paths.push(line)
      count++
    } else if (p.type === Path.LINE_TO) {
      line.push([p.x, p.y])
      count++
    } else if (p.type === Path.CURVE_TO) {
      const [x, y] = line.at(-1)!
      for (let j = 1; j <= 22; j++) {
        const t = j / 22,
          r = 1 - t
        line.push([
          r ** 3 * x + 3 * r * r * t * p.x1 + 3 * r * t * t * p.x2 + t ** 3 * p.x,
          r ** 3 * y + 3 * r * r * t * p.y1 + 3 * r * t * t * p.y2 + t ** 3 * p.y,
        ])
      }
      count += 22
    }
    if (count > MAX_VERTICES || paths.length > MAX_STROKES) throw Error('tooComplex')
  }
  return paths
}

const numbers = (attr: string) =>
  Array.from(attr.matchAll(/[-+]?(?:\d*\.)?\d+(?:[eE][+-]?\d+)?/g), (m) => Number(m[0]))
function matrix(s: string) {
  const m = new DOMMatrix()
  for (const part of s.matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
    const p = numbers(part[2])
    switch (part[1]) {
      case 'matrix':
        m.multiplySelf(new DOMMatrix(p))
        break
      case 'translate':
        m.translateSelf(p[0], p[1] ?? 0)
        break
      case 'scale':
        m.scaleSelf(p[0], p[1] ?? p[0])
        break
      case 'rotate':
        m.translateSelf(p[1] ?? 0, p[2] ?? 0)
          .rotateSelf(p[0])
          .translateSelf(-(p[1] ?? 0), -(p[2] ?? 0))
        break
      case 'skewX':
        m.skewXSelf(p[0])
        break
      case 'skewY':
        m.skewYSelf(p[0])
        break
    }
  }
  return m
}

function geometry(tag: string, el: Element): Strokes {
  const get = (name: string) => Number.parseFloat(el.getAttribute(name) ?? '0') || 0
  switch (tag) {
    case 'path':
      return flatten(el.getAttribute('d') ?? '')
    case 'line':
      return [
        [
          [get('x1'), get('y1')],
          [get('x2'), get('y2')],
        ],
      ]
    case 'polyline':
    case 'polygon': {
      const p = numbers(el.getAttribute('points') ?? '')
      const line: Point[] = []
      for (let i = 0; i + 1 < p.length; i += 2) line.push([p[i], p[i + 1]])
      if (tag === 'polygon' && line.length) line.push(line[0])
      return [line]
    }
    case 'rect': {
      const x = get('x'),
        y = get('y'),
        w = get('width'),
        h = get('height')
      const rx = Math.min(w / 2, Math.max(0, get('rx') || get('ry')))
      const ry = Math.min(h / 2, Math.max(0, get('ry') || rx))
      if (!rx || !ry)
        return [
          [
            [x, y],
            [x + w, y],
            [x + w, y + h],
            [x, y + h],
            [x, y],
          ],
        ]
      const a = `a${rx} ${ry} 0 0 1 `
      return flatten(
        `M${x + rx} ${y}H${x + w - rx}${a}${rx} ${ry}V${y + h - ry}${a}${-rx} ${ry}H${x + rx}${a}${-rx} ${-ry}V${y + ry}${a}${rx} ${-ry}Z`,
      )
    }
    case 'ellipse':
    case 'circle': {
      const x = get('cx'),
        y = get('cy'),
        rx = get('rx') || get('r'),
        ry = get('ry') || get('r')
      return [
        Array.from({ length: 241 }, (_, i) => [
          x + rx * Math.cos((TAU * i) / 240),
          y + ry * Math.sin((TAU * i) / 240),
        ]),
      ]
    }
    default:
      return []
  }
}

export function readSvg(text: string) {
  if (text.length > 1000000) throw Error('tooComplex')
  if (/<!ENTITY|<!DOCTYPE[^>]*\[|<\?xml-stylesheet/i.test(text)) throw Error('invalidSvg')
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'svg') throw Error('invalidSvg')
  const out: Strokes = []
  let visited = 0,
    vertices = 0
  function walk(el: Element, parent: DOMMatrix, depth: number) {
    if (++visited > 4096 || depth > 36) throw Error('tooComplex')
    const tag = el.localName
    if (
      el.getAttribute('display') === 'none' ||
      el.getAttribute('visibility') === 'hidden' ||
      /display\s*:\s*none/.test(el.getAttribute('style') ?? '')
    )
      return
    const local = parent.multiply(matrix(el.getAttribute('transform') ?? ''))
    if (tag === 'g' || tag === 'svg' || tag === 'symbol' || tag === 'a') {
      for (const child of el.children) walk(child, local, depth + 1)
    } else if (tag === 'use') {
      const ref = el.getAttribute('href') || el.getAttribute('xlink:href')
      if (!ref?.startsWith('#')) return
      const node = doc.getElementById(ref.slice(1))
      if (node)
        walk(node, local.translate(+(el.getAttribute('x') || 0), +(el.getAttribute('y') || 0)), depth + 1)
    } else {
      const paths = geometry(tag, el)
      for (const path of paths) {
        if (path.length < 2) continue
        vertices += path.length
        if (vertices > MAX_VERTICES || out.length >= MAX_STROKES) throw Error('tooComplex')
        out.push(
          path.map(([x, y]) => [local.a * x + local.c * y + local.e, local.b * x + local.d * y + local.f]),
        )
      }
    }
  }
  walk(doc.documentElement, new DOMMatrix(), 0)
  if (!out.length) throw Error('invalidSvg')
  return out
}
