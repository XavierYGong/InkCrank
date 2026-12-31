import earcut from 'earcut'
import { TAU, type Point } from '../core/machine.ts'

export type Vec3 = [number, number, number]
export interface Solid {
  /** One counterclockwise outside contour and clockwise holes. */
  loops: Point[][]
  height: number
  /** A regular inner ring lets us triangulate a polar cam as sectors.
   * Its vertices belong to the caps only, never to the side walls. */
  capRing?: Point[]
}
export interface Mesh {
  positions: Vec3[]
  faces: Vec3[]
}

export function circle(x: number, y: number, r: number, sectors = 72, hole = true): Point[] {
  return Array.from({ length: sectors }, (_, i) => {
    const angle = ((hole ? -1 : 1) * TAU * i) / sectors
    return [x + r * Math.cos(angle), y + r * Math.sin(angle)]
  })
}

/** Extrude a 2D part with a shared index topology. Coerce to the eventual
 * STL precision before triangulating. Earcut may reorder cap triangles. */
export function extrude({ loops, height, capRing }: Solid): Mesh {
  const flat: number[] = [],
    holes: number[] = []
  const positions: Vec3[] = [],
    faces: Vec3[] = []
  const n = loops.reduce((total, l) => total + l.length, capRing?.length ?? 0)
  let index = 0
  for (let h = 0; h < loops.length; h++) {
    if (h) holes.push(index)
    const path = loops[h]
    for (let j = 0; j < path.length; j++) {
      const x = Math.fround(path[j][0]),
        y = Math.fround(path[j][1])
      const a = index + j,
        b = index + ((j + 1) % path.length)
      positions[a] = [x, y, 0]
      positions[a + n] = [x, y, height]
      flat.push(x, y)
      faces.push([a, b, b + n], [a, b + n, a + n])
    }
    index += path.length
  }
  let ids: number[]
  if (capRing) {
    // General polygon triangulators can omit collinear samples on a rounded
    // output rim. Preserve *every* station for the inverse STL reader and
    // leave only the invariant hub and its bores to the polygon triangulator.
    const ringBase = index
    const outside = loops[0].length
    const perSector = outside / capRing.length
    if (!Number.isInteger(perSector)) throw Error('badRim')
    const hub: number[] = [],
      mapping: number[] = []
    ids = []
    for (const [s, p] of capRing.entries()) {
      const x = Math.fround(p[0]),
        y = Math.fround(p[1])
      const root = ringBase + s
      positions[root] = [x, y, 0]
      positions[root + n] = [x, y, height]
      hub.push(x, y)
      mapping.push(root)
      for (let j = 0; j < perSector; j++) {
        const i = perSector * s + j
        ids.push(i, (i + 1) % outside, root)
      }
      ids.push((perSector * (s + 1)) % outside, ringBase + ((s + 1) % capRing.length), root)
    }
    for (let i = outside; i < ringBase; i++) {
      hub.push(flat[2 * i], flat[2 * i + 1])
      mapping.push(i)
    }
    const starts = holes.map((i) => i - outside + capRing.length)
    ids.push(...earcut(hub, starts, 2).map((i) => mapping[i]))
  } else ids = earcut(flat, holes, 2)
  for (let i = 0; i < ids.length; i += 3) {
    const a = ids[i],
      b = ids[i + 1],
      c = ids[i + 2]
    const [x, y] = positions[a]
    const [u, v] = positions[b],
      [s, t] = positions[c]
    if ((u - x) * (t - y) - (v - y) * (s - x) <= 0) throw Error('foldedCap')
    faces.push([a + n, b + n, c + n], [a, c, b])
  }
  return { positions, faces }
}

function normal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const u = b.map((v, i) => v - a[i]),
    v = c.map((s, i) => s - a[i])
  const x = u[1] * v[2] - u[2] * v[1]
  const y = u[2] * v[0] - u[0] * v[2]
  const z = u[0] * v[1] - u[1] * v[0]
  const mag = Math.hypot(x, y, z)
  if (!(mag > 0)) throw new Error('degenerateFace')
  return [x / mag, y / mag, z / mag]
}

/** Check that every oriented edge is paired with exactly one reverse edge. */
export function verifyMesh({ positions, faces }: Mesh) {
  const edges = new Set<number>()
  const n = positions.length
  for (const face of faces) {
    for (let i = 0; i < 3; i++) {
      const a = face[i],
        b = face[(i + 1) % 3]
      if (edges.has(a * n + b) || a === b) throw new Error('nonManifold')
      edges.add(a * n + b)
    }
  }
  for (const edge of edges) {
    if (!edges.has((edge % n) * n + Math.floor(edge / n))) throw new Error('openMesh')
  }
}

export function binarySTL(solid: Solid, label: string) {
  const mesh = extrude(solid)
  verifyMesh(mesh)
  const result = new Uint8Array(84 + mesh.faces.length * 50)
  result.set(new TextEncoder().encode('InkCrank / ' + label + ' / units mm').slice(0, 80))
  const view = new DataView(result.buffer)
  view.setUint32(80, mesh.faces.length, true)
  let offset = 84
  for (const [i, j, k] of mesh.faces) {
    const a = mesh.positions[i],
      b = mesh.positions[j],
      c = mesh.positions[k]
    for (const vec of [normal(a, b, c), a, b, c]) {
      for (const coord of vec) {
        view.setFloat32(offset, coord, true)
        offset += 4
      }
    }
    offset += 2
  }
  return result
}
