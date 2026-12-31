import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GAIN, N, SPEC, TAU, drawnStrokes, pose, type Strokes } from '../src/core/machine.ts'
import { inspect, offsetRim, recoverPitch } from '../src/core/contact.ts'
import { compile, fabricationChecks } from '../src/core/solver.ts'
import { schedule } from '../src/core/schedule.ts'
import { pack, unpack } from '../src/core/cartridge.ts'
import { art, names } from '../src/core/art.ts'
import { binarySTL } from '../src/geometry/solid.ts'
import { camSolid, readPair } from '../src/geometry/cams.ts'

const close = (x: number, y: number, tol = 1e-7) =>
  assert.ok(Math.abs(x - y) < tol, `${x} ≠ ${y} within ${tol}`)

test('pitch, signed curvature and roller envelope on a circle', () => {
  const p = new Float64Array(N).fill(24)
  close(inspect(p).pressure, 0)
  close(inspect(p).minCurvature, 24)
  const rim = offsetRim(p)
  const recovered = recoverPitch(rim, 2)
  for (let i = 0; i < N; i++) {
    close(rim[i], 22)
    close(recovered[i], 24)
  }
})

test('analytical eccentric circle: recover contact by intersecting the roller-centre circle with the ray', () => {
  const rayCircle = (r: number, a: number) => 7 * Math.cos(a) + Math.sqrt(r * r - (7 * Math.sin(a)) ** 2)
  const pitch = Float64Array.from({ length: N }, (_, i) => rayCircle(24, (TAU * i) / N))
  const rim = offsetRim(pitch)
  const recovered = recoverPitch(rim, 2)
  for (let i = 0; i < N; i++) {
    close(rim[i], rayCircle(22, (TAU * i) / N), 0.0001)
    close(recovered[i], pitch[i], 0.00015)
  }
  close(inspect(pitch).pressure, (Math.asin(7 / 24) * 360) / TAU, 0.0002)
})

test('a real roller bridges a notch which a point probe can enter', () => {
  const rim = new Float64Array(N).fill(25)
  rim[0] = 15
  close(recoverPitch(rim, 0)[0], 15)
  assert.ok(recoverPitch(rim, 2)[0] > 26.9)
})

test('ink gates change only between strokes, with a closed mechanical return', () => {
  const input: Strokes = [
    [
      [0, 0],
      [30, 0],
    ],
    [
      [30, 10],
      [0, 10],
    ],
  ]
  const m = compile(input)
  const lines = drawnStrokes(m)
  assert.equal(lines.length, 2)
  for (const line of lines) close(line[0][1], line.at(-1)![1])
  assert.deepEqual(pose(m, 0), pose(m, 1))
  assert.deepEqual(pose(m, 0), pose(m, -1))
  assert.equal(m.program.down[N - 1], 0)
  assert.equal(
    compile(art.rosette()).program.down.every((v) => v === 1),
    true,
  )
})

test('point follower encodes each angular station in two radii with opposite cable signs', () => {
  for (const name of names) {
    const lines = art[name](),
      m = compile(lines),
      source = schedule(lines)
    for (let i = 0; i < N; i++) {
      const p = pose(m, i / N)
      close(p.x, source.coords[0][i])
      close(p.y, source.coords[1][i])
      close(p.x, -GAIN * (m.program.rims[0][i] - SPEC.pitch))
      close(p.y, GAIN * (m.program.rims[1][i] - SPEC.pitch))
      close(p.rotation[0] * SPEC.drum, p.x)
      close(-p.rotation[1] * SPEC.drum, p.y)
    }
    assert.equal(fabricationChecks(m).ok, false)
  }
})

test('cartridges recover ink within one micron per rim, reject damage and out-of-bounds inputs', () => {
  for (const name of names) {
    for (const mode of ['roller', 'point'] as const) {
      const m = compile(art[name](), mode)
      const cartridge = pack(m.program)
      const restored = unpack(cartridge)
      assert.deepEqual(restored.program.down, m.program.down)
      assert.equal(restored.program.mode, mode)
      for (const a of [0, 1]) {
        for (let i = 0; i < N; i++) {
          close(m.program.rims[a][i], restored.program.rims[a][i], 0.000501)
          close(m.coords[a][i], restored.coords[a][i], 0.004)
        }
      }
      assert.throws(() => unpack(cartridge.slice(0, -12)))
    }
  }
  assert.throws(() => unpack('ic1.' + '0'.repeat(12001)))
  assert.throws(() =>
    compile([
      [
        [1, 2],
        [Infinity, 4],
      ],
    ]),
  )
  assert.throws(() =>
    compile([
      [
        [1, 2],
        [1, 2],
      ],
    ]),
  )
  assert.throws(() => compile([]))
})

for (const name of names) {
  test(name + ' passes sampled machining checks and the binary STL round trip', () => {
    const m = compile(art[name](), 'roller')
    const check = fabricationChecks(m)
    assert.ok(check.ok, JSON.stringify(check))
    const x = binarySTL(camSolid(m, 0), 'X'),
      y = binarySTL(camSolid(m, 1), 'Y')
    x.fill(0, 0, 80)
    y.fill(0, 0, 80)
    const replay = readPair([y, x], m.program.down)
    assert.throws(() => readPair([x, x]))
    assert.throws(() => readPair([y.subarray(0, 1024), x]))
    for (const a of [0, 1]) {
      for (let i = 0; i < N; i++) close(m.coords[a][i], replay.coords[a][i], 0.00002)
    }
  })
}
