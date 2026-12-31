// Recreate the public example artifacts from the same numerical engine as the UI.
import { mkdir, writeFile } from 'node:fs/promises'
import { zipSync } from 'fflate'
import { benchFigure } from './bench-figure.mjs'
import { compile } from '../src/core/solver.ts'
import { art } from '../src/core/art.ts'
import { platePair, starPair } from '../src/geometry/challenge.ts'
import { plan } from '../src/render/blueprint.ts'

const motion = compile(art.orbit(), 'roller')
const archive = ([x, y]) => zipSync({ 'X.stl': x, 'Y.stl': y }, { level: 9, mtime: new Date(2026, 0, 1) })
await mkdir('public', { recursive: true })
await mkdir('media', { recursive: true })
await writeFile('public/two-cams.zip', archive(platePair(motion)))
await writeFile('public/star.zip', archive(starPair()))
await mkdir('docs', { recursive: true })
await writeFile('docs/bench.svg', benchFigure(motion))
const { svg } = plan(compile(art.hello()), { animate: true, seconds: 9, blue: true, guide: false })
await writeFile('media/hello.svg', svg.replace(/[ \t]+$/gm, ''))
