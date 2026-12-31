import { TAU, type Point, type Strokes } from './machine.ts'

/** Tiny absolute-path pen for the original example drawings and lettering.
 * Kept in the geometry layer so their cams can be built without a browser.
 */
export function penPath(d: string): Strokes {
  const tokens = d.match(/[MLCQZ]|-?(?:\d+\.?\d*|\.\d+)/g) ?? []
  const result: Strokes = []
  let line: Point[] = [],
    p: Point = [0, 0]
  let i = 0
  const next = (): Point => [+tokens[i++], +tokens[i++]]
  while (i < tokens.length) {
    const op = tokens[i++]
    if (op === 'M') {
      line = []
      result.push(line)
      line.push((p = next()))
    } else if (op === 'L' || op === 'Z') {
      line.push((p = op === 'Z' ? line[0] : next()))
    } else if (op === 'C' || op === 'Q') {
      const a = next(),
        b = next(),
        end = op === 'C' ? next() : b
      const start = p
      for (let k = 1; k <= 32; k++) {
        const t = k / 32,
          s = 1 - t
        const coord = (j: 0 | 1) =>
          op === 'C'
            ? start[j] * s ** 3 + 3 * a[j] * t * s ** 2 + 3 * b[j] * s * t ** 2 + end[j] * t ** 3
            : start[j] * s ** 2 + 2 * a[j] * t * s + end[j] * t ** 2
        line.push((p = [coord(0), coord(1)]))
      }
    } else throw new Error('invalidPath')
  }
  return result
}

const curve = (fn: (a: number) => Point, turns = 1): Strokes => [
  Array.from({ length: 2601 }, (_, i) => fn((TAU * turns * i) / 2600)),
]

export const art = {
  rosette: () =>
    curve((t) => [
      0.63 * Math.sin(4 * t) + 0.37 * Math.sin(13 * t),
      -0.63 * Math.cos(4 * t) - 0.37 * Math.cos(13 * t),
    ]),
  hello: () =>
    penPath(`M3 102 C46 86 78 1 55 5 C34 7 23 88 21 113 C46 55 68 59 55 91
    C38 133 80 102 94 83 C107 59 76 62 75 91 C73 128 123 104 147 37 C165 -15 123 -5 114 80
    C105 157 170 66 184 27 C199 -15 164 1 153 70 C144 136 187 107 203 83
    C220 54 235 78 220 101 C203 126 184 109 199 81 C210 60 227 108 256 76
    C281 44 272 110 153 128 C57 142 27 153 16 169 C4 187 69 138 270 143`),
  cat: () =>
    penPath(`M190 119 C184 92 208 89 219 106 C242 149 184 195 124 173
    C100 164 99 143 121 142 C149 141 172 177 131 179 L61 179 Q50 179 54 162 Q64 126 89 104
    C58 103 23 80 28 70 L43 51 L40 7 Q40 0 47 6 L75 27 Q92 22 109 28 L138 5
    Q143 0 142 10 L139 59 C154 91 180 134 151 163`),
  orbit: () =>
    curve((t) => {
      const r = 1.95 + Math.cos(3 * t)
      return [r * Math.sin(2 * t), -r * Math.cos(2 * t)]
    }),
  moth: () =>
    penPath(`M95 137 C106 110 68 60 76 45 C86 30 94 73 98 87
    C76 48 26 4 7 14 C-6 22 12 83 33 88 C65 96 72 65 45 68
    C9 73 15 154 49 147 C85 140 94 83 68 103 C53 113 75 133 93 102
    Q100 84 107 102 C125 133 147 113 132 103 C106 83 115 140 151 147
    C185 154 191 73 155 68 C128 65 135 96 167 88 C188 83 206 22 193 14
    C174 4 124 48 102 87 C106 73 114 30 124 45 C132 60 94 110 105 137
    C103 158 97 158 95 137`),
  heart: () =>
    penPath(`M4 73 C46 86 64 41 89 25 C117 7 133 31 112 43
    C88 56 78 -2 47 14 C3 36 89 99 110 130
    C130 103 204 59 180 25 C158 -7 114 40 129 54 C143 67 147 31 132 42
    C93 81 103 129 122 131 C147 133 154 89 206 87`),
}
export type Preset = keyof typeof art
export const names = Object.keys(art) as Preset[]
