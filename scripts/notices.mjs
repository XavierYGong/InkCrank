import { readFile, writeFile } from 'node:fs/promises'

const { dependencies } = JSON.parse(await readFile('package.json', 'utf8'))
let text = 'INKCRANK\n\n' + (await readFile('LICENSE', 'utf8'))
for (const [name, version] of Object.entries(dependencies)) {
  const license = await readFile(`node_modules/${name}/LICENSE`, 'utf8')
  text += `\n\n========================================\n${name} · ${version}\n========================================\n\n${license.trim()}\n`
}
await writeFile('public/NOTICE.txt', text.replace(/[ \t]+$/gm, ''))
