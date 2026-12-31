/** Dimensions in millimetres. In plan view +X is right and +Y is down.
 * Cam part coordinates are conventional CAD coordinates (+Y up, CCW).
 * A positive phase turns both shafts clockwise as seen from the lid.
 */
export const TAU = Math.PI * 2
export const N = 2048
export const STEP = TAU / N
export const SPEC = Object.freeze({
  width: 336,
  height: 180,
  camX: 46,
  camY: [47, 133] as const,
  drumX: [120, 121] as const,
  pitch: 27.5,
  pinion: 5.4,
  drum: 27,
  module: 0.6,
  teeth: 18,
  roller: 2,
  bore: 3.1,
  datum: 10,
  drivePin: 1.1,
  thickness: 4,
  well: 40.75,
  cx: 240,
  cy: 90,
  travelX: 120,
  travelY: 116,
  maxAngle: 30,
  curvatureMargin: 1.35,
})
export const GAIN = SPEC.drum / SPEC.pinion
export const drumY = (axis: Axis) => SPEC.camY[axis] - SPEC.pinion
export const upperCable = drumY(0) - SPEC.drum
export const leftCable = SPEC.drumX[1] + SPEC.drum
export const axisSign = (axis: Axis) => (axis === 0 ? -1 : 1)
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const wrap = (t: number) => ((t % N) + N) % N

export type Point = [number, number]
export type Strokes = Point[][]
export type Axis = 0 | 1
export type Pair<T> = [T, T]
export type Mode = 'point' | 'roller'

/** Self-contained program. One value per polar sample on each cut rim,
 * plus pen-down flags for the outgoing intervals. No drawing is stored.
 */
export interface Program {
  mode: Mode
  rims: Pair<Float64Array>
  down: Uint8Array
}

export interface CamStats {
  pressure: number
  minRadius: number
  maxRadius: number
  hubWeb: number
  edgeGap: number
}
export interface Fit {
  scale: number
  smoothing: number
  minCurvature: number
  contactError: number
  rms: number
}
export interface Motion {
  program: Program
  pitch: Pair<Float64Array>
  coords: Pair<Float64Array>
  stats: Pair<CamStats>
  fit?: Fit
}

export function at(samples: Float64Array, phase: number) {
  const station = wrap(phase * N)
  const i = Math.floor(station)
  return lerp(samples[i], samples[(i + 1) % N], station - i)
}

export function pose(motion: Motion, phase: number) {
  const x = at(motion.coords[0], phase)
  const y = at(motion.coords[1], phase)
  return {
    x,
    y,
    down: motion.program.down[Math.floor(wrap(phase * N))] === 1,
    // Cable unwinds from the top of X and the right of Y, via a return sheave.
    slide: [-x / GAIN, y / GAIN] as Pair<number>,
    rotation: [x / SPEC.drum, -y / SPEC.drum] as Pair<number>,
  }
}

export function outline(radius: Float64Array): Point[] {
  return Array.from(radius, (r, i) => [r * Math.cos(STEP * i), r * Math.sin(STEP * i)] as Point)
}

export function drawnStrokes(motion: Motion): Strokes {
  const [x, y] = motion.coords
  const lines: Strokes = []
  for (let i = 0; i < N; i++) {
    if (!motion.program.down[i]) continue
    if (!i || !motion.program.down[i - 1]) lines.push([[x[i], y[i]]])
    const next = (i + 1) % N
    lines[lines.length - 1].push([x[next], y[next]])
  }
  return lines
}
