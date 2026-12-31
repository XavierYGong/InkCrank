import {
  N,
  STEP,
  SPEC,
  TAU,
  outline,
  type Axis,
  type Motion,
  type Pair,
  type Point,
} from '../core/machine.ts'
import { decode } from '../core/solver.ts'
import { circle, type Solid } from './solid.ts'

export function camSolid(motion: Motion, axis: Axis): Solid {
  const loops = [
    outline(motion.program.rims[axis]),
    circle(0, 0, SPEC.bore, 96),
    circle(SPEC.datum, 0, SPEC.drivePin),
  ]
  // One pin at 0° keys the hub. A smaller bore identifies the Y plate.
  if (axis === 1) loops.push(circle(-8, 0, 0.8, 48))
  return { loops, height: SPEC.thickness, capRing: circle(0, 0, 11.7, 128, false) }
}

/** Read actual STL coordinates. No ink or auxiliary paths in the STL header.
 * Use only untransformed, original InkCrank plates, never arbitrary meshes. */
export function readCam(bytes: Uint8Array) {
  if (bytes.length < 84) throw new Error('invalidPlate')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const count = view.getUint32(80, true)
  if (count > 12000 || bytes.length !== 84 + count * 50) throw new Error('invalidPlate')
  const rim = new Float64Array(N)
  let datum = false,
    yMark = false
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 3; j++) {
      const offset = 96 + i * 50 + j * 12
      const x = view.getFloat32(offset, true)
      const y = view.getFloat32(offset + 4, true)
      const z = view.getFloat32(offset + 8, true)
      const r = Math.hypot(x, y)
      if ((z !== 0 && z !== SPEC.thickness) || !Number.isFinite(r)) throw new Error('invalidPlate')
      if (r < 12) {
        if (Math.abs(Math.hypot(x - SPEC.datum, y) - SPEC.drivePin) < 0.001) datum = true
        if (Math.abs(Math.hypot(x + 8, y) - 0.8) < 0.001) yMark = true
        continue
      }
      const station = (Math.atan2(y, x) + TAU) / STEP
      const s = Math.round(station) % N
      if (
        r >= SPEC.well ||
        Math.abs(Math.round(station) - station) > 0.001 ||
        (rim[s] && Math.abs(rim[s] - r) > 1e-5)
      )
        throw new Error('invalidPlate')
      rim[s] = r
    }
  }
  if (!datum || rim.includes(0)) throw new Error('invalidPlate')
  return { rim, axis: (yMark ? 1 : 0) as Axis }
}

export function readPair(files: Pair<Uint8Array>, down: Uint8Array = new Uint8Array(N).fill(1)) {
  const [first, second] = files.map(readCam)
  if (first.axis === second.axis) throw new Error('needPair')
  const rims: Pair<Float64Array> = first.axis ? [second.rim, first.rim] : [first.rim, second.rim]
  return decode({ mode: 'roller', rims, down })
}

export function template(plates: Pair<Solid>) {
  const path = (p: Point[]) => 'M' + p.map(([x, y]) => x.toFixed(5) + ',' + (-y).toFixed(5)).join('L') + 'Z'
  const parts = plates.map(
    (s, i) =>
      `<g id="${i ? 'Y' : 'X'}" transform="translate(${45 + i * 90} 45)">${s.loops
        .map((loop) => `<path d="${path(loop)}"/>`)
        .join('')}</g>`,
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180mm" height="90mm" viewBox="0 0 180 90">
<title>InkCrank · X left, Y right · 1:1 mm · apply machine-specific kerf compensation</title>
<g fill="none" stroke="#000" stroke-width="0.05">${parts.join('')}</g></svg>`
}

export function dxf(plates: Pair<Solid>) {
  const codes: (string | number)[] = [
    0,
    'SECTION',
    2,
    'HEADER',
    9,
    '$ACADVER',
    1,
    'AC1015',
    9,
    '$INSUNITS',
    70,
    4,
    0,
    'ENDSEC',
    0,
    'SECTION',
    2,
    'ENTITIES',
  ]
  for (const [i, plate] of plates.entries()) {
    for (const line of plate.loops) {
      codes.push(
        0,
        'LWPOLYLINE',
        100,
        'AcDbEntity',
        8,
        i ? 'CAM_Y' : 'CAM_X',
        100,
        'AcDbPolyline',
        90,
        line.length,
        70,
        1,
      )
      for (const [x, y] of line) codes.push(10, (x + 45 + i * 90).toFixed(5), 20, (y + 45).toFixed(5))
    }
  }
  return codes.concat([0, 'ENDSEC', 0, 'EOF', '']).join('\r\n')
}
