import { ArrowRight, Pencil, Type, Undo2, Redo2, Trash2, ImageUp, Upload, PenTool } from 'lucide'
import type { Workbench } from '../main.ts'
import { $, $$, icon, tr, preview, type Source } from './common.ts'
import { dialog, problem } from './dialog.ts'
import { outline, type Motion, type Strokes, type Point } from '../core/machine.ts'
import { compile } from '../core/solver.ts'
import { readSvg } from '../io/svg.ts'
import { cursive, outlineText } from '../io/lettering.ts'
import { readRaster, simplify, trace, type Raster } from '../io/trace.ts'
import { readMachineFiles } from '../io/kit.ts'
import { MAX_STROKES } from '../core/schedule.ts'

export function disks(m: Motion) {
  return m.program.rims
    .map((rim, i) => {
      const pts = outline(rim).filter((_, j) => !(j % 3))
      const path = 'M' + pts.map(([x, y]) => x.toFixed(2) + ' ' + (-y).toFixed(2)).join('L') + 'Z'
      return `<svg viewBox="-43 -43 86 86" aria-label="${i ? 'Y' : 'X'}">
      <circle r="42" stroke="#dbd9ce" stroke-width=".7" fill="#eeede5"/>
      <circle r="38" stroke="#a4a69a" stroke-width=".7" stroke-dasharray=".6 2.4" fill="none"/>
      <path fill="${i ? '#dd9855' : '#edc076'}" stroke="#855224" d="${path}"/>
      <circle r="8.6" fill="#232729"/>
      <text text-anchor="middle" fill="#ffffff" font-size="10" y="3.5">${i ? 'Y' : 'X'}</text>
    </svg>`
    })
    .join('')
}

function finishBar() {
  return `<footer>
    <div id="minis" class="minis"></div>
    <button class="primary" id="apply" disabled>${tr('Build cams', '生成凸轮')}${icon(ArrowRight, 16)}</button>
  </footer>`
}
function editor(app: Workbench, kind: Source) {
  const apply = $<HTMLButtonElement>('#apply')
  let output: Motion | undefined
  apply.onclick = () => {
    if (!output) return
    $<HTMLDialogElement>('#modal').close()
    app.install(output, kind)
  }
  function update(m?: Motion, newKind?: Source) {
    output = m
    if (newKind) kind = newKind
    problem()
    apply.disabled = !m
    $('#minis').innerHTML = m ? disks(m) : ''
    const p = $('#editor-output')
    if (p) p.innerHTML = m ? preview(m, app.inkColor) : ''
  }
  function run(build: () => Strokes) {
    try {
      update(compile(build()))
    } catch (e) {
      update()
      problem(e)
    }
  }
  return { update, run }
}

function smoothPath(line: Point[]) {
  let pts = line
  for (let pass = 0; pass < 2; pass++) {
    const next: Point[] = [pts[0]]
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i - 1],
        [u, v] = pts[i]
      next.push([0.75 * x + 0.25 * u, 0.75 * y + 0.25 * v], [0.25 * x + 0.75 * u, 0.25 * y + 0.75 * v])
    }
    next.push(pts.at(-1)!)
    pts = next
  }
  return pts
}

export function draw(app: Workbench) {
  const modal = dialog(
    'draw',
    Pencil,
    tr('Draw a path', '手绘路径'),
    `
    <p>${tr('Sketch on the paper. Lift your pen to start another stroke.', '在纸上画画，抬笔后可以接着画下一笔。')}</p>
    <div class="drawing-surface">
      <span id="start-hint">${icon(PenTool, 28)}${tr('Start anywhere', '从任意处落笔')}</span>
      <canvas id="pad" width="1440" height="1060" aria-label="${tr('Freehand drawing area', '手绘区域')}"></canvas>
    </div>
    <div class="drawing-tools">
      <button id="undo">${icon(Undo2, 16)}${tr('Undo', '撤销')}</button>
      <button id="redo">${icon(Redo2, 16)}${tr('Redo', '重做')}</button>
      <button id="clear">${icon(Trash2, 15)}${tr('Clear', '清空')}</button>
      <label><input type="checkbox" id="smooth" role="switch" checked>${tr('Smooth', '平滑')}</label>
    </div>${finishBar()}`,
  )
  const { update, run } = editor(app, 'drawing')
  const canvas = $<HTMLCanvasElement>('#pad')
  const ctx = canvas.getContext('2d')!
  const smooth = $<HTMLInputElement>('#smooth')
  const hint = $('#start-hint')
  const strokes: Strokes = [],
    history: Strokes = []
  let pointer: number | null = null,
    line: Point[] = []
  let paths: Strokes = []
  function repaint() {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = app.inkColor
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.lineWidth = 7.2
    hint.hidden = !!(strokes.length || line.length)
    for (const path of [...paths, line]) {
      if (path.length < 2) continue
      ctx.beginPath()
      ctx.moveTo(...path[0])
      for (let j = 1; j < path.length; j++) ctx.lineTo(...path[j])
      ctx.stroke()
    }
  }
  function changed() {
    $<HTMLButtonElement>('#undo').disabled = !strokes.length
    $<HTMLButtonElement>('#redo').disabled = !history.length
    $<HTMLButtonElement>('#clear').disabled = !strokes.length
    paths = strokes.map((p) => (smooth.checked ? smoothPath(p) : p))
    repaint()
    if (strokes.length) run(() => paths)
    else update()
  }
  function point(e: PointerEvent) {
    const box = canvas.getBoundingClientRect()
    const x = Math.min(1440, Math.max(0, ((e.clientX - box.left) * canvas.width) / box.width))
    const y = Math.min(1060, Math.max(0, ((e.clientY - box.top) * canvas.height) / box.height))
    const prev = line.at(-1)
    if (!prev || Math.hypot(x - prev[0], y - prev[1]) > 2.5) line.push([x, y])
  }
  canvas.onpointerdown = (e) => {
    if (pointer !== null || e.button !== 0) return
    if (strokes.length >= MAX_STROKES) {
      problem(Error('tooManyStrokes'))
      return
    }
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    point(e)
    repaint()
  }
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId) return
    for (const q of e.getCoalescedEvents?.() ?? []) point(q)
    point(e)
    repaint()
  }
  canvas.onpointerup = (e) => {
    if (pointer !== e.pointerId) return
    point(e)
    if (line.length >= 2) {
      strokes.push(simplify(line, 1.5))
      history.length = 0
    }
    pointer = null
    line = []
    changed()
  }
  canvas.onpointercancel = () => {
    pointer = null
    line = []
    repaint()
  }
  $('#undo').onclick = () => {
    if (strokes.length) history.push(strokes.pop()!)
    changed()
  }
  $('#redo').onclick = () => {
    if (history.length) strokes.push(history.pop()!)
    changed()
  }
  $('#clear').onclick = () => {
    history.length = strokes.length = 0
    changed()
  }
  modal.onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      $(e.shiftKey ? '#redo' : '#undo').click()
    }
  }
  smooth.onchange = changed
  changed()
}

export function type(app: Workbench) {
  dialog(
    'type',
    Type,
    tr('Make lettering', '文字绘图'),
    `
    <label class="field-label" for="words">${tr('Text', '文字内容')}</label>
    <input class="field" type="text" id="words" value="${tr('inkcrank', '墨迹')}" maxlength="24" autocomplete="off" spellcheck="false">
    <div class="picker" role="group" aria-label="${tr('Typeface', '字形')}">
     <button data-face="script">${tr('Cursive · a–z', '连笔 · a–z')}</button>
     <button data-face="sans">${tr('Sans', '黑体')}</button>
     <button data-face="serif">${tr('Serif', '宋体')}</button>
    </div>
    <div id="editor-output" role="img" class="drawing-surface" aria-label="${tr('Text preview', '文字预览')}"></div>
    <p>${tr('Cursive joins lowercase letters. Sans and Serif trace the outlines of fonts on this device.', '连笔使用小写英文字母。黑体和宋体会描出本机字体轮廓。')}</p>
    ${finishBar()}`,
  )
  const { run, update } = editor(app, 'type')
  const text = $<HTMLInputElement>('#words')
  const btns = $$<HTMLButtonElement>('[data-face]')
  let font = tr('script', 'sans')
  let requested = font
  function redraw() {
    const value = text.value.trim()
    const allowed = /^[a-zA-Z\s]+$/.test(value)
    font = !allowed && requested === 'script' ? 'sans' : requested
    for (const b of btns) b.setAttribute('aria-pressed', String(b.dataset.face === font))
    btns[0].disabled = !!value && !allowed
    if (!value) {
      update()
      return
    }
    run(() => (font === 'script' ? cursive(value) : outlineText(value, font === 'serif')))
  }
  for (const b of btns)
    b.onclick = () => {
      requested = b.dataset.face!
      redraw()
    }
  text.oninput = (e) => {
    if (!(e as InputEvent).isComposing) redraw()
  }
  text.addEventListener('compositionend', redraw)
  text.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) $('#apply').click()
  }
  redraw()
  text.focus()
  text.select()
}

export function importArt(app: Workbench, files?: File[]) {
  let current = true
  const modal = dialog(
    'import',
    ImageUp,
    tr('Import to the machine', '导入绘图机'),
    `
    <p>${tr('Choose vector outlines, a high-contrast image, or your InkCrank cam kit. Files stay on your device.', '选择矢量路径、高对比度图像或 InkCrank 凸轮套件。文件只在本机处理。')}</p>
    <input hidden type="file" id="file" multiple accept=".svg,.png,.webp,.jpg,.jpeg,.stl,.csv,.zip">
    <button id="choose" class="drawing-surface">
      <span id="drop-label">${icon(Upload, 25)}<strong>${tr('Choose files or drop here', '选取文件或拖放至此')}</strong><small>SVG · PNG · JPEG · WebP · STL · ZIP</small></span>
      <span id="editor-output" hidden></span>
    </button>
    <div class="trace-options" hidden>
      <label>${tr('Threshold', '阈值')}<input type="range" min="1" max="254" value="128" id="threshold"></label>
      <label>${tr('Invert', '反色')}<input type="checkbox" id="invert" role="switch"></label>
    </div>
    <p id="import-help">${tr('For a physical replay, select X.stl and Y.stl together. Add lift.csv to preserve pen lifts.', '要从零件复画，同时选择 X.stl 和 Y.stl。加入 lift.csv 即可保留抬笔时序。')}</p>
    ${finishBar()}`,
    () => {
      current = false
    },
  )
  const panel = editor(app, 'image')
  const input = $<HTMLInputElement>('#file')
  const threshold = $<HTMLInputElement>('#threshold'),
    invert = $<HTMLInputElement>('#invert')
  let raster: Raster | undefined,
    generation = 0
  function show(m?: Motion, source: Source = 'image') {
    panel.update(m, source)
    $('#drop-label').hidden = !!m
    $('#editor-output').hidden = !m
  }
  function traceRaster() {
    if (!raster) return
    try {
      const { values, width, height } = raster
      show(compile(trace(values, width, height, threshold.valueAsNumber, invert.checked)))
    } catch (e) {
      show()
      problem(e)
    }
  }
  async function read(files: File[]) {
    const file = files[0]
    if (!file) return
    const id = ++generation
    const alive = () => current && modal.open && generation === id
    raster = undefined
    show()
    $('.trace-options').hidden = true
    $('#import-help').textContent = files.map((f) => f.name).join(' + ')
    try {
      if (files.length > 3 || files.some((f) => f.size > 10e6)) throw Error('fileSize')
      if (/\.(zip|stl|csv)$/i.test(file.name)) {
        const { motion, hasGate } = await readMachineFiles(files)
        if (!alive()) return
        show(motion, 'plates')
        $('#import-help').textContent = hasGate
          ? tr('Rebuilt from the two STL surfaces and the lift gate.', '已读取两块 STL 的表面和抬笔时序。')
          : tr(
              'Rebuilt from STL surfaces. Without lift.csv the pen stays down.',
              '已从 STL 曲面重建。未提供 lift.csv，全程落笔。',
            )
      } else if (/\.svg$/i.test(file.name)) {
        const text = await file.text()
        if (alive()) show(compile(readSvg(text)))
      } else if (/\.(png|webp|jpe?g)$/i.test(file.name)) {
        const img = await readRaster(file)
        if (!alive()) return
        raster = img
        $('.trace-options').hidden = false
        threshold.value = '128'
        invert.checked = false
        traceRaster()
      } else throw Error('fileType')
    } catch (e) {
      if (alive()) problem(e)
    }
  }
  $('#choose').onclick = () => input.click()
  modal.ondragover = (e) => {
    e.preventDefault()
  }
  modal.ondrop = (e) => {
    e.preventDefault()
    if (e.dataTransfer?.files.length) read(Array.from(e.dataTransfer.files))
  }
  input.onchange = () => {
    read(Array.from(input.files ?? []))
    input.value = ''
  }
  threshold.oninput = traceRaster
  invert.onchange = traceRaster
  if (files) read(files)
}
