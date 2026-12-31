import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, zipSync } from 'fflate'
import { art } from '../src/core/art.ts'
import { drawnStrokes, type Strokes } from '../src/core/machine.ts'
import { compile, fabricationChecks } from '../src/core/solver.ts'
import { kit, readKit } from '../src/io/kit.ts'
import { cursive } from '../src/io/lettering.ts'
import { flatten } from '../src/io/svg.ts'
import { trace } from '../src/io/trace.ts'
import { plan } from '../src/render/blueprint.ts'
import { movie } from '../src/io/movie.ts'

test('two meshes and a binary gate suffice for open lettering', () => {
  const original = compile(cursive('inkcrank'), 'roller')
  const files = unzipSync(kit(original))
  assert.equal(Object.keys(files).length, 15)
  const data = zipSync({ 'X.stl': files['X.stl'], 'Y.stl': files['Y.stl'], 'lift.csv': files['lift.csv'] })
  const replay = readKit(data)
  assert.ok(replay.hasGate)
  assert.deepEqual(replay.motion.program.down, original.program.down)
  assert.equal(drawnStrokes(replay.motion).length, 2)
  const loop = readKit(zipSync({ 'X.stl': files['X.stl'], 'Y.stl': files['Y.stl'] }))
  assert.equal(loop.hasGate, false)
  assert.equal(drawnStrokes(loop.motion).length, 1)
  assert.throws(() => readKit(zipSync({ 'X.stl': files['X.stl'] })))
  assert.throws(() => kit(compile(art.heart())))
  assert.equal(Object.keys(files).filter((f) => f.endsWith('.stl')).length, 9)
})

test('feed planning keeps the seam and all 80 pen runs', () => {
  let seed = 813365
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  for (const count of [1, 2, 12, 23, 43, 80]) {
    const lines: Strokes = Array.from({ length: count }, () =>
      Array.from({ length: 2 + Math.floor(random() * 12) }, () => [random() * 120, random() * 120]),
    )
    const m = compile(lines, 'roller')
    assert.equal(drawnStrokes(m).length, count)
    assert.equal(m.program.down.at(-1), 0)
    assert.ok(fabricationChecks(m).ok)
    assert.doesNotThrow(() => kit(m))
  }
})

test('motion planning preserves sharp turns under the nominal angle limit', () => {
  const triangle = compile(
    [
      [
        [0, 0],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
    ],
    'roller',
  )
  assert.ok(triangle.fit!.scale > 0.99)
  assert.ok(fabricationChecks(triangle).ok)
  const flower = compile(art.rosette(), 'roller')
  assert.ok(flower.fit!.rms < 0.08)
  assert.ok(flower.fit!.contactError < 0.002)
})

test('tracing preserves holes and treats the image perimeter as a closed edge', () => {
  const pixels = new Uint8Array(24 * 24).fill(255)
  for (let y = 5; y < 18; y++) for (let x = 5; x < 18; x++) pixels[y * 24 + x] = 0
  const outlines = trace(pixels, 24, 24)
  assert.equal(outlines.length, 2)
  for (const path of outlines) assert.deepEqual(path.at(-1), path[0])
  assert.equal(trace(pixels, 24, 24, 127, true).length, 1)
})

test('SVG path flattening preserves relative commands, arcs and new subpaths', () => {
  const lines = flatten('M2 4h10v3h-10z M0 0A30 25 0 0 1 32 54')
  assert.equal(lines.length, 2)
  assert.deepEqual(lines[0].at(-1), [2, 4])
  assert.ok(lines[1].length > 15)
  assert.ok(Math.abs(lines[1].at(-1)![1] - 54) < 1e-6)
})

test('README output contains the actual drawing and no script or remote reference', () => {
  for (const blue of [true, false]) {
    const svg = plan(compile(art.hello()), { animate: true, blue }).svg
    assert.match(svg, /<animateTransform/)
    assert.match(svg, /stroke-dashoffset/)
    assert.doesNotMatch(svg, /<script|foreignObject|href="(?!#)|NaN|Infinity/)
  }
})

test('single-track MP4 header fits in front of media data', async () => {
  const frames = [
    { sync: true, timestamp: 0, data: new Uint8Array([1, 2]) },
    { sync: false, timestamp: 33333, data: new Uint8Array([3]) },
  ]
  const blob = movie(1280, 720, 30, new Uint8Array([1, 42, 0, 31]), frames)
  const data = new Uint8Array(await blob.arrayBuffer())
  const view = new DataView(data.buffer)
  const bytes = (i: number) => String.fromCharCode(...data.slice(i + 4, i + 8))
  const m = view.getUint32(0),
    media = m + view.getUint32(m)
  assert.deepEqual([bytes(0), bytes(m), bytes(media)], ['ftyp', 'moov', 'mdat'])
  assert.equal(view.getUint32(media) + media, data.length)
  assert.throws(() => movie(1280, 720, 30, new Uint8Array([1]), frames.slice().reverse()))
})

test('the Star demonstration is recoverable from the two public headerless meshes', async () => {
  const { readFile } = await import('node:fs/promises')
  const { starPair } = await import('../src/geometry/challenge.ts')
  const { readPair } = await import('../src/geometry/cams.ts')
  const zip = await readFile(new URL('../public/star.zip', import.meta.url))
  const files = unzipSync(zip)
  assert.deepEqual(Object.keys(files), ['X.stl', 'Y.stl'])
  for (const data of Object.values(files)) assert.ok(data.subarray(0, 80).every((v) => v === 0))
  const replay = readKit(zip)
  assert.equal(replay.hasGate, false)
  const live = readPair(starPair())
  assert.equal(drawnStrokes(live).length, 1)
  for (const a of [0, 1])
    for (let i = 0; i < live.coords[a].length; i++) {
      assert.ok(Math.abs(live.coords[a][i] - replay.motion.coords[a][i]) < 0.001)
    }
})
