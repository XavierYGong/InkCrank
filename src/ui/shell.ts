import {
  Pencil,
  Type,
  ImageUp,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Scan,
  Box,
  Layers,
  ScanLine,
  Orbit,
  BookOpen,
  Github,
  ArrowUpRight,
  Maximize,
  Minimize,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Share2,
  Download,
  VolumeX,
  Move3d,
  Play,
  SlidersHorizontal,
  Eye,
  Hand,
  SquareDashed,
} from 'lucide'
import { art, names, type Preset } from '../core/art.ts'
import { compile } from '../core/solver.ts'
import { icon, button, title, tr, preview, REPO } from './common.ts'

export const palette = ['#172534', '#204fb0', '#cf401d', '#197265', '#844281']
export const inkName = (i: number) =>
  [
    tr('Carbon', '炭黑'),
    tr('Cobalt', '钴蓝'),
    tr('Vermilion', '朱红'),
    tr('Jade', '松绿'),
    tr('Mulberry', '桑紫'),
  ][i]
export const modes = ['machine', 'exploded', 'plan'] as const
export type ViewMode = (typeof modes)[number]
const demos = Object.fromEntries(names.map((k) => [k, preview(compile(art[k]()))])) as Record<Preset, string>
const logo = `<svg width="40" height="40" viewBox="3 3 44 44" aria-hidden="true">
  <g fill="none" stroke="currentColor" stroke-width="3.6">
    <ellipse cx="20" cy="22" rx="11.5" ry="16.7" transform="rotate(39 20 22)"/>
    <ellipse cx="30" cy="28" rx="11.5" ry="16.7" transform="rotate(39 30 28)"/>
  </g>
  <circle cx="25" cy="25" r="4.6" fill="#fa5625" stroke="var(--ui)" stroke-width="1.2"/>
</svg>`

export const fullIcon = (on: boolean) => icon(on ? Minimize : Maximize, 17)
export function shell() {
  const views = [
    [icon(Box), tr('Machine', '立体机芯')],
    [icon(Layers), tr('Exploded', '爆炸视图')],
    [icon(ScanLine), tr('Blueprint', '工程蓝图')],
  ]
  const tools = [
    [icon(Pencil, 16), tr('Draw', '手绘'), 'draw'],
    [icon(Type, 17), tr('Type', '文字'), 'type'],
    [icon(ImageUp, 17), tr('Import', '导入'), 'import'],
  ]
  return `
    <header class="mast">
      <h1>${logo}InkCrank</h1>
      <nav class="switcher" aria-label="${tr('View', '视图')}">
        ${views.map(([svg, text], i) => `<button data-view="${modes[i]}" aria-pressed="${i === 0}">${svg}${text}</button>`).join('')}
      </nav>
      <div class="links">
        <button id="about" title="${tr('How it works', '工作原理')}" aria-label="${tr('How it works', '工作原理')}">${icon(BookOpen, 18)}<span>${tr('How it works', '工作原理')}</span></button>
        <button id="lang" aria-label="${tr('切换到中文', 'Switch to English')}">${tr('中文', 'EN')}</button>
        <a href="${REPO}" target="_blank" rel="noopener noreferrer" class="to-github" aria-label="GitHub">${icon(Github, 18)}<span>GitHub${icon(ArrowUpRight, 14, 1.9)}</span></a>
      </div>
    </header>
    <main id="instrument">
      <div class="viewport">
        <section id="stage" aria-label="${tr('Mechanical plotter', '机械绘图机')}">
          <canvas id="machine" aria-label="${tr('3D plotter. Drag to orbit, drag the upper cam to wind.', '三维绘图机。拖动旋转视角，拖动上方凸轮转动主轴。')}"></canvas>
          <div id="plan" hidden></div>
          <div id="loader" aria-live="polite">${tr('Assembling the movement…', '正在组装机芯…')}</div>
          <div class="stage-over">
            <div class="stage-left">
              <div class="view-note" id="note"><span></span><b></b></div>
              <div id="spread-control" hidden>
                <label for="separation">${tr('Separation', '拆解程度')}</label>
                <input id="separation" type="range" min="0" max="100" step="1" value="100">
                <span id="spread-readout" class="mono">100%</span>
              </div>
            </div>
            <div class="cam-tools">
              <div class="camera">
                ${button('zoom-out', ZoomOut, tr('Zoom out', '缩小'), 17)}
                ${button('zoom-in', ZoomIn, tr('Zoom in', '放大'), 17)}
                ${button('top', SquareDashed, tr('Overhead view', '正上方视角'), 17)}
                ${button('center', Scan, tr('Reset view', '恢复默认视角'), 17)}
              </div>
              ${button('full', Maximize, tr('Focus mode', '专注模式'), 17)}
            </div>
          </div>
          <div id="part-labels" hidden></div>
          <div id="hint">
            <span>${icon(Orbit, 15)}${tr('Drag to orbit', '拖动旋转')}</span>
            <span>${icon(Hand, 14)}${tr('Turn the X cam to wind', '拨动 X 轴凸轮')}</span>
          </div>
          <div id="explore" hidden>${icon(Move3d, 15)}${tr('Drag to orbit · Scroll to separate', '拖动旋转 · 滚轮拆解')}</div>
          <div id="drop-target" hidden>${icon(ImageUp, 32)}${tr('Drop artwork or a cam pair', '放入图案或一对凸轮')}</div>
        </section>
        <div class="transport">
          <button id="play" aria-label="${tr('Play', '播放')}">${icon(Play, 18)}</button>
          ${button('rewind', RotateCcw, tr('Return to zero', '主轴归零'), 18)}
          <div class="seek">
            <div class="scale"><i></i></div>
            <input id="phase" type="range" min="0" max="3600" step="1" value="0" aria-label="${tr('Shaft angle', '主轴角度')}">
          </div>
          <span class="angle mono" id="angle">0.0°</span>
          <div class="speed">
            <select id="speed" aria-label="${tr('Speed', '速度')}">
              ${[0.25, 0.5, 1, 1.5, 2, 4].map((v) => `<option value="${v}">${v}×</option>`).join('')}
            </select>
            ${icon(ChevronDown, 14)}
          </div>
          ${button('audio', VolumeX, tr('Turn on mechanical sounds', '开启机械声'), 19)}
        </div>
      </div>
      <aside>
        <div class="inspector">
          <section class="art">
            <div class="eyebrow"><h2>${tr('Artwork', '绘图样式')}</h2><span class="mono" id="number"></span></div>
            <div class="art-title"><h3 id="piece"></h3><div class="pair">
              ${button('prev', ChevronLeft, tr('Previous drawing', '上一幅'))}
              ${button('next', ChevronRight, tr('Next drawing', '下一幅'))}
            </div></div>
            <div class="presets" role="group" aria-label="${tr('Examples', '预设图案')}">
              ${names.map((k) => `<button data-art="${k}" aria-label="${title(k)}" title="${title(k)}">${demos[k]}</button>`).join('')}
            </div>
            <div class="methods">${tools.map(([svg, label, id]) => `<button id="${id}">${svg}${label}</button>`).join('')}</div>
          </section>
          <section class="marking">
            <div class="color-row">
              <h2>${tr('Ink', '墨色')}</h2>
              <div class="swatches" role="group" aria-label="${tr('Ink color', '墨水颜色')}">
                ${palette.map((v, i) => `<button data-ink="${i}" style="--ink:${v}" title="${inkName(i)}" aria-label="${inkName(i)}"></button>`).join('')}
              </div>
            </div>
            <label class="guide-row">
              <span>${icon(Eye, 16)}${tr('Trace guide', '轨迹底稿')}</span>
              <input role="switch" id="guide" type="checkbox" checked>
            </label>
          </section>
          <section class="motion">
            <div class="eyebrow"><h2>${tr('Pen travel', '笔尖位移')}</h2>
              <button id="details">${icon(SlidersHorizontal, 14)}${tr('Mechanics', '机械参数')}</button>
            </div>
            <div class="graph-stats mono">
              <span><i>X</i><b id="dx">0.00</b> mm</span>
              <span><i>Y</i><b id="dy">0.00</b> mm</span>
            </div>
            <div id="graph" title="${tr('Drag to scrub', '拖动查看轨迹')}" aria-hidden="true"></div>
            <div class="graph-caption mono"><span>0°</span><span>180°</span><span>360°</span></div>
          </section>
        </div>
        <section class="publish">
          <button class="secondary" id="share">${icon(Share2, 16)}${tr('Share', '分享')}</button>
          <button class="primary" id="export">${icon(Download, 17, 2)}${tr('Export', '导出')}</button>
        </section>
      </aside>
    </main>
  `
}
