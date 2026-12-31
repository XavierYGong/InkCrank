import { build } from 'vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const output = await build({
  logLevel: 'warn',
  build: {
    write: false,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: 2_000_000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const files = (Array.isArray(output) ? output[0] : output).output
const script = files.find((f) => f.type === 'chunk')
const css = files.find((f) => f.fileName.endsWith('.css'))
const entry = files.find((f) => f.fileName === 'index.html')
if (!css || !script || !entry || files.filter((f) => f.type === 'chunk').length !== 1)
  throw Error('Unexpected Vite output')
const icon = await readFile('public/inkcrank.svg', 'base64')
const notices = await readFile('public/NOTICE.txt', 'utf8')
const html = String(entry.source)
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="data:image/svg+xml;base64,${icon}">`)
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () => `<script type="module">${script.code.replace(/<\/script/gi, '<\\/script')}</script>`,
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css.source}</style>`)
  .replace(
    '</body>',
    () =>
      `<template id="notices">${notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</template></body>`,
  )
await mkdir('dist', { recursive: true })
await writeFile('dist/InkCrank.html', html)
console.log('Standalone InkCrank.html', Buffer.byteLength(html), 'bytes')
