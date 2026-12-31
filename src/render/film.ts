import { clamp, lerp } from '../core/machine.ts'
import { movie, type Frame } from '../io/movie.ts'
import type { Studio } from './studio.ts'

const fps = 30,
  frames = fps * 12
const move = (x: number, a: number, b: number) => {
  const v = clamp((x - a) / (b - a), 0, 1)
  return v ** 3 * (10 + v * (-15 + v * 6))
}

/** All motion is tied to the output frame index, never the display clock. */
export function shot(t: number) {
  const draw = clamp(t / 8.5, 0, 1)
  const arc = move(t, 0, 8.75),
    up = move(t, 7.8, 9.85),
    down = move(t, 9.95, 11.8)
  const spread = move(t, 8.12, 9.65) - move(t, 10.06, 11.49)
  const yaw = lerp(-9, 9, arc) - 31 * up + 13 * down
  const tilt = lerp(33, 18, arc) + 34 * up - 19 * down
  return { phase: draw, spread, lens: { turn: yaw, tilt, zoom: 0.94 + spread * 0.08 } }
}

export function encoderAvailable() {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined'
}
async function config() {
  if (encoderAvailable())
    for (const width of [1920, 1280]) {
      const settings: VideoEncoderConfig = {
        codec: width === 1920 ? 'avc1.420028' : 'avc1.42001F',
        width,
        height: (width * 9) / 16,
        bitrate: width === 1920 ? 12_000_000 : 7_000_000,
        framerate: fps,
        avc: { format: 'avc' },
        latencyMode: 'realtime',
      }
      if ((await VideoEncoder.isConfigSupported(settings)).supported) return settings
    }
  throw Error('videoUnsupported')
}

export async function makeFilm(studio: Studio, signal: AbortSignal, onProgress: (f: number) => void) {
  const settings = await config()
  signal.throwIfAborted()
  const packets: Frame[] = []
  let description: Uint8Array | undefined, failed: DOMException | undefined
  const encoder = new VideoEncoder({
    output: (packet, meta) => {
      const data = new Uint8Array(packet.byteLength)
      packet.copyTo(data)
      const c = meta?.decoderConfig?.description
      if (c && !description)
        description = ArrayBuffer.isView(c)
          ? new Uint8Array(c.buffer, c.byteOffset, c.byteLength).slice()
          : new Uint8Array(c).slice()
      packets.push({ timestamp: packet.timestamp, data, sync: packet.type === 'key' })
    },
    error: (e) => {
      failed = e
    },
  })
  const capture = studio.capture(settings.width, settings.height)
  try {
    encoder.configure(settings)
    const time = (i: number) => Math.round((i * 1e6) / fps)
    const next = () => new Promise<number>((resolve) => requestAnimationFrame(resolve))
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted()
      if (failed) throw failed
      const { phase, spread, lens } = shot(i / fps)
      const canvas = capture.frame(phase, spread, lens)
      const frame = new VideoFrame(canvas, { timestamp: time(i), duration: time(i + 1) - time(i) })
      try {
        encoder.encode(frame, { keyFrame: i % (2 * fps) === 0 })
      } finally {
        frame.close()
      }
      if (i % 4 === 0) {
        onProgress(i / frames)
        await next()
      }
      while (encoder.encodeQueueSize > 5 && !failed) {
        signal.throwIfAborted()
        await next()
      }
    }
    await encoder.flush()
    if (!description || packets.length !== frames) throw Error('videoUnsupported')
    signal.throwIfAborted()
    onProgress(1)
    return movie(settings.width, settings.height, fps, description, packets)
  } finally {
    if (encoder.state !== 'closed') encoder.close()
    capture.finish()
  }
}
