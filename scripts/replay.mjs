#!/usr/bin/env node
// Run in Node 22.18+ with no renderer, source image or browser.
import { readFile, stat, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { readMachineFiles } from '../src/io/kit.ts'
import { plan } from '../src/render/blueprint.ts'
import { SPEC, N } from '../src/core/machine.ts'

const flags = process.argv.slice(2)
const blue = flags.includes('--blueprint')
const args = flags.filter((a) => a !== '--blueprint')
const usage = 'npm run replay -- <kit.zip | X.stl Y.stl [lift.csv]> <output.svg | gauge.csv> [--blueprint]'
const output = args.pop()
if (!output || !/\.(?:svg|csv)$/i.test(output) || args.length < 1 || args.length > 3) {
  console.error(usage)
  process.exitCode = 1
} else {
  try {
    const files = await Promise.all(
      args.map(async (file) => {
        if ((await stat(file)).size > 10e6) throw Error('File too large')
        return new File([await readFile(file)], basename(file))
      }),
    )
    const result = await readMachineFiles(files)
    if (!result.hasGate) console.warn('No lift.csv. Keeping the pen down for the entire revolution.')
    const { motion } = result
    const table = () => {
      const rows = ['station,angle_deg,x_gauge_mm,y_gauge_mm,pen_down']
      for (let i = 0; i < N; i++) {
        const x = (motion.pitch[0][i] - SPEC.pitch).toFixed(5)
        const y = (motion.pitch[1][i] - SPEC.pitch).toFixed(5)
        rows.push([i, ((360 * i) / N).toFixed(7), x, y, motion.program.down[i]].join(','))
      }
      return rows.join('\n') + '\n'
    }
    const contents = /\.csv$/i.test(output)
      ? table()
      : plan(motion, { animate: true, blue, guide: false }).svg
    await writeFile(output, contents, { flag: 'wx' })
    console.log('Replayed the actual cam rims into ' + output)
  } catch (error) {
    console.error('InkCrank: ' + (error.code === 'EEXIST' ? 'choose a new output path' : error.message))
    process.exitCode = 1
  }
}
