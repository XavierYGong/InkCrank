import { penPath } from '../core/art.ts'
import type { Strokes, Point } from '../core/machine.ts'
import { trace } from './trace.ts'

/** An original monoline alphabet. Each glyph enters and leaves at y=9.
 * Dots and crossbars are made on a second pass after each word. */
const alphabet: Record<string, string> = {
  a: 'C1 7 4 3 5 6 C2 4 0 11 2 11 Q4 11 5.4 5 C4 12 6 11 7 9',
  b: 'C6 -1 3 -3 2 4 Q0 10 2 11 C6 12 8 4 5 5 C3 6 4 12 7 9',
  c: 'C3 6 6 3 5 7 C4 1 -3 16 6 9',
  d: 'C1 7 4 3 5 6 C2 4 0 11 2 11 C7 10 10 -6 7 1 C5 5 3 15 8 9',
  e: 'C5 7 5 3 2 6 C-1 10 2 13 6 9',
  f: 'C8 0 4 -4 2 5 C-1 20 7 15 3 9 Q1 6 6 9',
  g: 'C3 5 5 4 5 6 C3 3 -1 12 3 10 Q5 9 6 5 C5 17 -3 18 1 14 Q2 13 8 9',
  h: 'C7 -2 4 -3 2 5 L.6 11 C4 4 6 4 5 7 C3 13 6 10 7 9',
  i: 'L3 5 C1 11 3 12 5 9 M3.5 3 L3.7 2.4',
  j: 'Q2 7 4 5 C3 16 -4 18 -2 14 Q-1 13 6 9 M4.5 3 L4.7 2.4',
  k: 'C7 -2 4 -3 2 5 L.6 11 C3 3 9 5 4 8 Q2 9 2 8 C6 7 3 13 7 9',
  l: 'C6 1 4 -3 2 3 C0 9 1 14 6 9',
  m: 'Q5 1 2 10 C6 3 7 3 6 7 L5 10 C9 3 10 4 9 8 C8 11 10 11 11 9',
  n: 'Q5 1 2 10 C6 3 8 4 6 8 C5 12 7 11 8 9',
  o: 'C4 3 6 5 5 8 C4 12 0 12 2 7 C4 3 4 11 7 9',
  p: 'Q2 7 3 5 L0 15 C2 6 7 2 6 7 C6 11 2 12 2 10 Q3 9 5 10 Q7 11 8 9',
  q: 'C3 5 5 4 5 6 C2 4 0 11 2 11 Q4 11 5.5 5 C4 20 0 16 4 12 Q6 11 8 9',
  r: 'C3 6 4 4 2 5 C1 7 4 6 5 6 C2 12 6 11 7 9',
  s: 'C2 7 5 2 4 5 C2 8 6 9 4 11 C2 12 0 10 2 10 Q4 11 6 9',
  t: 'Q7 -3 4 1 C2 5 -1 16 6 9 M1 5 L6 4',
  u: 'L3 5 C0 12 3 13 6 5 C4 12 7 10 8 9',
  v: 'L3 5 C0 15 6 10 6 6 C6 4 4 9 8 9',
  w: 'L3 5 C0 12 3 13 6 5 C3 15 10 10 10 6 C10 4 8 9 12 9',
  x: 'C5 3 3 5 5 9 Q6 12 8 9 M1 11 L7 5',
  y: 'L3 5 C0 12 3 13 6 5 C5 17 -3 18 0 14 Q2 13 8 9',
  z: 'C8 2 5 6 2 10 C9 7 0 19 0 15 Q0 13 7 9',
}

export function cursive(text: string) {
  const result: Strokes = []
  let x = 0
  for (const word of text.trim().toLowerCase().split(/\s+/)) {
    const body: Point[] = [],
      marks: Strokes = []
    for (const char of word) {
      if (!alphabet[char]) throw Error('latinOnly')
      const [main, ...others] = penPath('M0 9 ' + alphabet[char])
      const transpose = ([u, v]: Point): Point => [x + u + (9 - v) * 0.075, v]
      body.push(...main.map(transpose))
      for (const mark of others) marks.push(mark.map(transpose))
      x += main.at(-1)![0]
    }
    if (body.length > 1) result.push(body, ...marks.reverse())
    x += 4.75
  }
  return result
}

export function outlineText(value: string, serif: boolean) {
  const text = value.trim()
  if (!text) throw Error('empty')
  const face = serif
    ? 'Georgia,"Songti SC","Noto Serif CJK SC",serif'
    : 'Manrope,"PingFang SC","Noto Sans CJK SC",sans-serif'
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const font = (size: number) => `${serif ? 500 : 700} ${size}px ${face}`
  ctx.font = font(128)
  const size = Math.min(384, (128 * 950) / Math.max(1, ctx.measureText(text).width))
  canvas.width = 1120
  canvas.height = Math.ceil(size * 1.55 + 15)
  ctx.font = font(size)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.5)
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return trace(
    Uint8Array.from({ length: width * height }, (_, i) => data[i * 4 + 3]),
    width,
    height,
  )
}
