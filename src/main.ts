import './style.css'
import './panels.css'
import { Pause, Play, Volume2, VolumeX } from 'lucide'
import { art, names, type Preset } from './core/art.ts'
import { pose, clamp, drawnStrokes, type Motion, type Strokes } from './core/machine.ts'
import { compile } from './core/solver.ts'
import { starPair } from './geometry/challenge.ts'
import { readPair } from './geometry/cams.ts'
import { unpack } from './core/cartridge.ts'
import { mountPlan } from './render/blueprint.ts'
import type { Studio } from './render/studio.ts'
import { $, $$, icon, tr, flipLanguage, title, setLabel, toast, type Source } from './ui/common.ts'
import { shell, fullIcon, palette, type ViewMode } from './ui/shell.ts'
import { graph } from './ui/graph.ts'
import { labels } from './ui/labels.ts'
import { MechanismAudio } from './ui/sound.ts'
import { openPanel, type Panel } from './ui/panels.ts'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const elapsedPerTurn = 12
const axis = (v: number) => v.toFixed(1) + '°'

export class Workbench {
  source: Source = 'rosette'
  motion: Motion = compile(art.rosette())
  studio?: Studio
  view: ViewMode = 'machine'
  phase = reduced.matches ? 1 : 0.76
  playing = !reduced.matches
  ink = 0
  guide = true
  speed = 1
  spread = 0
  private spreadGoal = 0
  private dirty = true
  private zooming = false
  private failed = false
  private change = 0
  private lastTime = 0
  private hold = 0
  private sound = new MechanismAudio()
  private callouts?: ReturnType<typeof labels>
  private drawGraph?: ReturnType<typeof graph>
  private drawPlan?: ReturnType<typeof mountPlan>
  private candidates?: Motion
  private original?: Motion
  private binding = new AbortController()
  private initError = false

  constructor() {
    const query = new URLSearchParams(location.search)
    const id = names.find((item) => item === query.get('art'))
    if (id) {
      this.source = id
      this.motion = compile(art[id]())
    }
    if (query.get('art') === 'star') {
      // Reconstruct the special demo from the same two meshes that ship in star.zip.
      this.source = 'star'
      this.motion = readPair(starPair())
      this.guide = false
      this.phase = reduced.matches ? 1 : 0.9
    }
    const initial = query.get('view')
    if (initial === 'plan' || initial === 'exploded') this.view = initial
    if (this.view === 'exploded') this.spread = this.spreadGoal = 1
    if (location.hash.startsWith('#ic1.')) this.loadHash()
    this.build()
    if (this.initError)
      toast(tr('This cam link is damaged. Loading the first example.', '凸轮链接损坏，已载入预设图案。'))
    window.addEventListener('hashchange', () => {
      if (location.hash.startsWith('#ic1.')) {
        this.loadHash()
        if (this.initError) toast(tr('Invalid cam link.', '无法读取凸轮链接。'))
        else this.updateDrawing()
      }
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.sound.silence()
      this.lastTime = 0
      this.dirty = true
    })
    $('#modal').addEventListener('close', () => {
      this.lastTime = 0
      this.dirty = true
    })
    requestAnimationFrame(this.loop)
  }
  get inkColor() {
    return palette[this.ink]
  }
  get hasOriginal() {
    return !!this.original
  }
  get seconds() {
    return elapsedPerTurn / this.speed
  }

  private loadHash() {
    try {
      const loaded = unpack(location.hash.slice(1))
      this.source = 'link'
      this.motion = loaded
      const color = Number(new URLSearchParams(location.search).get('ink') || 0)
      this.ink = palette[color] ? color : 0
      this.original = this.candidates = undefined
      this.phase = reduced.matches ? 1 : 0
      this.playing = !reduced.matches
      this.initError = false
    } catch {
      this.initError = true
    }
  }
  private build() {
    this.binding.abort()
    this.binding = new AbortController()
    const opts = { signal: this.binding.signal }
    const root = $('#app'),
      oldCanvas = root.querySelector('canvas')
    root.innerHTML = shell()
    this.callouts = labels()
    document.documentElement.lang = tr('en', 'zh-CN')
    document.title = tr('InkCrank — Mechanical drawing machine', 'InkCrank — 机械绘图机')
    if (oldCanvas && this.studio) $('#machine').replaceWith(oldCanvas)
    const canvas = $<HTMLCanvasElement>('#machine')
    if (!this.studio && !this.failed) this.boot(canvas)
    else $('#loader').hidden = true

    $('#lang').onclick = () => {
      flipLanguage()
      this.build()
    }
    for (const key of ['draw', 'type', 'import', 'share', 'export', 'about', 'details'] as Panel[]) {
      $('#' + key).onclick = () => this.panel(key)
    }
    for (const btn of $$('button[data-view]'))
      btn.onclick = () => this.selectView(btn.dataset.view as ViewMode)
    for (const btn of $$('button[data-art]')) btn.onclick = () => this.example(btn.dataset.art as Preset)
    for (const btn of $$('button[data-ink]')) btn.onclick = () => this.color(Number(btn.dataset.ink))
    $('#prev').onclick = () => this.next(-1)
    $('#next').onclick = () => this.next(1)
    const gu = $<HTMLInputElement>('#guide')
    gu.checked = this.guide
    gu.onchange = () => {
      this.guide = gu.checked
      this.updateStyle()
    }
    $('#play').onclick = () => this.setRunning(!this.playing)
    $('#rewind').onclick = () => this.seek(0, false)
    const range = $<HTMLInputElement>('#phase')
    range.oninput = () => this.seek(range.valueAsNumber / 3600)
    const speed = $<HTMLSelectElement>('#speed')
    speed.value = String(this.speed)
    speed.onchange = () => {
      this.speed = Number(speed.value)
    }
    $('#audio').onclick = async () => {
      try {
        await this.sound.toggle()
        this.soundLabel()
      } catch {
        toast(tr('Audio is unavailable.', '此环境不支持音频。'))
      }
    }
    const control = $<HTMLInputElement>('#separation')
    control.oninput = () => this.setSeparation(control.valueAsNumber / 100, true)
    $('#center').onclick = () =>
      this.studio?.aim(this.view === 'exploded' ? 'exploded' : 'studio', reduced.matches)
    $('#top').onclick = () => this.studio?.aim('top', reduced.matches)
    $('#zoom-in').onclick = () => this.studio?.adjustZoom(0.23)
    $('#zoom-out').onclick = () => this.studio?.adjustZoom(-0.23)
    $('#full').onclick = () => this.focus()
    const plot = $('#graph')
    function read(e: PointerEvent) {
      const r = plot.getBoundingClientRect()
      return clamp((e.clientX - r.left) / r.width, 0, 1)
    }
    plot.onpointerdown = (e) => {
      plot.setPointerCapture(e.pointerId)
      this.seek(read(e))
    }
    plot.onpointermove = (e) => {
      if (plot.hasPointerCapture(e.pointerId)) this.seek(read(e))
    }
    window.addEventListener('keydown', (e) => this.key(e), opts)
    window.addEventListener(
      'dragover',
      (e) => {
        if (!e.dataTransfer?.types.includes('Files') || $('dialog').hasAttribute('open')) return
        e.preventDefault()
        $('#drop-target').hidden = false
      },
      opts,
    )
    window.addEventListener(
      'dragleave',
      (e) => {
        if (!e.relatedTarget) $('#drop-target').hidden = true
      },
      opts,
    )
    window.addEventListener(
      'drop',
      (e) => {
        if ($('dialog').hasAttribute('open')) return
        e.preventDefault()
        $('#drop-target').hidden = true
        if (e.dataTransfer?.files.length) this.panel('import', Array.from(e.dataTransfer.files))
      },
      opts,
    )
    this.updateDrawing(false)
    this.updateMode()
    this.soundLabel()
    this.focusLabel()
  }

  private async boot(canvas: HTMLCanvasElement) {
    const token = ++this.change
    try {
      if (!window.WebGL2RenderingContext) throw new Error('noGL')
      const { createStudio } = await import('./render/studio.ts')
      if (token !== this.change || !canvas.isConnected) return
      this.studio = createStudio(canvas, this.motion, {
        onChange: () => {
          this.dirty = true
        },
        onSeek: (t) => this.seek(t),
        onSpread: (f) => this.setSeparation(f, true),
        inExplodedView: () => this.view === 'exploded',
        onFail: () => this.fallback(),
      })
      this.updateStyle()
      this.studio.aim(this.view === 'exploded' ? 'exploded' : 'studio', true)
      this.studio.render(this.phase, this.spread, true)
      $('#loader').hidden = true
      this.dirty = true
    } catch (e) {
      console.warn('InkCrank · using the vector plan', e)
      this.fallback()
    }
  }
  private fallback() {
    this.failed = true
    this.studio?.dispose()
    this.studio = undefined
    $('#loader').hidden = true
    this.selectView('plan')
    toast(
      tr(
        'WebGL is unavailable. The live drawing is running in 2D.',
        '当前环境未启用 WebGL，已切换到二维机械图。',
      ),
    )
  }
  private key(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || $('dialog').hasAttribute('open')) return
    if (e.key === 'Escape' && $('#app').classList.contains('focus')) {
      this.focus()
      return
    }
    if ((e.target as HTMLElement)?.closest('button,input,select,a,textarea')) return
    if (e.code === 'Space') {
      e.preventDefault()
      this.setRunning(!this.playing)
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      this.seek(clamp(this.phase + (e.key === 'ArrowLeft' ? -1 : 1) / 180, 0, 1))
    }
    if (e.key.toLowerCase() === 'f') this.focus()
    if (e.key.toLowerCase() === 'd') this.panel('draw')
    if (e.key.toLowerCase() === 'e') this.panel('export')
    if (e.key.toLowerCase() === 'r') this.seek(0, false)
    if (['1', '2', '3', '4', '5', '6'].includes(e.key)) this.example(names[Number(e.key) - 1])
  }
  private soundLabel() {
    const b = $('#audio')
    b.innerHTML = icon(this.sound.enabled ? Volume2 : VolumeX, 19)
    b.setAttribute('aria-pressed', String(this.sound.enabled))
    setLabel(b, this.sound.enabled ? tr('Mute', '静音') : tr('Turn on mechanical sounds', '开启机械声'))
  }
  panel(key: Panel, files?: File[]) {
    this.sound.silence()
    openPanel(this, key, files)
  }
  private focus() {
    $('#app').classList.toggle('focus')
    this.focusLabel()
    window.scrollTo(0, 0)
  }
  private focusLabel() {
    const on = $('#app').classList.contains('focus')
    const b = $('#full')
    b.innerHTML = fullIcon(on)
    setLabel(b, on ? tr('Exit focus', '退出专注模式') : tr('Focus mode', '专注模式'))
  }
  private next(dir: number) {
    const index = names.indexOf(this.source as Preset)
    this.example(
      names[index === -1 ? (dir === 1 ? 0 : names.length - 1) : (index + dir + names.length) % names.length],
    )
  }
  private example(id: Preset) {
    this.install(compile(art[id]()), id)
  }
  private restart() {
    this.phase = reduced.matches ? 1 : 0
    this.hold = 0
    this.playing = !reduced.matches
    this.updateDrawing()
  }
  install(motion: Motion, source: Source) {
    if (location.hash && location.protocol !== 'file:')
      history.replaceState(null, '', location.pathname + location.search)
    this.source = source
    this.motion = motion
    this.candidates = this.original = undefined
    this.restart()
    if (matchMedia('(max-width:900px)').matches) window.scrollTo({ top: 0, behavior: 'instant' })
  }
  useInput(lines: Strokes, kind: Source) {
    this.install(compile(lines), kind)
  }

  printMotion() {
    if (this.motion.fit) return this.motion
    if (!this.candidates) this.candidates = compile(drawnStrokes(this.motion), 'roller')
    return this.candidates
  }
  toggleFit() {
    if (this.original) {
      this.motion = this.original
      this.original = undefined
    } else {
      const result = this.printMotion()
      this.original = this.motion
      this.motion = result
    }
    this.restart()
  }
  private updateDrawing(rebuild = true) {
    if (rebuild) this.studio?.load(this.motion)
    $('#piece').textContent = title(this.source)
    const i = names.indexOf(this.source as Preset)
    $('#number').textContent = i < 0 ? tr('CUSTOM', '自定') : `0${i + 1} / 0${names.length}`
    for (const b of $$('[data-art]')) b.setAttribute('aria-pressed', String(b.dataset.art === this.source))
    this.drawGraph = graph($('#graph'), this.motion)
    this.updateStyle()
    this.setRunning(this.playing)
  }
  private color(i: number) {
    this.ink = i
    this.updateStyle()
  }
  private updateStyle() {
    for (const b of $$('[data-ink]'))
      b.setAttribute('aria-pressed', String(Number(b.dataset.ink) === this.ink))
    this.studio?.ink(this.inkColor)
    this.studio?.showGuide(this.guide)
    this.updatePlan()
    this.dirty = true
  }
  private updatePlan() {
    if (this.view === 'plan')
      this.drawPlan = mountPlan($('#plan'), this.motion, {
        guide: this.guide,
        blue: !this.failed,
        ink: this.inkColor,
      })
  }
  selectView(which: ViewMode) {
    if (this.failed && which !== 'plan') return
    this.view = which
    this.setSeparation(which === 'exploded' ? 1 : 0)
    if (which !== 'plan') this.studio?.aim(which === 'exploded' ? 'exploded' : 'studio', reduced.matches)
    this.updateMode()
  }
  private updateMode() {
    const isPlan = this.view === 'plan',
      ex = this.view === 'exploded'
    for (const b of $$<HTMLButtonElement>('[data-view]')) {
      b.setAttribute('aria-pressed', String(b.dataset.view === this.view))
      b.disabled = this.failed && b.dataset.view !== 'plan'
    }
    $('#plan').hidden = !isPlan
    $('#machine').hidden = isPlan
    $('#stage').classList.toggle('blue', isPlan && !this.failed)
    $('#hint').hidden = isPlan || ex
    $('#explore').hidden = !ex
    $('.camera').hidden = isPlan
    $('#spread-control').hidden = !ex
    $('#note').hidden = ex
    this.setSeparation(this.spreadGoal)
    this.updatePlan()
    this.dirty = true
  }
  private setSeparation(value: number, jump = false) {
    this.spreadGoal = value
    if (jump || reduced.matches) this.spread = value
    $<HTMLInputElement>('#separation').value = String(value * 100)
    $('#spread-readout').textContent = Math.round(value * 100) + '%'
    this.dirty = true
  }
  private seek(t: number, pause = true) {
    if (pause && this.playing) this.setRunning(false)
    this.phase = t
    this.hold = 0
    this.dirty = true
  }
  private setRunning(on: boolean) {
    this.playing = on
    if (on && this.phase >= 1) {
      this.phase = 0
      this.hold = 0
    }
    const btn = $('#play')
    btn.innerHTML = icon(on ? Pause : Play, 18, 2)
    setLabel(btn, on ? tr('Pause', '暂停') : tr('Play', '播放'))
    const mode = this.motion.program.mode === 'roller' ? tr('Roller', '滚轮') : tr('Point', '尖顶')
    $('#note b').textContent =
      (on ? tr('Running', '运转中') : tr('Paused', '已暂停')) +
      '  /  ' +
      mode +
      ' ' +
      tr('follower', '从动件')
    $('#note span').style.background = on ? 'var(--hot)' : '#858782'
    if (!on) this.sound.silence()
    this.dirty = true
  }

  private loop = (now: number) => {
    requestAnimationFrame(this.loop)
    const dt = this.lastTime ? Math.min(0.08, (now - this.lastTime) / 1000) : 0
    this.lastTime = now
    if (document.hidden || this.studio?.recording || (!this.dirty && !this.playing && !this.zooming)) return
    const running =
      this.playing && !$('#modal').hasAttribute('open') && (!!this.studio || this.view === 'plan')
    if (running) {
      if (this.phase < 1) this.phase = Math.min(1, this.phase + dt / this.seconds)
      else if ((this.hold += dt) > 0.85 / this.speed) {
        this.phase = 0
        this.hold = 0
      }
      this.dirty = true
    }
    if (!this.dirty && !this.zooming) return
    if (this.spread !== this.spreadGoal) {
      this.spread += (this.spreadGoal - this.spread) * (1 - Math.exp(-dt * 6.5))
      if (Math.abs(this.spread - this.spreadGoal) < 0.002) this.spread = this.spreadGoal
    }
    this.zooming = false
    if (this.view === 'plan') this.drawPlan?.(this.phase)
    else if (this.studio) this.zooming = this.studio.render(this.phase, this.spread)
    this.dirty = this.spread !== this.spreadGoal
    this.sound.advance(this.phase, this.motion, running)
    const state = pose(this.motion, this.phase)
    this.drawGraph?.(this.phase, state.x, state.y)
    if (this.studio) this.callouts?.(this.studio, this.spread, state.x, state.y, this.view === 'exploded')
    const a = axis(this.phase * 360)
    $('#angle').textContent = a
    const input = $<HTMLInputElement>('#phase')
    input.value = String(this.phase * 3600)
    input.setAttribute('aria-valuetext', a)
    $('.scale').style.setProperty('--progress', this.phase * 100 + '%')
  }
}

new Workbench()
