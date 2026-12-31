import { deflateSync, inflateSync } from 'fflate'
import { N, type Program } from './machine.ts'
import { decode } from './solver.ts'

/** IC1 transport: 1 flag, two little-endian differential tables (µm),
 * bit-packed pen gates and a 32-bit Adler checksum. Fixed-size output bounds
 * decompression even when the fragment was crafted by someone else. */
const SIZE = 1 + 4 * N + N / 8 + 4
function checksum(bytes: Uint8Array) {
  let a = 1,
    b = 0
  for (let i = 0; i < bytes.length - 4; i++) {
    a = (a + bytes[i]) % 65521
    b = (b + a) % 65521
  }
  return b * 65536 + a
}

export function pack(p: Program) {
  const raw = new Uint8Array(SIZE)
  const view = new DataView(raw.buffer)
  raw[0] = p.mode === 'roller' ? 1 : 0
  let k = 1
  for (const rim of p.rims) {
    let prev = 0,
      slope = 0
    for (const radius of rim) {
      const v = Math.round(radius * 1000)
      view.setInt16(k, v - prev - slope, true)
      slope = v - prev
      prev = v
      k += 2
    }
  }
  for (let i = 0; i < N; i++) raw[k + (i >> 3)] |= p.down[i] << (i & 7)
  view.setUint32(SIZE - 4, checksum(raw), true)
  const compressed = deflateSync(raw, { level: 9 })
  return (
    'ic1.' +
    btoa(String.fromCharCode(...compressed))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
  )
}

export function unpack(value: string) {
  try {
    if (value.length > 12000 || !/^ic1\.[a-zA-Z0-9_-]+$/.test(value)) throw Error()
    const bytes = Uint8Array.from(atob(value.slice(4).replaceAll('-', '+').replaceAll('_', '/')), (s) =>
      s.charCodeAt(0),
    )
    const raw = inflateSync(bytes, { out: new Uint8Array(SIZE + 1) })
    const view = new DataView(raw.buffer, raw.byteOffset, raw.length)
    if (raw.length !== SIZE || raw[0] > 1 || view.getUint32(SIZE - 4, true) !== checksum(raw)) throw Error()
    const p: Program = {
      mode: raw[0] ? 'roller' : 'point',
      rims: [new Float64Array(N), new Float64Array(N)],
      down: new Uint8Array(N),
    }
    let k = 1
    for (const rim of p.rims) {
      let prev = 0,
        slope = 0
      for (let i = 0; i < N; i++) {
        slope = (slope + view.getInt16(k, true)) & 65535
        prev = (prev + slope) & 65535
        rim[i] = prev / 1000
        k += 2
      }
    }
    for (let i = 0; i < N; i++) p.down[i] = (raw[k + (i >> 3)] >> (i & 7)) & 1
    return decode(p)
  } catch {
    throw new Error('invalidProgram')
  }
}
