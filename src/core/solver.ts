import {
  GAIN,
  N,
  SPEC,
  TAU,
  axisSign,
  type Axis,
  type CamStats,
  type Fit,
  type Mode,
  type Motion,
  type Pair,
  type Program,
  type Strokes,
} from './machine.ts'
import { inspect, offsetRim, recoverPitch } from './contact.ts'
import { retime } from './feed.ts'
import { schedule } from './schedule.ts'

const axes: Axis[] = [0, 1]
const pair = <T>(fn: (axis: Axis) => T): Pair<T> => [fn(0), fn(1)]

function blur(signal: Float64Array, sigma: number) {
  // A wrapped Gaussian preserves phase, including across the 360° seam.
  const n = Math.ceil(4 * sigma)
  const kernel = Float64Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-0.5 * ((i - n) / sigma) ** 2))
  const norm = kernel.reduce((s, x) => s + x)
  return signal.map((_, i) => {
    let sum = 0
    for (let j = 0; j < kernel.length; j++) sum += kernel[j] * signal[(i + j + N - n) % N]
    return sum / norm
  })
}

function solvePitch(coords: Pair<Float64Array>, scale: number) {
  return pair((axis) => coords[axis].map((c) => SPEC.pitch + (axisSign(axis) * c * scale) / GAIN))
}

function limits(pitch: Pair<Float64Array>) {
  let pressure = 0,
    minCurvature = Infinity
  for (const p of pitch) {
    const stats = inspect(p)
    pressure = Math.max(pressure, stats.pressure)
    minCurvature = Math.min(minCurvature, stats.minCurvature)
  }
  return { pressure, minCurvature }
}

/** Preserve aspect ratio. For each round-over bandwidth, bisect the largest
 * feasible stroke. Penalize shape loss so small details are not sacrificed
 * just to gain a few more millimetres of travel. */
function rollerFit(source: Pair<Float64Array>, down: Uint8Array) {
  let bestScore = -1
  let best: { pitch: Pair<Float64Array>; fit: Fit; gate: Uint8Array } | undefined
  for (const sigma of [1.25, 2.5, 4, 7, 12, 18]) {
    const spatial = pair((axis) => blur(source[axis], sigma))
    const { mapped, reference, gate } = retime(spatial, down, source)
    const coords = pair((axis) => blur(mapped[axis], 1.55))
    let low = 0,
      high = 1
    for (let step = 0; step < 16; step++) {
      const scale = step === 0 ? 1 : (low + high) / 2
      const trial = limits(solvePitch(coords, scale))
      if (
        trial.pressure <= SPEC.maxAngle - 0.12 &&
        trial.minCurvature >= SPEC.roller * SPEC.curvatureMargin
      ) {
        low = scale
        if (low === 1) break
      } else high = scale
    }
    const pitch = solvePitch(coords, low)
    let error2 = 0
    for (const a of axes) {
      for (let i = 0; i < N; i++) error2 += (reference[a][i] - coords[a][i]) ** 2
    }
    const deviation = Math.sqrt(error2 / N)
    const score = low / (1 + 0.62 * deviation + 0.005 * sigma)
    if (score > bestScore) {
      bestScore = score
      best = {
        pitch,
        gate,
        fit: {
          scale: low,
          smoothing: (360 * sigma) / N,
          rms: deviation * low,
          contactError: 0,
          minCurvature: limits(pitch).minCurvature,
        },
      }
    }
    if (low === 1) break
  }
  return best!
}

function stats(rim: Float64Array, pitch: Float64Array): CamStats {
  const minRadius = Math.min(...rim),
    maxRadius = Math.max(...rim)
  return {
    minRadius,
    maxRadius,
    pressure: inspect(pitch).pressure,
    hubWeb: minRadius - SPEC.datum - SPEC.drivePin,
    edgeGap: SPEC.well - maxRadius,
  }
}

export function decode(program: Program): Motion {
  const { rims, mode, down } = program
  if (
    down.length !== N ||
    down.some((d) => d !== 0 && d !== 1) ||
    !down.includes(1) ||
    rims.length !== 2 ||
    rims.some((r) => r.length !== N || r.some((x) => !(x > 12 && x < SPEC.well)))
  ) {
    throw new Error('invalidProgram')
  }
  const pitch = pair((a) => recoverPitch(rims[a], mode === 'roller' ? SPEC.roller : 0))
  const coords = pair((axis) => pitch[axis].map((r) => (r - SPEC.pitch) * axisSign(axis) * GAIN))
  if (
    axes.some((a) =>
      coords[a].some((value) => Math.abs(value) > (a ? SPEC.travelY : SPEC.travelX) / 2 + 0.01),
    )
  ) {
    throw new Error('outOfTravel')
  }
  return { program, pitch, coords, stats: pair((a) => stats(rims[a], pitch[a])) }
}

export function compile(lines: Strokes, mode: Mode = 'point'): Motion {
  const { coords, down } = schedule(lines)
  if (mode === 'point') return decode({ mode, rims: solvePitch(coords, 1), down })
  const { pitch, fit, gate } = rollerFit(coords, down)
  const rims = pair((a) => offsetRim(pitch[a]))
  const result = decode({ mode, rims, down: gate })
  for (const a of axes) {
    for (let i = 0; i < N; i++) {
      fit.contactError = Math.max(fit.contactError, Math.abs(result.pitch[a][i] - pitch[a][i]))
    }
  }
  result.fit = fit
  return result
}

/** Baseline envelope checks. Passing these checks is not a load analysis. */
export function fabricationChecks(m: Motion) {
  const { stats: s, fit } = m
  const valid = m.program.mode === 'roller' && !!fit
  const maxPressure = Math.max(s[0].pressure, s[1].pressure)
  const minHubWeb = Math.min(s[0].hubWeb, s[1].hubWeb)
  const edgeGap = Math.min(s[0].edgeGap, s[1].edgeGap)
  const minDrumGap = Math.min(
    ...axes.map(
      (a) => Math.hypot(SPEC.drumX[a] - SPEC.camX, SPEC.pinion) - (SPEC.drum + 1.6) - s[a].maxRadius,
    ),
  )
  const minPairGap = SPEC.camY[1] - SPEC.camY[0] - s[0].maxRadius - s[1].maxRadius
  const gap = Math.min(edgeGap, minDrumGap, minPairGap)
  const angle = ((fit?.smoothing ?? 0) * TAU) / 360
  return {
    maxPressure,
    minHubWeb,
    minPairGap,
    minDrumGap,
    edgeGap,
    gap,
    angle,
    ok:
      valid &&
      maxPressure <= SPEC.maxAngle &&
      minHubWeb >= 1.5 &&
      gap >= 1 &&
      fit!.minCurvature >= SPEC.roller * SPEC.curvatureMargin &&
      fit!.contactError <= 0.01,
  }
}
