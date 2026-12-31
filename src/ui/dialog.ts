import { X, type IconNode } from 'lucide'
import { $, icon, button, tr } from './common.ts'

export function dialog(name: string, symbol: IconNode, title: string, content: string, close?: () => void) {
  const modal = $<HTMLDialogElement>('#modal')
  if (modal.open) modal.close()
  modal.onkeydown = modal.ondragover = modal.ondrop = null
  modal.className = 'panel panel-' + name
  modal.innerHTML = `<div class="dialog-inner">
    <header><h2 id="dialog-title">${icon(symbol, 20)}${title}</h2>
    ${button('close', X, tr('Close', '关闭'))}</header>${content}
    <p id="problem" role="alert" hidden></p></div>`
  $('#close').onclick = () => modal.close()
  let outside = false
  modal.onpointerdown = (e) => {
    outside = e.target === modal
  }
  modal.onclick = (e) => {
    if (outside && e.target === modal) modal.close()
  }
  modal.addEventListener(
    'close',
    () => {
      close?.()
      if (!modal.open) {
        modal.onkeydown = modal.ondragover = modal.ondrop = null
        modal.replaceChildren()
      }
    },
    { once: true },
  )
  modal.showModal()
  modal.scrollTop = 0
  return modal
}

export function errorHint(problem: unknown) {
  const message = problem instanceof Error ? problem.message : String(problem)
  const choices: Record<string, string> = {
    empty: tr('Draw a stroke or choose a higher-contrast image.', '请画一笔，或选择对比度更高的图像。'),
    latinOnly: tr(
      'The pen alphabet is a–z. Choose Sans or Serif for other text.',
      '连笔字体支持英文字母，其他文字请选黑体或宋体。',
    ),
    tooManyStrokes: tr(
      'One revolution can hold up to 80 strokes. Try fewer details.',
      '一圈最多记录 80 笔，请减少图案细节。',
    ),
    tooComplex: tr(
      'Use a simpler mark or silhouette with fewer edges.',
      '图形太复杂，请选轮廓更简洁的图案。',
    ),
    needPair: tr(
      'Select both X.stl and Y.stl. Include lift.csv for multi-stroke ink.',
      '请同时选择 X.stl 和 Y.stl，多笔画图案还要加入 lift.csv。',
    ),
    invalidPlate: tr(
      'Use the original, unscaled InkCrank binary STL files.',
      '请使用 InkCrank 导出的原尺寸二进制 STL 文件。',
    ),
    invalidProgram: tr('This pair could not be decoded. Check the files.', '这组凸轮读取失败，请检查文件。'),
    invalidSvg: tr(
      'No supported vector paths. Convert text and effects to outlines first.',
      '没有可用的矢量路径，请先将文字或效果转换为轮廓。',
    ),
    fileSize: tr('Choose files smaller than 10 MB each.', '单个文件请小于 10 MB。'),
    fileType: tr(
      'Choose SVG, PNG, JPEG, WebP or an InkCrank cam pair.',
      '支持 SVG、PNG、JPEG、WebP 或 InkCrank 凸轮套件。',
    ),
    cannotBuild: tr(
      'This shape did not pass the geometric checks. Try a simpler path.',
      '当前图案未通过几何检查，请简化路径再试。',
    ),
    videoUnsupported: tr(
      'This browser cannot encode H.264 here. You can export the animated SVG instead.',
      '当前浏览器无法在这里编码 H.264，仍可导出动态 SVG。',
    ),
    exportError: tr('The file could not be generated. Try another format.', '文件生成失败，请尝试其他格式。'),
  }
  return (
    choices[message] ??
    tr(
      'Could not read this drawing. Try a different file or a simpler shape.',
      '无法读取此图案，请更换文件或简化轮廓。',
    )
  )
}

export function problem(e?: unknown) {
  const p = $('#problem')
  p.hidden = !e
  p.textContent = e ? errorHint(e) : ''
}

export async function copyField(field: HTMLInputElement | HTMLTextAreaElement) {
  field.focus()
  field.select()
  try {
    await navigator.clipboard.writeText(field.value)
    return true
  } catch {
    try {
      return document.execCommand('copy')
    } catch {
      return false
    }
  }
}
