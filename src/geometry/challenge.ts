import { type Motion, type Pair, type Point } from '../core/machine.ts'
import { compile } from '../core/solver.ts'
import { camSolid } from './cams.ts'
import { binarySTL } from './solid.ts'

/** A self-contained experiment: blank STL headers, two surfaces, no gate. */
export function platePair(motion: Motion): Pair<Uint8Array> {
  if (motion.program.mode !== 'roller' || motion.program.down.some((v) => v === 0))
    throw Error('continuousRollerRequired')
  const plate = (axis: 0 | 1) => {
    const bytes = binarySTL(camSolid(motion, axis), '')
    bytes.fill(0, 0, 80)
    return bytes
  }
  return [plate(0), plate(1)]
}

export function starPair() {
  const vertices: Point[] = Array.from({ length: 10 }, (_, i) => {
    const angle = (i * Math.PI) / 5
    const r = i % 2 ? 0.465 : 1
    return [Math.sin(angle) * r, -Math.cos(angle) * r]
  })
  const between = (a: Point, b: Point, t: number): Point => [
    a[0] * (1 - t) + b[0] * t,
    a[1] * (1 - t) + b[1] * t,
  ]
  const stroke: Point[] = []
  for (const [i, p] of vertices.entries()) {
    const before = between(p, vertices[(i + 9) % 10], 0.075)
    const after = between(p, vertices[(i + 1) % 10], 0.075)
    for (let j = 0; j <= 40; j++) {
      const t = j / 40
      stroke.push(between(between(before, p, t), between(p, after, t), t))
    }
  }
  stroke.push(stroke[0])
  return platePair(compile([stroke], 'roller'))
}
