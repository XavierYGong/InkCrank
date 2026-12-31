import * as T from 'three'
import { N, SPEC, upperCable, type Motion } from '../core/machine.ts'
import { decal, stampedTexture } from './parts.ts'
import { type Add, grip, screw } from './hardware.ts'
import type { Finish } from './materials.ts'

function paperMap() {
  return stampedTexture(1536, 1456, (c) => {
    const paper = c.createImageData(1536, 1456)
    let s = 76
    for (let i = 0; i < paper.data.length; i += 4) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0
      const noise = (s / 4294967296 - 0.5) * 15
      paper.data[i] = 249 + noise
      paper.data[i + 1] = 246 + noise
      paper.data[i + 2] = 235 + noise
      paper.data[i + 3] = 255
    }
    c.putImageData(paper, 0, 0)
    c.translate(768, 728)
    c.scale(10.24, 10.24)
    c.fillStyle = '#a69d8b'
    for (let i = -13; i <= 13; i++)
      for (let j = -12; j <= 12; j++) {
        const d = i % 2 === 0 && j % 2 === 0 ? 0.37 : 0.22
        c.fillRect(i * 5 - d / 2, j * 5 - d / 2, d, d)
      }
    c.strokeStyle = '#928b79'
    c.lineWidth = 0.23
    for (const x of [-67, 67])
      for (const y of [-64, 64]) {
        c.beginPath()
        c.moveTo(x - 1.65, y)
        c.lineTo(x + 1.65, y)
        c.moveTo(x, y - 1.65)
        c.lineTo(x, y + 1.65)
        c.stroke()
      }
    for (let i = -30; i <= 30; i++) {
      const v = i * 2,
        tick = i % 5 ? 1.16 : 2.35
      c.fillRect(v - 0.065, -69, 0.13, tick)
      c.fillRect(-72, v - 0.065, tick, 0.13)
    }
    c.font = '2px monospace'
    c.fillStyle = '#8e8875'
    c.textAlign = 'center'
    c.fillText('I N K C R A N K    /    P L O T    N ° 0 1', 0, 65.8)
  })
}

function inkGeometry(motion: Motion, width: number) {
  const {
    coords: [x, y],
    program: { down },
  } = motion
  // A triangle ribbon with bevel joins, one independently drawable section
  // per station. Pen-up intervals have no faces and never bridge the paper.
  const vertices: number[] = []
  const ends = new Uint32Array(N + 1)
  let lastDX = 0,
    lastDY = 0
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N
    if (down[i]) {
      const dx = x[j] - x[i],
        dy = y[j] - y[i]
      const len = Math.hypot(dx, dy)
      if (len > 1e-7) {
        const a = ((-dy / len) * width) / 2,
          b = ((dx / len) * width) / 2
        const l = [x[i] + a, -y[i] - b, 0],
          r = [x[i] - a, -y[i] + b, 0]
        const q = [x[j] + a, -y[j] - b, 0],
          t = [x[j] - a, -y[j] + b, 0]
        vertices.push(...l, ...r, ...t, ...l, ...t, ...q)
        if (i && down[i - 1]) {
          vertices.push(
            ...l,
            x[i],
            -y[i],
            0,
            x[i] + lastDX,
            -y[i] - lastDY,
            0,
            ...r,
            x[i],
            -y[i],
            0,
            x[i] - lastDX,
            -y[i] + lastDY,
            0,
          )
        }
        lastDX = a
        lastDY = b
      }
    }
    ends[i + 1] = vertices.length / 3
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  return { g, ends }
}

export function paper(add: Add, m: Finish) {
  const page = add('Paper', SPEC.cx, SPEC.cy, 14.13, [12, 0, 21])
  const texture = paperMap()
  const face = new T.MeshStandardMaterial({ map: texture, roughness: 1, metalness: 0 })
  page
    .slab(0, 0, 0, 150.82, 143, 0.96, 1.74, 0.19, m.paper)
    .box(0, 0, 0.96, 150, 142.2, 0.56, m.cream, 0.27)
    .face(0, 0, 1.54, 150, 142.2, face)
  const ink = new T.MeshBasicMaterial({ color: 0x172532, side: T.DoubleSide, toneMapped: false })
  const ghost = new T.MeshBasicMaterial({
    color: 0x999486,
    transparent: true,
    opacity: 0.47,
    side: T.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  })
  const line = new T.Mesh(new T.BufferGeometry(), ink)
  const preview = new T.Mesh(new T.BufferGeometry(), ghost)
  preview.position.z = 1.574
  line.position.z = 1.603
  line.name = 'Ink'
  preview.name = 'Guide'
  page.add(line, preview)
  let range: Uint32Array
  const load = (motion: Motion) => {
    const span =
      Math.max(...motion.coords[0], ...motion.coords[1]) - Math.min(...motion.coords[0], ...motion.coords[1])
    const width = Math.min(1.24, Math.max(0.41, span * 0.01045))
    const actual = inkGeometry(motion, width)
    range = actual.ends
    line.geometry.dispose()
    line.geometry = actual.g
    preview.geometry.dispose()
    preview.geometry = inkGeometry(motion, width * 0.68).g
  }
  const setPhase = (t: number) => line.geometry.setDrawRange(0, range[Math.round(t * N)])
  const color = (hex: string) => ink.color.set(hex)
  const showGuide = (visible: boolean) => {
    preview.visible = visible
  }
  const dispose = () => {
    texture.dispose()
    face.dispose()
    ink.dispose()
    ghost.dispose()
  }
  return { page, load, setPhase, color, showGuide, dispose }
}

export function bridge(add: Add, m: Finish) {
  const u = add('X slide', SPEC.cx, 0, 21.05, [13, 0, 42])
  const v = add('Y slide', 0, SPEC.cy, 21.05, [14, 0, 58])
  for (const y of [upperCable, 168]) {
    u.box(0, y, -0.7, 12.1, 7, 4.58, m.gun, 0.84)
      .box(0, y, 3.78, 9.38, 6.86, 1.12, m.steel, 0.43)
      .box(0, y, 4.9, 3.72, 6.17, 0.31, m.brass, 0.11)
      .box(0, y, 5.21, 0.49, 5.88, 0.07, m.red)
    for (const x of [-3.58, 3.58]) screw(u, m, x, y, 4.92, 0.81, 1)
  }
  for (const x of [158, 324]) {
    v.box(x, 0, -0.7, 6.46, 11.74, 5.84, m.gun, 0.79)
      .box(x, 0, 5.1, 6.32, 9.46, 1.12, m.steel, 0.36)
      .box(x, 0, 6.22, 5.67, 3.71, 0.31, m.brass, 0.12)
      .box(x, 0, 6.53, 5.47, 0.49, 0.07, m.red)
    for (const y of [-3.51, 3.51]) screw(v, m, x, y, 6.25, 0.8, 1.5)
  }
  // Clear slides give a view of the ink at their crossing.
  u.box(0, 91.28, 1.94, 4.5, 153.4, 1.17, m.glass)
  v.box(241, 0, 3.76, 165.8, 4.5, 1.17, m.glass)
  for (const s of [-2.1, 2.1]) {
    u.box(s, 91.28, 2.64, 0.25, 147, 0.38, m.guide)
    v.box(241, s, 4.36, 160, 0.25, 0.38, m.guide)
  }
  const shoe = add('Crosshead', SPEC.cx, SPEC.cy, 21.7, [16, 0, 68])
  shoe
    .box(0, 0, 0.67, 9.5, 9.5, 5.13, m.dark, 1.32)
    .disk(0, 0, 5.66, 5.25, 0.89, m.brass)
    .washer(0, 0, 6.53, 4.77, 2.5, 1.28, m.gun)
    .ring(0, 0, 7.7, 4.3, 0.2, m.steel)
  const pen = add('Nib', SPEC.cx, SPEC.cy, 15.74, [18, 0, 90])
  pen
    .disk(0, 0, 0, 0.52, 1.24, m.carbon, 16, 0.6)
    .disk(0, 0, 1.2, 0.61, 3.2, m.edge, 24, 2.22)
    .disk(0, 0, 4.4, 2.23, 10.39, m.steel)
    .washer(0, 0, 14.55, 3.21, 1.08, 1.2, m.brass)
  grip(pen, 0, 0, 15.7, 3.58, 6.6, 32, m.red)
  pen
    .disk(0, 0, 22.3, 3.58, 0.9, m.red, 36, 3.06)
    .disk(0, 0, 23.2, 2.37, 0.42, m.gun)
    .disk(0, 0, 23.62, 1.56, 0.32, m.red)
  return { u, v, shoe, pen }
}

/** Tiny floor occlusion decals at the feet of the instrument. */
export function footShadow() {
  const t = stampedTexture(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 18, 64, 64, 64)
    grad.addColorStop(0, 'rgba(38,29,15,0.44)')
    grad.addColorStop(1, 'rgba(38,29,15,0)')
    c.fillStyle = grad
    c.fillRect(0, 0, 128, 128)
  })
  return decal(t)
}
