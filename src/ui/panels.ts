import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  Camera,
  Clapperboard,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileImage,
  Link,
  PackageOpen,
  ScanLine,
  Share2,
  SlidersHorizontal,
  Spline,
  RotateCcw,
  Info,
  type IconNode,
} from 'lucide'
import type { Workbench } from '../main.ts'
import { drawnStrokes, type Motion } from '../core/machine.ts'
import { fabricationChecks } from '../core/solver.ts'
import { pack } from '../core/cartridge.ts'
import { kit } from '../io/kit.ts'
import { plan } from '../render/blueprint.ts'
import { encoderAvailable, makeFilm } from '../render/film.ts'
import { $, $$, icon, tr, save, pathData, preview, REPO, ONLINE } from './common.ts'
import { dialog, problem, copyField } from './dialog.ts'
import { type, draw, importArt, disks } from './create.ts'

export type Panel = 'draw' | 'type' | 'import' | 'details' | 'share' | 'export' | 'about'

function share(app: Workbench) {
  const url = new URL(location.protocol === 'file:' ? ONLINE : location.href)
  url.search = ''
  if (app.ink) url.searchParams.set('ink', String(app.ink))
  url.hash = pack(app.motion.program)
  const modal = dialog(
    'share',
    Share2,
    tr('Send the two cams', '寄出两枚凸轮'),
    `
    <div class="postcard">${disks(app.motion)}</div>
    <p>${tr('The link carries the two rim profiles and pen-lift timing. Open it to reconstruct the drawing from those parts.', '链接里装着两枚凸轮的轮廓和抬笔时序。打开链接，绘图机就会从这些数据还原笔迹。')}</p>
    <div class="copy-line">
     <input class="field" id="share-link" readonly aria-label="${tr('Sharing link', '分享链接')}">
     <button class="primary" id="copy-link">${icon(Link, 16)}${tr('Copy link', '复制链接')}</button>
    </div>
    <p class="fine">${tr('Nothing is uploaded. Anyone who gets this link can recover the ink. Avoid sharing your real signature.', '图案不会上传。拿到链接的人都能复原笔迹，请避免分享真实签名。')}</p>
    <footer><span class="mono">IC1 · ${url.href.length.toLocaleString()} ${tr('characters', '字符')}</span>
      <a class="text-link" href="${url.href}" target="_blank" rel="noopener noreferrer">${tr('Test replay', '试播链接')}${icon(ArrowUpRight, 16)}</a></footer>`,
  )
  const input = $<HTMLInputElement>('#share-link')
  input.value = url.href
  input.onclick = () => input.select()
  const btn = $('#copy-link')
  btn.onclick = async () => {
    const ok = await copyField(input)
    if (modal.open)
      btn.innerHTML = ok ? icon(Check, 16) + tr('Copied', '已复制') : tr('Copy selection', '请手动复制')
  }
}

function option(id: string, symbol: IconNode, title: string, detail: string) {
  return `<button class="export-item" data-export="${id}"><span>${icon(symbol, 21)}</span>
    <span><b>${title}</b><small>${detail}</small></span>${icon(id === 'kit' ? ChevronRight : Download, 17)}</button>`
}

function drawingSVG(m: Motion, color: string) {
  const paths = drawnStrokes(m)
    .map((path) => `<path d="${pathData(path)}"/>`)
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-66 -64 132 128" width="132mm" height="128mm">
  <title>InkCrank ink trace</title><g fill="none" stroke="${color}" stroke-width="0.82" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`
}
function exportsPanel(app: Workbench) {
  const cancel = new AbortController()
  const modal = dialog(
    'export',
    Download,
    tr('Export', '导出'),
    `
    <div class="export-list">
      ${option('loop', FileImage, tr('README animation', 'README 动画'), tr('Animated SVG · one file, no scripts', '动态 SVG · 单文件，无脚本'))}
      ${app.studio && app.view !== 'plan' && encoderAvailable() ? option('film', Clapperboard, tr('Studio film', '运转短片'), tr('12 s MP4 · drawing and assembly, silent', '12 秒无声 MP4 · 绘制与机芯拆解')) : ''}
      ${option('plan', ScanLine, tr('Animated blueprint', '动态工程蓝图'), tr('SVG · plan view and dimensions', 'SVG · 俯视图与尺寸标注'))}
      ${option('drawing', Spline, tr('Ink only', '仅导出笔迹'), tr('SVG · transparent, editable paths', 'SVG · 透明背景，可编辑路径'))}
      ${app.studio && app.view !== 'plan' ? option('still', Camera, tr('Studio photograph', '三维定格'), tr('PNG · current angle and shaft position', 'PNG · 当前视角和主轴位置')) : ''}
      ${option('kit', PackageOpen, tr('Make a cam pair', '制作凸轮套件'), tr('Roller fit · STL, DXF, SVG, CSV and test jig', '滚轮适配 · STL、DXF、SVG、CSV 与测试夹具'))}
    </div>
    <div class="film-status" role="status" hidden><progress id="film-progress" max="1" value="0"></progress><span></span></div>
    <div class="embed">
      <label class="field-label" for="embed-code">${tr('Embed the animation in a README', '把动画插入 README')}</label>
      <p>${tr('Save the README animation beside your README.md and paste this line.', '将 README 动画和 README.md 放进同一目录，再粘贴这一行。')}</p>
      <div class="copy-line"><input class="field" id="embed-code" readonly>
      <button id="copy-code" class="secondary">${icon(Copy, 15)}${tr('Copy', '复制')}</button></div>
    </div>`,
    () => cancel.abort(),
  )
  const md = $<HTMLInputElement>('#embed-code')
  md.value = `[![My InkCrank plotter](./inkcrank.svg)](${REPO})`
  md.onclick = () => md.select()
  $('#copy-code').onclick = async () => {
    const ok = await copyField(md)
    $('#copy-code').innerHTML = ok
      ? icon(Check, 15) + tr('Copied', '已复制')
      : tr('Copy selection', '请手动复制')
  }
  for (const btn of $$<HTMLButtonElement>('[data-export]')) {
    btn.onclick = async () => {
      const which = btn.dataset.export
      if (which === 'kit') {
        details(app, true)
        return
      }
      problem()
      try {
        if (which === 'drawing')
          save(drawingSVG(app.motion, app.inkColor), 'image/svg+xml', 'inkcrank-ink.svg')
        else if (which === 'loop' || which === 'plan') {
          const data = plan(app.motion, {
            animate: true,
            blue: which === 'plan',
            guide: app.guide,
            seconds: app.seconds,
            ink: app.inkColor,
          }).svg
          save(data, 'image/svg+xml', which === 'loop' ? 'inkcrank.svg' : 'inkcrank-blueprint.svg')
        } else if (which === 'film' && app.studio) {
          const items = $$<HTMLButtonElement>('[data-export]')
          const status = $('.film-status')
          const progress = $<HTMLProgressElement>('#film-progress'),
            caption = $('.film-status span')
          items.forEach((b) => (b.disabled = true))
          status.hidden = false
          caption.textContent = tr('Preparing camera…', '正在准备相机…')
          try {
            const blob = await makeFilm(app.studio, cancel.signal, (f) => {
              progress.value = f
              caption.textContent =
                tr('Rendering · close to cancel', '渲染中 · 关闭即可取消') + '  ' + Math.round(f * 100) + '%'
            })
            if (cancel.signal.aborted) return
            save(blob, 'video/mp4', 'inkcrank.mp4')
          } finally {
            status.hidden = true
            items.forEach((b) => (b.disabled = false))
          }
        } else if (which === 'still' && app.studio) {
          btn.disabled = true
          const canvas = app.studio.still(app.phase, app.spread)
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
          if (!blob) throw Error('exportError')
          save(blob, 'image/png', 'inkcrank-studio.png')
        }
        if (modal.open) {
          const end = btn.querySelector(':scope > svg')!
          end.outerHTML = icon(Check, 17)
        }
      } catch (e) {
        if (!cancel.signal.aborted)
          problem(
            Error(
              which === 'film' && e instanceof Error && e.message === 'videoUnsupported'
                ? 'videoUnsupported'
                : 'exportError',
            ),
          )
      } finally {
        btn.disabled = false
      }
    }
  }
}
const metric = (label: string, value: string) => `<div><dt>${label}</dt><dd>${value}</dd></div>`
function details(app: Workbench, fromExport = false) {
  const model = app.printMotion()
  const checks = fabricationChecks(model)
  const fit = model.fit!
  const initial = app.hasOriginal
  const modal = dialog(
    'details',
    SlidersHorizontal,
    tr('Roller fit', '滚轮适配'),
    `
    <p>${tr('A point can enter a sharp valley. A round follower cannot. This fit rounds the corners and scales the travel to limit side thrust.', '尖顶可以探入急弯，滚轮却可能跨过凹槽。打样时会平滑尖角并缩小行程，以减小侧向推力。')}</p>
    <div class="engineering">
      <div class="profiles">${disks(model)}</div>
      <span>${icon(ArrowRight, 23)}</span>
      ${preview(model, app.inkColor)}
    </div>
    <div class="check-head ${checks.ok ? 'pass' : 'review'}">
      ${icon(checks.ok ? Check : Info, 16)}
      ${checks.ok ? tr('Sampled geometry passed', '采样几何检查通过') : tr('Review the geometry before cutting', '请先检查几何条件')}
    </div>
    <dl class="metrics">
      ${metric(tr('Plot scale', '复画比例'), (fit.scale * 100).toFixed(1) + '%')}
      ${metric(tr('Peak pressure angle', '峰值压力角'), checks.maxPressure.toFixed(2) + '° / 30°')}
      ${metric(tr('Min. convex pitch radius', '最小凸曲率半径'), fit.minCurvature.toFixed(2) + ' mm')}
      ${metric(tr('Min. radial clearance', '最小径向间隙'), checks.gap.toFixed(2) + ' mm')}
      ${metric(tr('Hub web, lower bound', '轴孔边距下限'), checks.minHubWeb.toFixed(2) + ' mm')}
      ${metric(tr('Path smoothing RMS', '平滑位移均方根'), fit.rms.toFixed(3) + ' mm')}
    </dl>
    <p class="fine">${tr('The kit includes fitted cam plates and a hand gauge for a 4 mm roller. The full chassis and pen lift are separate. No physical assembly has been tested.', '套件含适配直径 4 mm 滚轮的两枚凸轮和手动检测夹具。整机机架和抬笔机构需另行制作。尚未进行实物装配测试。')}</p>
    <footer>
      <button class="secondary" id="fit">${icon(initial ? RotateCcw : Box, 16)}${initial ? tr('Restore original', '还原原图') : tr('Try this fit', '试运行')}</button>
      <button class="primary" id="make-kit" ${checks.ok ? '' : 'disabled'}>${icon(Download, 16)}${tr('Download ZIP', '下载 ZIP')}</button>
    </footer>`,
  )
  $('#fit').onclick = () => {
    modal.close()
    app.toggleFit()
  }
  const build = $<HTMLButtonElement>('#make-kit')
  if (fromExport) build.focus({ preventScroll: true })
  build.onclick = () => {
    build.disabled = true
    problem()
    try {
      save(kit(model), 'application/zip', 'inkcrank-cams.zip')
      build.innerHTML = icon(Check, 16) + tr('ZIP ready', 'ZIP 已生成')
    } catch (e) {
      problem(e)
    } finally {
      build.disabled = false
    }
  }
}

function about(app: Workbench) {
  const modal = dialog(
    'about',
    BookOpen,
    tr('How InkCrank works', '绘图机的工作原理'),
    `
    <div class="demo-diagram">
      <div>${preview(app.motion, app.inkColor)}</div>${icon(ArrowRight)}
      <div class="profiles">${disks(app.motion)}</div>${icon(ArrowRight)}
      <div>${preview(app.motion, app.inkColor)}</div>
    </div>
    <ol>
      <li><b>${tr('Turn a line into two profiles', '把线条写进轮廓')}</b><p>${tr(
        'Each turn has 2,048 stations. At each angle a radius records one coordinate. X goes on the brass cam, Y on the copper cam.',
        '一圈分成 2,048 个角度，每个角度的半径记录一个坐标。黄铜凸轮记录 X，红铜凸轮记录 Y。',
      )}</p></li>
      <li><b>${tr('Turn the shaft back into ink', '转动主轴，还原笔迹')}</b><p>${tr(
        'The followers push racks. Each rack turns a small gear and a drum five times its radius. Two cables move the pen. A separate timing track lifts it between strokes.',
        '从动件推动齿条，齿条带动小齿轮和半径为它五倍的卷筒。两条拉索移动笔尖，抬笔时序另外记录。',
      )}</p></li>
      <li><b>${tr('Try it yourself', '亲手验证')}</b><p>${tr(
        'Drag the X cam to wind, or drag elsewhere to orbit. Use Share to send the rims alone with their timing. To check a print, import both exported STL files together.',
        '拨动 X 凸轮可以手摇，拖动其他位置可以旋转视角。分享链接只带轮廓和抬笔时序。将导出的两块 STL 一起导入，还能从网格复画。',
      )}</p></li>
    </ol>
    <div class="keyboard"><span><kbd>Space</kbd>${tr('Play / pause', '播放 / 暂停')}</span><span><kbd>← →</kbd>${tr('Step', '微调')}</span><span><kbd>F</kbd>${tr('Focus', '专注')}</span><span><kbd>D</kbd>${tr('Draw', '手绘')}</span></div>
    <footer><a class="text-link" href="${REPO}/blob/main/docs/mechanics.md" target="_blank" rel="noopener noreferrer">${tr('Engineering notes', '技术说明')}${icon(ArrowUpRight, 15)}</a>
      <button id="try-draw" class="primary">${tr('Draw a path', '开始手绘')}${icon(ArrowRight, 16)}</button>
    </footer>`,
  )
  $('#try-draw').onclick = () => {
    modal.close()
    draw(app)
  }
}

export function openPanel(app: Workbench, key: Panel, files?: File[]) {
  switch (key) {
    case 'draw':
      draw(app)
      break
    case 'type':
      type(app)
      break
    case 'import':
      importArt(app, files)
      break
    case 'share':
      share(app)
      break
    case 'export':
      exportsPanel(app)
      break
    case 'details':
      details(app)
      break
    case 'about':
      about(app)
      break
  }
}
