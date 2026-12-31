import { N, SPEC, STEP, TAU, wrap } from './machine.ts'

/** Pressure angle and signed radius of curvature at a pitch-curve station.
 * Flat/concave sectors cannot undercut a circular roller on the outside. */
export function inspect(pitch: Float64Array) {
  let maxRatio = 0,
    minCurvature = Infinity
  for (let i = 0; i < N; i++) {
    const r = pitch[i],
      a = pitch[(i + N - 1) % N],
      b = pitch[(i + 1) % N]
    const dr = (b - a) / (2 * STEP)
    const ddr = (a + b - 2 * r) / (STEP * STEP)
    maxRatio = Math.max(maxRatio, Math.abs(dr) / r)
    const k = r * r + 2 * dr * dr - r * ddr
    if (k > 0) minCurvature = Math.min(minCurvature, (r * r + dr * dr) ** 1.5 / k)
  }
  return { pressure: (Math.atan(maxRatio) * 360) / TAU, minCurvature }
}

/** For a roller the contact is along the pitch normal, generally not the ray.
 * Apply the normal offset, then re-sample that polygon at uniform polar angles
 * using exact ray/segment intersections. */
export function offsetRim(pitch: Float64Array) {
  const { roller } = SPEC
  const theta = new Float64Array(N),
    length = new Float64Array(N)
  for (let i = 0; i < N; i++) {
    const r = pitch[i]
    const dr = (pitch[(i + 1) % N] - pitch[(i + N - 1) % N]) / (2 * STEP)
    const h = Math.hypot(r, dr)
    const radial = r - (roller * r) / h
    const tangent = (roller * dr) / h
    theta[i] = i * STEP + Math.atan2(tangent, radial)
    length[i] = Math.hypot(radial, tangent)
    if (i && theta[i] <= theta[i - 1]) throw new Error('undercut')
  }
  if (theta[N - 1] >= theta[0] + TAU) throw new Error('undercut')
  const angle = (i: number) => theta[wrap(i)] + Math.floor(i / N) * TAU
  const result = new Float64Array(N)
  let j = 0
  while (angle(j) > 0) j--
  for (let i = 0; i < N; i++) {
    const t = i * STEP
    while (angle(j + 1) <= t) j++
    const a = angle(j),
      b = angle(j + 1)
    const ra = length[wrap(j)],
      rb = length[wrap(j + 1)]
    result[i] = (ra * rb * Math.sin(b - a)) / (ra * Math.sin(t - a) + rb * Math.sin(b - t))
  }
  return result
}

/** Independent inverse. Sweep a circular follower inwards along each ray,
 * taking the outermost hit with the union of rounded edge capsules.
 * This recovers motion from the *cut polygon alone*, including where a
 * finite-radius roller would bridge over a tight valley. */
export function recoverPitch(rim: Float64Array, roller: number) {
  if (!roller) return rim.slice()
  const lo = Math.min(...rim)
  if (lo <= roller || !Number.isFinite(lo)) throw new Error('invalidProgram')
  const reach = Math.ceil(Math.asin(roller / lo) / STEP) + 2
  const cos = Float64Array.from({ length: 2 * reach + 1 }, (_, i) => Math.cos((i - reach) * STEP))
  const sin = Float64Array.from({ length: cos.length }, (_, i) => Math.sin((i - reach) * STEP))
  const pitch = new Float64Array(N)
  for (let i = 0; i < N; i++) {
    let best = rim[i] + roller
    let a = 0,
      b = 0
    for (let k = 0; k < cos.length; k++) {
      const r = rim[(i - reach + k + N) % N]
      const x = r * cos[k],
        y = r * sin[k]
      if (Math.abs(y) <= roller) best = Math.max(best, x + Math.sqrt(Math.max(0, roller * roller - y * y)))
      const dx = x - a,
        dy = y - b
      if (k && dy > 0 && Math.max(a, x) + roller > best) {
        const f = roller / Math.sqrt(dx * dx + dy * dy)
        const offsetY = b - dx * f
        if (offsetY <= 0 && offsetY + dy >= 0) best = Math.max(best, a + dy * f - (dx * offsetY) / dy)
      }
      a = x
      b = y
    }
    pitch[i] = best
  }
  return pitch
}
