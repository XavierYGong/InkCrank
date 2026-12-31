import type { Point } from '../core/machine.ts'
import { circle, type Solid } from './solid.ts'

function plate(w: number, h: number, r: number): Point[] {
  const vertices: Point[] = []
  for (let i = 0; i < 4; i++) {
    const x = (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r),
      y = (i < 2 ? 1 : -1) * (h / 2 - r)
    for (let j = 0; j <= 10; j++) {
      const theta = ((i + j / 10) * Math.PI) / 2
      vertices.push([x + r * Math.cos(theta), y + r * Math.sin(theta)])
    }
  }
  return vertices
}

/** Bench coordinates are relative to the centre of the 162 × 100 plate.
 * Rail bolt pattern 40 × 18. Separate flat parts avoid support material. */
export function jig(): Record<string, Solid> {
  const frame = (x: number, y: number) => circle(x, y, 1.7, 48)
  const holes = (x: number) => [frame(x - 20, -9), frame(x - 20, 9), frame(x + 20, -9), frame(x + 20, 9)]
  const slider: Point[] = [
    [98, -4],
    [98, 4],
    [10, 4],
    [0, 2.55],
  ]
  for (let j = 1; j <= 28; j++) {
    const t = Math.PI * (0.5 + j / 28)
    slider.push([2.55 * Math.cos(t), 2.55 * Math.sin(t)])
  }
  slider.push([10, -4])
  return {
    base: { loops: [plate(162, 100, 5), circle(-35, 0, 3.1), ...holes(42)], height: 5 },
    pedestal: { loops: [plate(54, 28, 1.8), ...holes(0)], height: 5.8 },
    'rail-print-2': { loops: [plate(54, 9.4, 1), frame(-20, 0), frame(20, 0)], height: 3.5 },
    'bridge-print-2': { loops: [plate(12, 28, 1.3), frame(0, -9), frame(0, 9)], height: 2.5 },
    slider: { loops: [slider, circle(0, 0, 0.8, 48), circle(50, 0, 0.8, 48)], height: 3 },
    knob: { loops: [circle(0, 0, 12.2, 96, false), circle(0, 0, 3.1), circle(10, 0, 1.1)], height: 8 },
    washer: { loops: [circle(0, 0, 8, 64, false), circle(0, 0, 3.1)], height: 1 },
  }
}

/** A dimensioned gauge card at print scale, not a cutting drawing. */
export function jigCard() {
  const marks = Array.from({ length: 72 }, (_, i) => {
    const a = i * 5
    return `<g transform="rotate(${a})"><path d="M42 0h${i % 6 ? 1 : 2.3}"/>${
      i % 6 ? '' : `<text x="46" y=".9">${a}</text>`
    }</g>`
  }).join('')
  const ruler = Array.from({ length: 25 }, (_, i) => {
    const v = i - 12
    return `<path d="M${v} 0v${v % 5 ? -1.25 : -2.5}"/>${v % 5 ? '' : `<text x="${v}" y="-3.5">${v}</text>`}`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="148mm" viewBox="0 0 210 148">
  <rect width="210" height="148" fill="white"/>
  <style>text{font-family:monospace;font-size:2.4px;text-anchor:middle;fill:#172535;stroke:none}</style>
  <g transform="translate(22 20)" stroke="#172535" stroke-width=".18" fill="none">
    <text x="0" y="-7" style="font-size:4.2px;text-anchor:start">INKCRANK   /   BENCH GAUGE   +   1:1 MM</text>
    <rect width="162" height="100" rx="5"/>
    <g transform="translate(46 50)">${marks}
      <circle r="3.1"/><circle r="41" stroke-dasharray=".6 1"/>
      <path d="M-6 0H6M0 -6V6M12 0H114" stroke-dasharray="1 1"/>
      <circle cx="27.5" r="2" fill="#fab581"/>
    </g>
    <rect x="96" y="36" width="54" height="28" rx="1.8"/>
    <path d="M96 45.7h54M96 54.3h54"/>
    <g transform="translate(123.5 45.5)">${ruler}</g>
    <text x="123" y="32">ROLLER TRAVEL  /  mm</text>
    <g fill="none" stroke="#c64613">
     <path d="M73.5 50L83.5 46H171.5V54H83.5Z" stroke-dasharray="1 1"/>
     <circle cx="73.5" cy="50" r=".8"/><circle cx="123.5" cy="50" r=".8"/>
    </g>
    ${[103, 143].flatMap((x) => [41, 59].map((y) => `<circle cx="${x}" cy="${y}" r="1.7"/>`)).join('')}
    <text x="126" y="76">PIVOT (46,50)  /  IDLER (73.5,50)</text>
    <text x="126" y="81">SLIDER INDEX  +50 mm FROM IDLER</text>
    <path d="M0 108v4M0 110H50M50 108v4"/>
    <text x="25" y="116">CHECK 50 mm AT 100%</text>
    <text x="125" y="111">TURN CLOCKWISE   /   +X TO THE RIGHT</text>
  </g></svg>`
}
