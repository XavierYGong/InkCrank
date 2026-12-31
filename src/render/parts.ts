import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { TAU, type Point } from '../core/machine.ts'

export type Material = T.Material
export type Offset = [number, number, number]
export const metal = (color: T.ColorRepresentation, roughness = 0.28, metalness = 0.86) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
export const paint = (color: T.ColorRepresentation, roughness = 0.52) => metal(color, roughness, 0.08)

/** Group rigid components by material on the CPU before uploading them.
 * Dimensions are in mm. Placement is in top-view drawing coordinates. */
export class Part extends T.Group {
  private batches = new Map<Material, T.BufferGeometry[]>()
  x: number
  y: number
  z: number
  turn = 0
  spread: Offset

  constructor(label: string, x: number, y: number, z: number, spread: Offset) {
    super()
    this.name = label
    this.x = x
    this.y = y
    this.z = z
    this.spread = spread
  }

  applySpread(fraction: number) {
    this.position.set(
      this.x + fraction * this.spread[0],
      -this.y - fraction * this.spread[1],
      this.z + fraction * this.spread[2],
    )
    this.rotation.z = -this.turn
  }

  addGeometry(geometry: T.BufferGeometry, m: Material, x = 0, y = 0, z = 0, angle = 0) {
    if (angle) geometry.rotateZ(-angle)
    if (x || y || z) geometry.translate(x, -y, z)
    if (!this.batches.has(m)) this.batches.set(m, [])
    this.batches.get(m)!.push(geometry)
    return this
  }

  flush() {
    for (const [mat, geometries] of this.batches) {
      let geo = geometries[0]
      if (geometries.length > 1) {
        const parts = geometries.map((g) => (g.index ? g.toNonIndexed() : g))
        geo = mergeGeometries(parts)
        for (const g of parts) g.dispose()
        for (const g of geometries) if (g.index) g.dispose()
      }
      const mesh = new T.Mesh(geo, mat)
      mesh.name = this.name + '/' + mat.name
      mesh.receiveShadow = !mat.transparent
      mesh.castShadow = !mat.transparent && !(mat instanceof T.MeshBasicMaterial)
      this.add(mesh)
    }
    this.batches.clear()
    this.applySpread(0)
    return this
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, mat: Material, r = 0, angle = 0) {
    const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
    return this.addGeometry(g, mat, x, y, z + d / 2, angle)
  }

  /** Rounded plan slab, z is the lower finished face. */
  slab(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    corner: number,
    bevel: number,
    mat: Material,
  ) {
    const a = w / 2 - bevel,
      b = h / 2 - bevel
    const r = Math.min(a, b, Math.max(0.01, corner - bevel))
    const s = new T.Shape()
    s.moveTo(a, b - r)
    s.absarc(a - r, b - r, r, 0, Math.PI / 2)
    s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI)
    s.absarc(-a + r, -b + r, r, Math.PI, 1.5 * Math.PI)
    s.absarc(a - r, -b + r, r, 1.5 * Math.PI, TAU)
    s.closePath()
    return this.plate(x, y, z, s, d, bevel, mat)
  }

  plate(x: number, y: number, z: number, shape: T.Shape, d: number, bevel: number, mat: Material, angle = 0) {
    const g = new T.ExtrudeGeometry(shape, {
      depth: d - 2 * bevel,
      steps: 1,
      curveSegments: 8,
      bevelEnabled: bevel > 0,
      bevelSegments: 2,
      bevelSize: bevel,
      bevelThickness: bevel,
    })
    return this.addGeometry(g, mat, x, y, z + bevel, angle)
  }

  disk(
    x: number,
    y: number,
    z: number,
    radius: number,
    h: number,
    mat: Material,
    segments = radius > 20 ? 112 : radius > 5 ? 60 : 28,
    top = radius,
  ) {
    const g = new T.CylinderGeometry(top, radius, h, segments)
    g.rotateX(Math.PI / 2)
    return this.addGeometry(g, mat, x, y, z + h / 2)
  }

  ring(x: number, y: number, z: number, radius: number, tube: number, mat: Material, n?: number) {
    return this.addGeometry(new T.TorusGeometry(radius, tube, 6, n ?? (radius > 12 ? 116 : 36)), mat, x, y, z)
  }

  washer(
    x: number,
    y: number,
    z: number,
    outer: number,
    inner: number,
    h: number,
    mat: Material,
    bevel = 0.15,
  ) {
    const r = Math.max(0, Math.min(bevel, h / 2 - 0.001, (outer - inner) / 2 - 0.001))
    const path = [
      [inner, r],
      [inner + r, 0],
      [outer - r, 0],
      [outer, r],
      [outer, h - r],
      [outer - r, h],
      [inner + r, h],
      [inner, h - r],
      [inner, r],
    ].map((p) => new T.Vector2(p[0], p[1]))
    const g = new T.LatheGeometry(path, outer > 18 ? 112 : outer > 4 ? 52 : 24)
    g.rotateX(Math.PI / 2)
    return this.addGeometry(g, mat, x, y, z)
  }

  rod(
    x: number,
    y: number,
    z: number,
    toX: number,
    toY: number,
    toZ: number,
    radius: number,
    mat: Material,
    n = 14,
  ) {
    const delta = new T.Vector3(toX - x, y - toY, toZ - z)
    const g = new T.CylinderGeometry(radius, radius, delta.length(), n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()))
    return this.addGeometry(g, mat, (x + toX) / 2, (y + toY) / 2, (z + toZ) / 2)
  }

  face(x: number, y: number, z: number, w: number, h: number, mat: Material, angle = 0) {
    return this.addGeometry(new T.PlaneGeometry(w, h), mat, x, y, z, angle)
  }

  tickRing(radius: number, n: number, width: number, length: number, z: number, mat: Material, step = 5) {
    for (let i = 0; i < n; i++) {
      const t = (i * TAU) / n,
        l = length * (i % step ? 0.5 : 1)
      this.box((radius - l / 2) * Math.cos(t), (radius - l / 2) * Math.sin(t), z, l, width, 0.075, mat, 0, t)
    }
    return this
  }
}

export function polygon(points: Point[]) {
  const s = new T.Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, -y) : s.moveTo(x, -y)))
  s.closePath()
  return s
}

export function disposeParts(root: T.Object3D) {
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line) o.geometry.dispose()
  })
  root.clear()
}

export function stampedTexture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function decal(texture: T.Texture) {
  return new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
}
