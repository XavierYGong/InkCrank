import { createElement, type IconNode } from 'lucide'
import type { Preset } from '../core/art.ts'
import { drawnStrokes, type Motion, type Point } from '../core/machine.ts'

export const REPO = 'https://github.com/XavierYGong/InkCrank'
export const ONLINE = 'https://xavierygong.github.io/InkCrank/'
export const $ = <T extends HTMLElement = HTMLElement>(q: string, root: ParentNode = document) =>
  root.querySelector<T>(q)!
export const $$ = <T extends HTMLElement = HTMLElement>(q: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(q))
export const icon = (name: IconNode, size = 18, weight = 1.75) =>
  createElement(name, { width: size, height: size, 'stroke-width': weight, 'aria-hidden': 'true' }).outerHTML
export const button = (id: string, symbol: IconNode, hint: string, size = 18, extra = '') =>
  `<button type="button" id="${id}" class="icon-button ${extra}" title="${hint}" aria-label="${hint}">${icon(symbol, size)}</button>`
export const setLabel = (el: HTMLElement, hint: string) => {
  el.title = hint
  el.setAttribute('aria-label', hint)
}

const lang = new URLSearchParams(location.search).get('lang')
let zh = lang ? lang === 'zh' : navigator.language.toLowerCase().startsWith('zh')
export function tr(en: string, cn: string) {
  return zh ? cn : en
}
export function flipLanguage() {
  zh = !zh
  if (location.protocol === 'file:') return
  const url = new URL(location.href)
  url.searchParams.set('lang', zh ? 'zh' : 'en')
  history.replaceState(null, '', url)
}
export type Source = Preset | 'drawing' | 'type' | 'image' | 'link' | 'plates' | 'star'
export function title(source: Source) {
  return {
    star: tr('Star', '五角星'),
    rosette: tr('Rosette', '花结'),
    hello: tr('Hello', '手写 Hello'),
    cat: tr('Cat', '小猫'),
    orbit: tr('Trefoil', '三叶结'),
    moth: tr('Butterfly', '蝴蝶'),
    heart: tr('Heart', '心形'),
    drawing: tr('Freehand', '手绘'),
    type: tr('Lettering', '文字'),
    image: tr('Imported art', '导入图案'),
    link: tr('Shared cams', '分享的凸轮'),
    plates: tr('STL replay', 'STL 复画'),
  }[source]
}

export function pathData(points: Point[]) {
  return 'M' + points.map(([x, y]) => Math.round(x * 100) / 100 + ',' + Math.round(y * 100) / 100).join('L')
}

export function preview(m: Motion, color = 'currentColor') {
  const paths = drawnStrokes(m)
    .map((p) => pathData(p))
    .join('')
  return `<svg class="ink-preview" viewBox="-66 -64 132 128" fill="none" aria-hidden="true">
  <path d="${paths}" stroke="${color}" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}

let messageTimer = 0
export function toast(message: string, ms = 3600) {
  const node = $('#toast')
  node.textContent = message
  node.classList.add('visible')
  clearTimeout(messageTimer)
  messageTimer = window.setTimeout(() => node.classList.remove('visible'), ms)
}
export function save(content: string | Uint8Array | Blob, type: string, name: string) {
  const blob =
    content instanceof Blob
      ? content
      : new Blob([typeof content === 'string' ? content : new Uint8Array(content)], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}
