/** A small, single-track ISO BMFF writer for this instrument's constant
 * rate, closed-GOP AVC captures. No B frames, audio, fragments or edits.
 * avcC comes from WebCodecs. Write moov before mdat for progressive playback.
 * https://www.w3.org/TR/webcodecs-avc-codec-registration/
 * https://developer.apple.com/documentation/quicktime-file-format/sample_table_atom
 */
export interface Frame {
  timestamp: number
  data: Uint8Array
  sync: boolean
}

type Bytes = Uint8Array<ArrayBuffer>
const u8 = (...v: number[]) => new Uint8Array(v)
const u16 = (n: number) => u8(n >>> 8, n)
const u32 = (n: number) => u8(n >>> 24, n >>> 16, n >>> 8, n)
const zeros = (n: number) => new Uint8Array(n)
const tag = (s: string) => new TextEncoder().encode(s)

function join(parts: Uint8Array[]) {
  const total = parts.reduce((n, p) => n + p.length, 0)
  const result = new Uint8Array(total)
  let offset = 0
  for (const bytes of parts) {
    result.set(bytes, offset)
    offset += bytes.length
  }
  return result
}
function box(name: string, ...parts: Uint8Array[]) {
  const size = 8 + parts.reduce((n, p) => n + p.length, 0)
  return join([u32(size), tag(name), ...parts])
}

export function movie(width: number, height: number, fps: number, avcC: Uint8Array, frames: Frame[]) {
  if (
    !frames.length ||
    !frames[0].sync ||
    avcC[0] !== 1 ||
    frames.some((f, i) => i > 0 && f.timestamp <= frames[i - 1].timestamp)
  )
    throw Error('videoUnsupported')
  const timescale = 90000,
    delta = timescale / fps,
    count = frames.length
  if (!Number.isInteger(delta)) throw Error('badTimebase')
  const duration = u32(count * delta)
  const ftyp = box('ftyp', tag('isom'), u32(512), tag('isomiso2avc1mp41'))
  const matrix = join([u32(65536), zeros(12), u32(65536), zeros(12), u32(1 << 30)])
  const mvhd = box(
    'mvhd',
    zeros(12),
    u32(timescale),
    duration,
    u32(65536),
    u16(256),
    zeros(10),
    matrix,
    zeros(24),
    u32(2),
  )
  const tkhd = box(
    'tkhd',
    u32(7),
    zeros(8),
    u32(1),
    zeros(4),
    duration,
    zeros(16),
    matrix,
    u32(width << 16),
    u32(height << 16),
  )
  const mdhd = box('mdhd', zeros(12), u32(timescale), duration, u16(0x55c4), u16(0))
  const hdlr = box('hdlr', zeros(8), tag('vide'), zeros(12), tag('VideoHandler'), u8(0))
  const vmhd = box('vmhd', u32(1), zeros(8))
  const dinf = box('dinf', box('dref', u32(0), u32(1), box('url ', u32(1))))
  const avc1 = box(
    'avc1',
    zeros(6),
    u16(1),
    zeros(16),
    u16(width),
    u16(height),
    u32(72 << 16),
    u32(72 << 16),
    zeros(4),
    u16(1),
    u8(8),
    tag('InkCrank'),
    zeros(23),
    u16(24),
    u16(0xffff),
    box('avcC', avcC),
  )
  const stsd = box('stsd', u32(0), u32(1), avc1)
  const stts = box('stts', u32(0), u32(1), u32(count), u32(delta))
  const keys: Bytes[] = []
  frames.forEach((frame, i) => {
    if (frame.sync) keys.push(u32(i + 1))
  })
  const stss = box('stss', u32(0), u32(keys.length), ...keys)
  const stsc = box('stsc', u32(0), u32(1), u32(1), u32(count), u32(1))
  const stsz = box('stsz', u32(0), u32(0), u32(count), ...frames.map((f) => u32(f.data.length)))
  function header(offset: number) {
    const stco = box('stco', u32(0), u32(1), u32(offset))
    const stbl = box('stbl', stsd, stts, stss, stsc, stsz, stco)
    const mdia = box('mdia', mdhd, hdlr, box('minf', vmhd, dinf, stbl))
    return box('moov', mvhd, box('trak', tkhd, mdia))
  }
  const moov = header(ftyp.length + header(0).length + 8)
  const size = 8 + frames.reduce((n, f) => n + f.data.byteLength, 0)
  return new Blob([ftyp, moov, u32(size), tag('mdat'), ...frames.map((f) => f.data as Bytes)], {
    type: 'video/mp4',
  })
}
