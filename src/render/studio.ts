import * as T from 'three'
import { optics } from './optics.ts'
import { SPEC, TAU, clamp, pose, type Motion } from '../core/machine.ts'
import { makeStudio, finishSet, freeFinish, groundShadow } from './materials.ts'
import { Part, disposeParts, type Offset } from './parts.ts'
import { chassis } from './hardware.ts'
import { makeCam, transmission } from './movement.ts'
import { bridge, paper } from './plotter.ts'

const RAD = Math.PI / 180
const DEFAULT = { turn: -8, tilt: 33, zoom: 1 }
const EXPLODE = { turn: -21, tilt: 50, zoom: 1 }

export interface Lens {
  turn: number
  tilt: number
  zoom: number
}
export interface StudioSettings {
  onChange: () => void
  onSeek: (phase: number, initial: boolean) => void
  onSpread: (fraction: number) => void
  inExplodedView: () => boolean
  onFail: () => void
}

export function createStudio(canvas: HTMLCanvasElement, motion: Motion, hooks: StudioSettings) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  })
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.94
  renderer.setClearColor(0, 0)
  const scene = new T.Scene()
  const post = optics(renderer)
  const environment = makeStudio(renderer)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.39
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const key = new T.DirectionalLight(0xfff4e6, 2.21)
  key.position.set(-214, 213, 409)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.105
  key.shadow.bias = -0.000075
  key.shadow.radius = 5.5
  Object.assign(key.shadow.camera, { left: -236, right: 236, top: 202, bottom: -202, near: 100, far: 890 })
  key.shadow.camera.updateProjectionMatrix()
  const fill = new T.DirectionalLight(0xe7f2ff, 0.25)
  fill.position.set(90, -190, 110)
  scene.add(key, fill)
  const base = new T.Group()
  base.position.set(-SPEC.width / 2, SPEC.height / 2, 0)
  scene.add(base)
  const shadow = groundShadow()
  scene.add(shadow)
  const parts: Part[] = []
  const add = (name: string, x: number, y: number, z: number, spread: Offset = [0, 0, 0]) => {
    const p = new Part(name, x, y, z, spread)
    parts.push(p)
    base.add(p)
    return p
  }
  const finish = finishSet()
  const pulleys = chassis(add, finish)
  const gears = [transmission(add, finish, 0), transmission(add, finish, 1)]
  const cams = [makeCam(add, finish, 0), makeCam(add, finish, 1)]
  const sheet = paper(add, finish)
  const tool = bridge(add, finish)
  for (const p of parts) p.flush()
  let program = motion,
    currentPhase = 0
  const load = (m: Motion) => {
    program = m
    for (const cam of cams) cam.load(m)
    sheet.load(m)
    hooks.onChange()
  }
  load(motion)

  const camera = new T.PerspectiveCamera(24, 1, 2, 4000)
  camera.rotation.order = 'ZXY'
  const lens: Lens = { ...DEFAULT }
  let target: Lens | null = null,
    spread = 0,
    ratio = 1,
    width = 1,
    height = 1
  let focusX = 0,
    focusY = 0
  let fitted = false,
    recording = false
  const resize = (dpr?: number) => {
    if (recording) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    width = rect.width
    height = rect.height
    ratio = dpr ?? Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (width * height)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    fitted = false
    hooks.onChange()
  }
  resize()
  const observer = new ResizeObserver(() => resize())
  observer.observe(canvas)

  function fit() {
    const aspect = width / height
    camera.aspect = aspect
    const tilt = lens.tilt * RAD,
      turn = lens.turn * RAD
    camera.rotation.set(tilt, 0, turn, 'ZXY')
    const focus = new T.Vector3(0, 0, 18 + 32 * spread)
    // Fit the corners in camera space and recenter the projected silhouette.
    const inv = camera.quaternion.clone().invert()
    const tan = Math.tan((camera.fov * RAD) / 2)
    const points: T.Vector3[] = []
    let distance = 0,
      depth = 0
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const z of [0, 1]) {
          const p = new T.Vector3(
            x * (168 + 10 * spread),
            y * (90 + 6 * spread),
            z ? 34 + 80 * spread : -24 * spread,
          )
            .sub(focus)
            .applyQuaternion(inv)
          points.push(p)
          depth = Math.max(depth, p.z)
          distance = Math.max(distance, p.z + Math.abs(p.x) / (tan * aspect), p.z + Math.abs(p.y) / tan)
        }
    const d = Math.max(depth + 65, distance * 1.018)
    camera.position.set(0, 0, d).applyQuaternion(camera.quaternion).add(focus)
    // Keep the depth range close to the instrument. A tall viewport moves
    // the camera far back; a fixed 2 mm near plane then loses the thin ink layer.
    camera.near = Math.max(2, d - 360)
    camera.far = d + 360
    camera.updateProjectionMatrix()
    // Optical zoom keeps the centre fixed as the lens crosses 1×.
    const range = (values: number[]) => (lens.zoom * (Math.max(...values) + Math.min(...values))) / 2
    camera.projectionMatrix.elements[0] *= lens.zoom
    camera.projectionMatrix.elements[5] *= lens.zoom
    camera.projectionMatrix.elements[8] += range(points.map((p) => p.x / ((d - p.z) * tan * aspect)))
    camera.projectionMatrix.elements[9] += range(points.map((p) => p.y / ((d - p.z) * tan)))
    camera.projectionMatrix.elements[8] -= focusX
    camera.projectionMatrix.elements[9] += focusY
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
    fitted = true
  }

  function render(phase: number, exploded: number, immediate = false) {
    currentPhase = phase
    if (spread !== exploded) {
      spread = exploded
      fitted = false
    }
    if (target) {
      let done = true
      for (const p of ['turn', 'tilt', 'zoom'] as const) {
        const diff = target[p] - lens[p]
        if (immediate || Math.abs(diff) < 0.004) lens[p] = target[p]
        else {
          lens[p] += diff * 0.14
          done = false
        }
      }
      if (done) target = null
      fitted = false
    }
    if (!fitted) fit()
    const p = pose(program, phase)
    for (let i = 0; i < 2; i++) {
      const cam = cams[i],
        gear = gears[i]
      cam.plate.turn = cam.hub.turn = cam.handle.turn = pulleys[i].turn = phase * TAU
      cam.contact.x = SPEC.camX + SPEC.pitch + p.slide[i]
      gear.drum.turn = gear.driver.turn = p.rotation[i]
      gear.rack.x = SPEC.drumX[i] + p.slide[i]
    }
    tool.pen.x = tool.shoe.x = tool.u.x = SPEC.cx + p.x
    tool.pen.y = tool.shoe.y = tool.v.y = SPEC.cy + p.y
    tool.pen.z = 15.74 + (p.down ? 0 : 2.2)
    sheet.setPhase(phase)
    for (const piece of parts) piece.applySpread(spread)
    shadow.position.z = -0.25 - 24 * spread
    post.render(scene, camera)
    return target !== null
  }
  function aim(view: 'studio' | 'top' | 'exploded' | Lens, jump = false) {
    focusX = focusY = 0
    target =
      typeof view === 'object'
        ? view
        : view === 'top'
          ? { turn: 0, tilt: 0, zoom: 1 }
          : view === 'exploded'
            ? EXPLODE
            : DEFAULT
    if (jump) {
      Object.assign(lens, target)
      target = null
    }
    fitted = false
    hooks.onChange()
  }
  const adjustZoom = (delta: number) => {
    lens.zoom = clamp(lens.zoom * Math.exp(delta), 0.7, 3.2)
    if (lens.zoom <= 1) {
      focusX = 0
      focusY = 0
    }
    target = null
    fitted = false
    hooks.onChange()
  }
  const active = new Map<number, [number, number]>()
  let oldRadius = 0,
    winding = false,
    panning = false,
    grab = 0
  const cursorRay = new T.Raycaster()
  function crank(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    cursorRay.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      ),
      camera,
    )
    const point = cursorRay.ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), -30), new T.Vector3())
    if (!point) return { distance: Infinity, angle: 0 }
    const x = point.x + SPEC.width / 2 - SPEC.camX
    const y = SPEC.height / 2 - point.y - SPEC.camY[0]
    return { distance: Math.hypot(x, y), angle: Math.atan2(y, x) / TAU }
  }
  const controller = new AbortController()
  const options = { signal: controller.signal }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 && e.button !== 1) return
      canvas.setPointerCapture(e.pointerId)
      active.set(e.pointerId, [e.clientX, e.clientY])
      const c = crank(e)
      winding = active.size === 1 && spread < 0.01 && c.distance < 29
      panning = e.shiftKey || e.button === 1
      oldRadius = 0
      canvas.classList.add('dragging')
      if (winding) {
        grab = currentPhase - c.angle
        hooks.onSeek(currentPhase, true)
      }
      target = null
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const prev = active.get(e.pointerId)
      if (!prev) return
      active.set(e.pointerId, [e.clientX, e.clientY])
      const dx = e.clientX - prev[0],
        dy = e.clientY - prev[1]
      if (active.size > 1) {
        const [a, b] = [...active.values()]
        const r = Math.hypot(a[0] - b[0], a[1] - b[1])
        if (oldRadius && r) adjustZoom(Math.log(r / oldRadius))
        oldRadius = r
      } else if (winding) {
        const c = crank(e)
        if (c.distance > 2) hooks.onSeek((c.angle + grab + 2) % 1, false)
      } else if (panning) {
        focusX = clamp(focusX + (2 * dx) / width, -1.6, 1.6)
        focusY = clamp(focusY + (2 * dy) / height, -1.6, 1.6)
      } else {
        lens.turn = ((lens.turn + dx * 0.35 + 540) % 360) - 180
        lens.tilt = clamp(lens.tilt + dy * 0.24, 0, 82)
      }
      fitted = false
      hooks.onChange()
    },
    options,
  )
  function end(e: PointerEvent) {
    active.delete(e.pointerId)
    if (!active.size) canvas.classList.remove('dragging')
  }
  canvas.addEventListener('pointerup', end, options)
  canvas.addEventListener('pointercancel', end, options)
  canvas.addEventListener('lostpointercapture', end, options)
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!e.deltaY) return
      e.preventDefault()
      const step = clamp(e.deltaY * (e.deltaMode === 1 ? 17 : 1), -120, 120)
      if (hooks.inExplodedView() && !e.ctrlKey) hooks.onSpread(clamp(spread - step * 0.002, 0, 1))
      else adjustZoom(-step * (e.ctrlKey ? 0.01 : 0.0018))
    },
    { ...options, passive: false },
  )
  canvas.addEventListener('dblclick', () => aim(spread > 0.1 ? 'exploded' : 'studio'), options)
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      hooks.onFail()
    },
    options,
  )
  function dispose() {
    observer.disconnect()
    controller.abort()
    disposeParts(base)
    sheet.dispose()
    freeFinish(finish)
    shadow.geometry.dispose()
    shadow.material.map!.dispose()
    shadow.material.dispose()
    environment.dispose()
    key.shadow.dispose()
    post.dispose()
    renderer.dispose()
  }

  const project = (point: Offset) => {
    const v = new T.Vector3(point[0] - SPEC.width / 2, SPEC.height / 2 - point[1], point[2]).project(camera)
    return [((v.x + 1) * width) / 2, ((1 - v.y) * height) / 2]
  }
  /** Borrow the existing WebGL context at a fixed output resolution.
   * The transport, camera and display scale are restored even on cancel. */
  function capture(w: number, h: number) {
    if (recording) throw Error('exportError')
    const before = { phase: currentPhase, spread, focusX, focusY, lens: { ...lens }, target }
    const output = document.createElement('canvas')
    output.width = w
    output.height = h
    const ctx = output.getContext('2d', { alpha: false })!
    const paper = ctx.createRadialGradient(w * 0.5, h * 0.31, 0, w * 0.5, h * 0.5, w * 0.66)
    paper.addColorStop(0, '#fbfaf7')
    paper.addColorStop(1, '#e5e4df')
    recording = true
    width = w
    height = h
    focusX = focusY = 0
    target = null
    renderer.setPixelRatio(1)
    renderer.setSize(w, h, false)
    return {
      frame(t: number, separation: number, view: Lens) {
        Object.assign(lens, view)
        fitted = false
        render(t, separation, true)
        ctx.fillStyle = paper
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(canvas, 0, 0)
        return output
      },
      finish() {
        recording = false
        Object.assign(lens, before.lens)
        focusX = before.focusX
        focusY = before.focusY
        target = null
        resize()
        fitted = false
        render(before.phase, before.spread, true)
        target = before.target
      },
    }
  }
  return {
    load,
    render,
    dispose,
    aim,
    project,
    adjustZoom,
    capture,
    get recording() {
      return recording
    },
    ink: sheet.color,
    showGuide: sheet.showGuide,
    lens,
    /** Render an oversized still without changing the page layout. */
    still(fraction: number, exploded: number, exportWidth = 3000) {
      const dpr = ratio
      try {
        resize(Math.min(exportWidth / width, 3000 / height, Math.sqrt(5e6 / (width * height))))
        render(fraction, exploded, true)
        const image = document.createElement('canvas')
        image.width = canvas.width
        image.height = canvas.height
        const c = image.getContext('2d')!
        c.fillStyle = '#f0efe9'
        c.fillRect(0, 0, image.width, image.height)
        c.drawImage(canvas, 0, 0)
        return image
      } finally {
        resize(dpr)
        render(fraction, exploded)
      }
    },
  }
}
export type Studio = ReturnType<typeof createStudio>
