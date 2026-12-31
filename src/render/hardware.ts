import { TAU, SPEC, drumY, upperCable, leftCable, type Axis } from '../core/machine.ts'
import { Part, type Offset, type Material } from './parts.ts'
import type { Finish } from './materials.ts'

export type Add = (name: string, x: number, y: number, z: number, spread?: Offset) => Part

export function screw(p: Part, m: Finish, x: number, y: number, z: number, r: number, turn = 0.3) {
  p.disk(x, y, z, r * 1.12, 0.16, m.shadow, 20)
  p.disk(x, y, z + 0.13, r, 0.42, m.nickel, 20, r * 0.88)
  p.disk(x, y, z + 0.55, r * 0.86, 0.05, m.steel, 20)
  p.box(x, y, z + 0.61, r * 1.42, 0.24 * r, 0.04, m.carbon, 0, turn)
}

export function grip(
  p: Part,
  x: number,
  y: number,
  z: number,
  r: number,
  height: number,
  n: number,
  mat: Material,
) {
  p.disk(x, y, z, r, height, mat, n)
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n
    p.box(x + r * Math.cos(a), y + r * Math.sin(a), z + 0.12, 0.14, (r * 2) / n, height - 0.24, mat, 0, a)
  }
}

function recess(add: Add, m: Finish, axis: Axis) {
  const { camX, camY, drumX } = SPEC
  const side = axis ? 1 : -1
  const well = add('Degree circle', camX, camY[axis], 11.05, [-3, side * 3, 7])
  well
    .disk(0, 0, 0, 43, 1.52, m.gun)
    .disk(0, 0, 1.5, 42.5, 0.3, m.shadow)
    .ring(0, 0, 1.83, 42.22, 0.56, m.steel)
    .ring(0, 0, 2.01, 40.94, 0.19, m.brass)
    .disk(0, 0, 1.8, 40.75, 0.12, m.carbon)
    .ring(0, 0, 1.95, 29, 0.1, m.gun)
    .ring(0, 0, 1.95, 16, 0.1, m.gun)
    .face(0, 0, 2.03, 82, 82, m.dial)

  const pocket = add('Drum bearing', drumX[axis], drumY(axis), 11.2, [3, side * 2, 8])
  pocket
    .disk(0, 0, 0, 30.5, 1.7, m.gun)
    .ring(0, 0, 1.69, 30, 0.45, m.nickel)
    .disk(0, 0, 1.74, 29.5, 0.29, m.shadow)
    .ring(0, 0, 2.05, 18, 0.13, m.gun)
    .disk(0, 0, 2, 9, 0.6, m.dark)
    .disk(0, 0, 2.6, 5.2, 1.9, m.brass)
    .disk(0, 0, 4.5, 2.5, 12, m.gun)

  const bearing = add('Spindle', camX, camY[axis], 13.1, [-3, side * 3, 12])
  bearing.disk(0, 0, 0, 8.65, 1.8, m.gun).disk(0, 0, 1.7, 6.4, 4.2, m.nickel).disk(0, 0, 5.6, 3, 6.7, m.steel)
  // The thin open timing belt is visible between the two plates.
  const pulley = add('Timing pulley', camX, camY[axis], 15, [-5, side * 3, 19])
  pulley
    .disk(0, 0, 0, 14, 0.48, m.steel)
    .disk(0, 0, 0.48, 13.1, 2.8, m.brass)
    .disk(0, 0, 3.26, 14, 0.56, m.nickel)
    .washer(0, 0, 3.72, 11.6, 3, 0.27, m.brass, 0.06)
    .disk(10, 0, 3.86, 1, 4, m.steel)
    .tickRing(12.9, 48, 0.55, 1.1, 3.82, m.shadow, 1)
  return pulley
}

function cableGuides(add: Add, m: Finish) {
  const bed = add('Linear bearings', 0, 0, 13, [9, 0, 12])
  // Polished lower and right supports; upper and left supports carry the cables.
  for (const y of [upperCable, 168]) {
    bed.rod(163, y, 5, 317, y, 5, 1.28, m.steel)
    for (const x of [167, 314]) {
      bed.box(x, y, 0, 8.8, 7.4, 7.6, m.nickel, 0.6)
      bed.box(x, y, 7.6, 6.5, 7, 0.6, m.gun, 0.2)
      screw(bed, m, x, y, 8.2, 1.75, x * 0.3)
    }
  }
  for (const x of [158, 324]) {
    bed.rod(x, 24, 5, x, 156, 5, 1.28, m.steel)
    for (const y of [27, 155]) {
      bed.box(x, y, 0, 7.3, 7.6, 7.6, m.nickel, 0.6)
      bed.box(x, y, 7.6, 6.1, 6.7, 0.65, m.gun, 0.2)
      screw(bed, m, x, y, 8.25, 1.48, y)
    }
  }
  const cables = add('Take-up cables', 0, 0, 19.9, [6, 0, 30])
  cables
    .rod(SPEC.drumX[0], upperCable, 0, 322, upperCable, 0, 0.35, m.copper)
    .rod(leftCable, drumY(1), 0, leftCable, 164, 0, 0.35, m.copper)
    .rod(158, 164, 0, 158, 19.3, 0, 0.35, m.copper)
  for (const [x, y, r] of [
    [153, 164, 5],
    [324, upperCable, 5.2],
    [155.5, 19.3, 2.5],
  ]) {
    bed.disk(x, y, 0, r + 1.4, 5, m.dark)
    cables
      .disk(x, y, -1.74, r + 0.65, 0.68, m.nickel)
      .disk(x, y, -1.06, r, 2.12, m.gun)
      .disk(x, y, 1, r + 0.68, 0.9, m.brass)
      .disk(x, y, 1.88, r - 0.8, 0.26, m.dark)
    screw(cables, m, x, y, 2.13, 1.9, y)
  }

  const stop = add('Pen dock', 0, 0, 12, [6, 0, 9])
  stop
    .slab(240, 90, 0, 155, 149, 1.35, 4, 0.3, m.dark)
    .slab(240, 90, 1.3, 152.4, 146.6, 0.8, 3, 0.16, m.nickel)
}

export function chassis(add: Add, m: Finish) {
  const { width: w, height: h } = SPEC
  const sole = add('Footing', w / 2, h / 2, 0, [0, 0, -24])
  for (const x of [-147, 147])
    for (const y of [-69, 69]) {
      sole.disk(x, y, 0, 9, 3, m.rubber).disk(x, y, 2.5, 10, 0.85, m.dark)
    }
  sole
    .slab(0, 0, 3, w - 4, h - 4, 2.2, 11, 0.65, m.carbon)
    .slab(0, 0, 5.2, w - 1.2, h - 1.2, 1, 11, 0.18, m.nickel)
    .slab(0, 0, 6.2, w - 0.7, h - 0.7, 1.05, 11, 0.25, m.dark)

  const plate = add('Chassis', w / 2, h / 2, 7.2, [0, 0, -5])
  plate
    .slab(0, 0, 0, w, h, 4.1, 11, 1, m.anodized)
    .slab(0, 0, 4.09, w - 3, h - 3, 0.58, 9.5, 0.22, m.gun)
    .slab(0, 0, 4.65, w - 4.4, h - 4.4, 0.37, 8.8, 0.14, m.dark)
  // Inlaid face with separate inspection plates.
  const fascia = add('Faceplate', w / 2, h / 2, 12.2, [1, 0, 1])
  fascia.slab(0, 0, 0, w - 5.5, h - 5.5, 0.55, 8.25, 0.18, m.graphite)
  const bolts = add('Retaining screws', 0, 0, 12.7, [-6, 0, 62])
  for (const x of [8.1, 327.9])
    for (const y of [8.1, 171.9]) {
      if (x > 300 && y < 20) continue
      screw(bolts, m, x, y, 0, 2.32, x - y)
    }
  for (const [x, y] of [
    [8, 90],
    [84, 7.2],
    [84, 172.8],
    [147, 85.5],
  ])
    screw(bolts, m, x, y, 0, 1.55, x)
  const belts = add('Synchronous belt', SPEC.camX, 0, 15.35, [-5, 0, 19])
  for (const x of [-13.1, 13.1]) {
    belts.box(x, 90, 0, 1.08, 86, 3.1, m.rubber)
    belts.box(x, 90, 3.06, 0.23, 86, 0.16, m.spine)
  }
  const tag = add('Maker plate', 113, 84.4, 12.76, [0, 0, 31])
  tag
    .slab(0, 0, 0, 53, 17.4, 1.1, 2, 0.32, m.brass)
    .slab(0, 0, 1.07, 51.65, 16.1, 0.42, 1.6, 0.14, m.dark)
    .face(0, 0, 1.56, 40, 15, m.plaque)
  for (const x of [-22.6, 22.6]) screw(tag, m, x, 0, 1.5, 1.15, x)
  const pulleys = [recess(add, m, 0), recess(add, m, 1)]
  cableGuides(add, m)
  return pulleys
}
