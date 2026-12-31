import * as T from 'three'
import { N, TAU, STEP, SPEC, drumY, type Axis, type Point, type Motion } from '../core/machine.ts'
import { polygon } from './parts.ts'
import { grip, screw, type Add } from './hardware.ts'
import type { Finish } from './materials.ts'

/** Concentric strips keep the outer land exactly at the solved radius.
 * Each bevel has split normals. The planar UV field is fixed to the shaft. */
function camMesh(radii: Float64Array) {
  const vertices: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  const layers = [
    [0, 11.7, 0],
    [1, -0.4, 0],
    [1, 0, 0.4],
    [1, 0, 3.62],
    [1, -0.38, 4],
    [1, -0.59, 4],
    [1, -0.71, 3.91],
    [1, -0.85, 4],
    [0, 11.7, 4],
  ]
  for (let l = 1; l < layers.length; l++) {
    const base = vertices.length / 3
    for (let i = 0; i < N; i++) {
      const a = STEP * i
      for (const [factor, dr, z] of [layers[l - 1], layers[l]]) {
        const r = radii[i] * factor + dr
        const x = Math.cos(a) * r,
          y = Math.sin(a) * r
        vertices.push(x, y, z)
        uv.push(x / 82 + 0.5, y / 82 + 0.5)
      }
      const j = base + 2 * i,
        k = base + 2 * ((i + 1) % N)
      idx.push(j, k, j + 1, k, k + 1, j + 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Windows relieved between the spokes. */
function sheave() {
  const s = new T.Shape()
  s.absarc(0, 0, 26.1, 0, TAU, false)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    const p = new T.Path()
    const xy = (r: number, angle: number): Point => [r * Math.cos(a + angle), r * Math.sin(a + angle)]
    p.moveTo(...xy(9, -0.21))
    p.lineTo(...xy(21.6, -0.407))
    p.quadraticCurveTo(...xy(23.9, -0.43), ...xy(23.9, -0.32))
    p.absarc(0, 0, 23.9, a - 0.32, a + 0.32, false)
    p.quadraticCurveTo(...xy(23.9, 0.43), ...xy(21.6, 0.407))
    p.lineTo(...xy(9, 0.21))
    p.quadraticCurveTo(...xy(7.7, 0.17), ...xy(7.7, 0.08))
    p.lineTo(...xy(7.7, -0.08))
    p.quadraticCurveTo(...xy(7.7, -0.17), ...xy(9, -0.21))
    p.closePath()
    s.holes.push(p)
  }
  return s
}

function pinion() {
  // 20° involute tooth flanks; base, tip and root follow the rack module.
  const angle = (20 * Math.PI) / 180
  const { module: mod, teeth: n, pinion: r } = SPEC
  const tip = r + mod,
    base = r * Math.cos(angle),
    root = r - mod * 1.25
  const half = Math.PI / (2 * n) + Math.tan(angle) - angle
  const pts: Point[] = []
  const point = (radius: number, a: number) => pts.push([radius * Math.cos(a), radius * Math.sin(a)])
  for (let i = 0; i < n; i++) {
    const t = (TAU * i) / n
    point(root, t - half)
    for (const sign of [-1, 1]) {
      for (let j = 0; j <= 5; j++) {
        const rad = base + (tip - base) * (sign < 0 ? j / 5 : 1 - j / 5)
        const q = Math.acos(base / rad)
        point(rad, t + sign * (half - Math.tan(q) + q))
      }
    }
    point(root, t + half)
  }
  return polygon(pts)
}

function rackOutline(): Point[] {
  const m = SPEC.module,
    n = 19,
    pitch = m * Math.PI
  const half = (m * Math.PI) / 4,
    skew = m * Math.tan((20 * Math.PI) / 180)
  const w = (n / 2) * pitch
  const p: Point[] = [
    [-w, 3],
    [-w, 1.25 * m],
  ]
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * pitch
    p.push(
      [x - half - skew * 1.25, 1.25 * m],
      [x - half + skew, -m],
      [x + half - skew, -m],
      [x + half + skew * 1.25, 1.25 * m],
    )
  }
  p.push([w, 1.25 * m], [w, 3])
  return p
}

export function transmission(add: Add, m: Finish, axis: Axis) {
  const x = SPEC.drumX[axis],
    y = drumY(axis),
    sign = axis ? 1 : -1
  const drum = add('Cable drum', x, y, 16, [10, sign * 6, 28])
  const face = sheave()
  const g = new T.ExtrudeGeometry(face, {
    depth: 3.62,
    curveSegments: 9,
    bevelSize: 0.39,
    bevelThickness: 0.39,
    bevelSegments: 3,
  })
  const pos = g.getAttribute('position'),
    uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 58 + 0.5, pos.getY(i) / 58 + 0.5)
  drum
    .addGeometry(g, m.gold, 0, 0, 1.69)
    .washer(0, 0, 0.4, 27.6, 24.6, 1.4, m.copper, 0.23)
    .washer(0, 0, 1.72, 26.66, 25, 3.2, m.gun)
    .washer(0, 0, 4.72, 27.7, 24.8, 1.12, m.brass, 0.15)
    .ring(0, 0, 5.83, 27.19, 0.19, m.edge)
    .ring(0, 0, 5.84, 25.33, 0.14, m.copper)
    .tickRing(27.07, 90, 0.12, 0.95, 5.86, m.gun, 5)
    .disk(0, 0, 5.7, 7.5, 1.15, m.gun)
    .washer(0, 0, 6.85, 7.1, 5.6, 0.64, m.steel)
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * TAU) / 6
    drum
      .disk(16.8 * Math.cos(a), 16.8 * Math.sin(a), 5.71, 1, 0.1, m.gun, 16)
      .disk(16.8 * Math.cos(a), 16.8 * Math.sin(a), 5.808, 0.71, 0.11, m.carbon, 16)
  }
  const driver = add('Pinion', x, y, 23.46, [11, sign * 6, 53])
  driver
    .plate(0, 0, 0, pinion(), 3.61, 0, m.steel)
    .disk(0, 0, 3.6, 4.4, 0.55, m.nickel)
    .disk(0, 0, 4.15, 3.77, 0.68, m.dark)
    .ring(0, 0, 4.72, 3.32, 0.25, m.brass)
    .disk(0, 0, 4.82, 2.28, 0.68, m.ruby, 28, 1.76)
    .disk(0, 0, 5.5, 1.72, 0.15, m.red)
  screw(driver, m, 0, 0, 5.68, 1.32, 0.7)

  const rack = add('Rack', x, SPEC.camY[axis], 24, [5, sign * 8, 44])
  const length = x - SPEC.camX - SPEC.pitch
  rack
    .plate(0, 0, 0, polygon(rackOutline()), 2.7, 0, m.steel)
    .box((-length - 12) / 2, 0.7, 0, length - 10, 3.9, 2.58, m.nickel, 0.38)
    .box((-length - 15) / 2, 0.7, 2.58, length - 19, 1.28, 0.12, m.gun)
    .box(0, 2, 2.69, 32.8, 0.41, 0.11, m.brass)
    .disk(-length, 0, 0, 2.55, 2.6, m.steel, 24)
  screw(rack, m, -length, 0, 2.62, 1.35, 0.3)
  const guide = add('Linear guide', 95.75, SPEC.camY[axis] + 0.72, 13.15, [1, sign * 4, 21])
  guide.box(0, 0, 0, 9, 10.5, 10.7, m.dark, 0.65)
  for (const sy of [-3.84, 3.84]) guide.box(0, sy, 10.6, 9, 3, 3.2, m.nickel, 0.22)
  const bridge = add('Keeper', 95.75, SPEC.camY[axis] + 0.72, 26.97, [0, sign * 6, 66])
  bridge.box(0, 0, 0, 7.6, 10.5, 1.32, m.gun, 0.49).box(0, 0, 1.33, 1.1, 3.66, 0.17, m.brass)
  for (const sy of [-3.42, 3.42]) screw(bridge, m, 0, sy, 1.3, 1.16, 0.4 * sy)
  return { drum, driver, rack }
}

export function makeCam(add: Add, m: Finish, axis: Axis) {
  const sign = axis ? 1 : -1
  const plate = add('Cam plate', SPEC.camX, SPEC.camY[axis], 19, [-9, sign * 8, 36])
  const hub = add('Collet', SPEC.camX, SPEC.camY[axis], 23, [-12, sign * 10, 64])
  hub
    .disk(0, 0, 0, 12, 0.85, m.gun)
    .washer(0, 0, 0.85, 12.08, 8.25, 1.44, m.brass, 0.2)
    .ring(0, 0, 2.28, 11.67, 0.16, m.edge)
    .disk(0, 0, 1.1, 8.4, 2, m.steel, 56, 7.9)
    .washer(0, 0, 3.04, 7.88, 6.2, 0.87, m.gun)
    .disk(0, 0, 3.83, 6.5, 0.58, m.shadow)
    .tickRing(11.72, 48, 0.16, 1.85, 2.29, m.dark, 4)
  for (let j = 0; j < 3; j++) {
    const a = (TAU * j) / 3
    screw(hub, m, 10 * Math.cos(a), 10 * Math.sin(a), 2.3, 1.08, a)
  }
  hub.box(13.5, 0, 0.04, 3, 1, 0.16, m.red, 0.05)
  const cap = add('Axis cap', SPEC.camX, SPEC.camY[axis], 27.42, [-12, sign * 10, 64])
  cap.face(0, 0, 0, 10.6, 10.6, axis ? m.y : m.x)
  const handle = add('Winding crown', SPEC.camX, SPEC.camY[axis], 29.9, [-16, sign * 10, 81])
  if (!axis) {
    handle
      .disk(-9.75, 0, -4.65, 1.78, 5.2, m.gun)
      .box(-12.6, 0, 0.34, 11.4, 4.48, 1.72, m.steel, 0.69)
      .disk(-18.3, 0, 0.15, 3.75, 2.3, m.steel)
      .disk(-18.3, 0, 2.42, 2.64, 1.55, m.dark)
    grip(handle, -18.3, 0, 3.92, 4.35, 6, 34, m.red)
    handle.disk(-18.3, 0, 9.92, 4.35, 0.62, m.red, 36, 3.72)
    screw(handle, m, -18.3, 0, 10.55, 1.68, 1)
  }
  const contact = add('Follower', SPEC.camX + SPEC.pitch, SPEC.camY[axis], 19.5, [2, sign * 8, 44])
  function load(motion: Motion) {
    for (const group of [plate, contact]) {
      group.traverse((c) => {
        if (c instanceof T.Mesh) c.geometry.dispose()
      })
      group.clear()
    }
    const alloy = axis ? m.bronze : m.gold
    plate.addGeometry(camMesh(motion.program.rims[axis]), alloy)
    const center = new T.Shape()
    center.absarc(0, 0, 11.74, 0, TAU, false)
    for (const [cx, r] of [[0, SPEC.bore], [SPEC.datum, SPEC.drivePin], ...(axis ? [[-8, 0.8]] : [])]) {
      const hole = new T.Path()
      hole.absarc(cx, 0, r, 0, TAU, true)
      center.holes.push(hole)
    }
    const hubMetal = new T.ExtrudeGeometry(center, { depth: 3.997, curveSegments: 28, bevelEnabled: false })
    const uv = hubMetal.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 82 + 0.5, uv.getY(i) / 82 + 0.5)
    plate.addGeometry(hubMetal, alloy, 0, 0, 0.001)
    plate.flush()
    if (motion.program.mode === 'roller') {
      contact.disk(0, 0, 0, SPEC.roller, 3, m.steel).disk(0, 0, 3, 0.94, 1.6, m.gun)
    } else {
      contact
        .plate(
          0,
          0,
          0,
          polygon([
            [0, 0],
            [2.2, -0.88],
            [2.2, 0.88],
          ]),
          3,
          0,
          m.steel,
        )
        .disk(1.76, 0, 3, 0.7, 1.6, m.gun)
    }
    contact.flush()
  }
  return { plate, hub, cap, handle, contact, load }
}
