import { TAU, GAIN, N, SPEC, STEP, lerp, type Pair } from './machine.ts'

/** Spend more of the available shaft angle on tight turns. This changes
 * the clock, not the path. Quantities here are in cam millimetres/radian.
 * Derive local speed limits from pressure, normal acceleration and a
 * conservative convex pitch-radius bound. Then brake *before* each limit. */
export function retime(coords: Pair<Float64Array>, down: Uint8Array, source: Pair<Float64Array>) {
  const dx = new Float64Array(N),
    dy = new Float64Array(N),
    step = new Float64Array(N)
  const curvature = new Float64Array(N)
  const [x, y] = coords
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N
    const a = -(x[j] - x[i]) / GAIN,
      b = (y[j] - y[i]) / GAIN
    const ds = Math.max(1e-9, Math.hypot(a, b))
    step[i] = ds
    dx[i] = a / ds
    dy[i] = b / ds
  }
  for (let i = 0; i < N; i++) {
    const j = (i + N - 1) % N
    curvature[i] = (2 * Math.hypot(dx[i] - dx[j], dy[i] - dy[j])) / (step[i] + step[j])
  }
  const limit = Math.tan(((SPEC.maxAngle - 0.35) * TAU) / 360)
  const rho = SPEC.roller * SPEC.curvatureMargin
  const speed2 = new Float64Array(N),
    acc = new Float64Array(N)
  const times = new Float64Array(N + 1)
  function plan(scale: number) {
    for (let i = 0; i < N; i++) {
      const prev = (i + N - 1) % N
      const rx = SPEC.pitch - (x[i] * scale) / GAIN
      const ry = SPEC.pitch + (y[i] * scale) / GAIN
      const r = Math.min(rx, ry)
      // If |r''| <= r*(r/rho-1), the convex polar curvature bound
      // holds at zero radial speed. Nonzero speed relaxes this bound here.
      const maxAcceleration = r * (r / rho - 1)
      const vx = (limit * rx) / Math.max(1e-6, Math.abs(dx[i]), Math.abs(dx[prev]))
      const vy = (limit * ry) / Math.max(1e-6, Math.abs(dy[i]), Math.abs(dy[prev]))
      speed2[i] = Math.min(vx * vx, vy * vy, (0.78 * maxAcceleration * scale) / Math.max(1e-8, curvature[i]))
      if (down[i] !== down[prev]) speed2[i] = 0
      acc[i] = 0.53 * maxAcceleration
    }
    // Two laps propagate the most restrictive corner across the seam.
    for (let k = 0; k < 2 * N; k++) {
      const i = k % N,
        j = (i + 1) % N
      speed2[j] = Math.min(speed2[j], speed2[i] + 2 * acc[i] * step[i] * scale)
    }
    for (let k = 2 * N - 1; k >= 0; k--) {
      const i = k % N,
        j = (i + 1) % N
      speed2[i] = Math.min(speed2[i], speed2[j] + 2 * acc[j] * step[i] * scale)
    }
    for (let i = 0; i < N; i++) {
      const v = Math.sqrt(speed2[i]) + Math.sqrt(speed2[(i + 1) % N])
      const dt = (2 * step[i] * scale) / Math.max(1e-6, v)
      const minStep = down[i] !== down[(i + 1) % N] ? STEP * 1.5 : STEP * 0.21
      times[i + 1] = times[i] + Math.max(minStep, dt)
    }
    return times[N]
  }
  let lo = 0,
    hi = 1
  for (let i = 0; i < 14; i++) {
    const mid = i === 0 ? 1 : (lo + hi) / 2
    if (plan(mid) > TAU) hi = mid
    else lo = mid
    if (lo === 1) break
  }
  const duration = plan(Math.max(lo, 0.00001))
  const mapped: Pair<Float64Array> = [new Float64Array(N), new Float64Array(N)]
  const reference: Pair<Float64Array> = [new Float64Array(N), new Float64Array(N)]
  const gate = new Uint8Array(N)
  let j = 0
  for (let i = 0; i < N; i++) {
    const t = (i * duration) / N
    while (j < N - 1 && times[j + 1] <= t) j++
    const k = (j + 1) % N,
      u = (t - times[j]) / (times[j + 1] - times[j])
    for (let a = 0; a < 2; a++) {
      mapped[a][i] = lerp(coords[a][j], coords[a][k], u)
      reference[a][i] = lerp(source[a][j], source[a][k], u)
    }
  }
  // Snap whole runs to stations. Mapping each sample by nearest neighbour
  // would start the next revolution's first stroke before the 360° seam.
  const boundaries = [0]
  for (let i = 1; i < N; i++) if (down[i] !== down[i - 1]) boundaries.push(i)
  boundaries.push(N)
  let start = 0
  for (let b = 1; b < boundaries.length; b++) {
    const ideal = Math.round((N * times[boundaries[b]]) / duration)
    const end = Math.max(start + 1, Math.min(ideal, N - (boundaries.length - 1 - b)))
    gate.fill(down[boundaries[b - 1]], start, end)
    start = end
  }
  return { mapped, reference, gate }
}
