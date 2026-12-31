// Recreate both public example artifacts from the same numerical engine as the UI.
import { mkdir, writeFile } from 'node:fs/promises'
import { zipSync } from 'fflate'
import { benchFigure } from './bench-figure.mjs'
import { compile } from '../src/core/solver.ts'
import { art } from '../src/core/art.ts'
import { camSolid } from '../src/geometry/cams.ts'
import { binarySTL } from '../src/geometry/solid.ts'
import { plan } from '../src/render/blueprint.ts'

const motion = compile(art.orbit(), 'roller')
const pair = {}
for (const axis of [0, 1]) {
  const data = binarySTL(camSolid(motion, axis), '')
  data.fill(0, 0, 80) // Blank even the STL headers. No comments or embedded paths.
  pair[axis ? 'Y.stl' : 'X.stl'] = data
}
await mkdir('public', { recursive: true })
await mkdir('media', { recursive: true })
await writeFile('public/two-cams.zip', zipSync(pair, { level: 9, mtime: new Date(2026, 0, 1) }))
await mkdir('docs', { recursive: true })
await writeFile('docs/bench.svg', benchFigure(motion))
const { svg } = plan(compile(art.hello()), { animate: true, seconds: 9, blue: true, guide: false })
await writeFile('media/hello.svg', svg.replace(/[ \t]+$/gm, ''))
