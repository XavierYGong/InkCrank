import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const errors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const messages: string[] = []
  errors.set(page, messages)
  page.on('pageerror', (error) => messages.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
})
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([])
})

async function open(page: Page, url = './') {
  await page.goto(url)
  await expect(page.locator('#piece')).toBeVisible()
  await expect(page.locator('#loader')).toBeHidden()
}
async function download(page: Page, selector: string) {
  const ready = page.waitForEvent('download')
  await page.locator(selector).click()
  const file = await ready
  const path = await file.path()
  return { name: file.suggestedFilename(), buffer: await readFile(path) }
}

test('move the mechanism, change drawings and switch views', async ({ page, browserName }) => {
  await open(page)
  await expect(page.locator('#piece')).toHaveText('Rosette')
  await page.locator('[data-art=cat]').click()
  await expect(page.locator('#piece')).toHaveText('Cat')
  await page.locator('#phase').press('Home')
  await expect(page.locator('#angle')).toHaveText('0.0°')
  await page.locator('#play').click()
  await expect(page.locator('#angle')).not.toHaveText('0.0°')
  await page.locator('#play').click()
  if (browserName === 'chromium') await expect(page.locator('#machine')).toBeVisible()
  if (await page.locator('#machine').isVisible()) {
    await page.locator('[data-view=exploded]').click()
    await page.locator('#separation').press('Home')
    await expect(page.locator('#spread-readout')).toHaveText('0%')
    await page.locator('#separation').press('End')
    await expect(page.locator('#spread-readout')).toHaveText('100%')
    await page.locator('#top').click()
    await page.locator('#zoom-in').click()
    await page.locator('#center').click()
    await page.locator('[data-view=plan]').click()
  }
  await expect(page.locator('#plan svg')).toBeVisible()
  await page.locator('#guide').uncheck()
  await page.locator('#phase').press('End')
  await expect(page.locator('#angle')).toHaveText('360.0°')
  await expect(page.locator('#drawing0')).toHaveAttribute('stroke-dashoffset', '0')
  await page.locator('#lang').click()
  await expect(page.locator('#piece')).toHaveText('小猫')
  await page.locator('#full').click()
  await expect(page.locator('aside')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('aside')).toBeVisible()
})

test('draw, undo and reconstruct the same two-cam permalink', async ({ page }) => {
  await open(page)
  await page.locator('#draw').click()
  const rect = (await page.locator('#pad').boundingBox())!
  await page.mouse.move(rect.x + 20, rect.y + 30)
  await page.mouse.down()
  for (const [x, y] of [
    [0.5, 0.8],
    [0.4, 0.5],
    [0.8, 0.7],
    [0.75, 0.3],
  ]) {
    await page.mouse.move(rect.x + x * rect.width, rect.y + y * rect.height, { steps: 6 })
  }
  await page.mouse.up()
  await page.locator('#undo').click()
  await expect(page.locator('#apply')).toBeDisabled()
  await page.locator('#redo').click()
  await page.locator('#apply').click()
  await expect(page.locator('#piece')).toHaveText('Freehand')
  await page.locator('[data-ink="2"]').click()
  await page.locator('#share').click()
  const link = await page.locator('#share-link').inputValue()
  expect(link).toMatch(/\?ink=2#ic1\./)
  await page.locator('#close').click()
  await open(page, link)
  await expect(page.locator('#piece')).toHaveText('Shared cams')
  await expect(page.locator('[data-ink="2"]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#share').click()
  expect(await page.locator('#share-link').inputValue()).toBe(link)
})

test('convert writing into tracks and make a watertight ZIP round trip', async ({ page }) => {
  await open(page)
  await page.locator('#type').click()
  await page.locator('#words').fill('hello')
  await page.locator('#apply').click()
  await expect(page.locator('#piece')).toHaveText('Lettering')
  await page.locator('#details').click()
  await expect(page.locator('.check-head.pass')).toBeVisible()
  await page.locator('#fit').click()
  await expect(page.locator('#note')).toContainText('Roller')
  await page.locator('#export').click()
  await page.locator('[data-export=kit]').click()
  const file = await download(page, '#make-kit')
  expect(file.name).toBe('inkcrank-cams.zip')
  expect(file.buffer.slice(0, 2).toString()).toBe('PK')
  await page.locator('#close').click()
  await page.locator('#import').click()
  await page
    .locator('#file')
    .setInputFiles({ name: file.name, mimeType: 'application/zip', buffer: file.buffer })
  await expect(page.locator('#apply')).toBeEnabled()
  await page.locator('#apply').click()
  await expect(page.locator('#piece')).toHaveText('STL replay')
  await expect(page.locator('#note')).toContainText('Roller')
})

test('parse SVG geometry, ignore active content, trace a raster outline', async ({ page }) => {
  await open(page)
  const img = await page.locator('[data-art=orbit]').screenshot()
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">
    <defs><path id="stem" d="M0 0 A 20 30 5 1 1 35 0 Z"/></defs>
    <g transform="rotate(5)"><rect width="30" height="20" rx="2"/><use href="#stem" x="6"/></g>
    <text>DO_NOT_MOUNT</text>
  </svg>`
  await page.locator('#import').click()
  const file = page.locator('#file')
  await file.setInputFiles({ name: 'paths.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) })
  await expect(page.locator('#apply')).toBeEnabled()
  await expect(page.getByText('DO_NOT_MOUNT')).toHaveCount(0)
  await page.locator('#apply').click()
  await expect(page.locator('#piece')).toHaveText('Imported art')
  await page.locator('#import').click()
  await file.setInputFiles({ name: 'mark.png', mimeType: 'image/png', buffer: img })
  await expect(page.locator('#threshold')).toBeVisible()
  await expect(page.locator('#apply')).toBeEnabled()
  await page.locator('#apply').click()
  await expect(page.locator('#piece')).toHaveText('Imported art')
})

test('SVG downloads are standalone and well formed', async ({ page }) => {
  await open(page)
  await page.locator('#export').click()
  for (const kind of ['loop', 'plan', 'drawing']) {
    const file = await download(page, '[data-export=' + kind + ']')
    expect(file.name.endsWith('.svg')).toBeTruthy()
    const data = file.buffer.toString()
    expect(data).not.toContain('<script')
    expect(data).not.toContain('foreignObject')
    if (kind !== 'drawing') expect(data).toContain('<animateTransform')
    const ok = await page.evaluate((s) => {
      const doc = new DOMParser().parseFromString(s, 'image/svg+xml')
      return doc.documentElement.localName === 'svg' && !doc.querySelector('parsererror')
    }, data)
    expect(ok).toBe(true)
  }
  if (await page.locator('[data-export=still]').isVisible()) {
    const file = await download(page, '[data-export=still]')
    expect(file.buffer.subarray(1, 4).toString()).toBe('PNG')
    expect(file.buffer.length).toBeGreaterThan(30000)
  }
})

test('small Chinese screens keep creation and sharing reachable', async ({ page }) => {
  await page.setViewportSize({ width: 346, height: 730 })
  await open(page, './?lang=zh')
  await expect(page.locator('#piece')).toHaveText('花结')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(346)
  await page.locator('#type').click()
  await page.locator('#words').fill('墨')
  await expect(page.locator('#apply')).toBeEnabled()
  await page.locator('#apply').click()
  await expect(page.locator('#piece')).toHaveText('文字')
  await page.locator('#export').click()
  await page.locator('[data-export=kit]').click()
  expect(await page.locator('#modal').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  await expect(page.locator('#make-kit')).toBeVisible()
  await page.locator('#close').click()
  await page.locator('#about').click()
  await page.locator('#try-draw').click()
  await expect(page.locator('#pad')).toBeVisible()
})

test('offline distribution runs with no web requests', async ({ page }) => {
  test.skip(!!process.env.INKCRANK_URL, 'Local build only')
  const requests: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  // WebKit's context-wide offline flag also blocks file: navigation.
  // Reject every network request while still allowing the entry file.
  await page.route(/^https?:/, (route) => route.abort())
  await open(page, pathToFileURL(resolve('dist/InkCrank.html')).href)
  await page.locator('[data-art=heart]').click()
  await expect(page.locator('#piece')).toHaveText('Heart')
  await page.locator('#details').click()
  await expect(page.locator('#make-kit')).toBeEnabled()
  expect(requests).toEqual([])
})

test('degrades to the working vector plotter if WebGL2 is absent', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined })
  })
  await open(page)
  await expect(page.locator('#plan svg')).toBeVisible()
  await page.locator('[data-art=hello]').click()
  await page.locator('#phase').press('Home')
  await expect(page.locator('#rotor0')).toHaveAttribute('transform', 'rotate(0)')
  await page.locator('#phase').press('End')
  await expect(page.locator('#rotor0')).toHaveAttribute('transform', 'rotate(360)')
})

test('portrait Star replay stays live in focus mode and exports its closed path', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, './?art=star&lang=zh')
  await expect(page.locator('#piece')).toHaveText('五角星')
  await expect(page.locator('#guide')).not.toBeChecked()
  await page.locator('#full').click()
  await page.locator('#phase').press('End')
  await expect(page.locator('#angle')).toHaveText('360.0°')
  await page.locator('#full').click()
  await page.locator('#export').click()
  const result = await download(page, '[data-export=drawing]')
  expect(result.buffer.toString().match(/<path /g)).toHaveLength(1)
})
