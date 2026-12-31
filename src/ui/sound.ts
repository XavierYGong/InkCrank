import { pose, type Motion } from '../core/machine.ts'

/** Quiet, non-musical foley. No audio context until the visitor enables it. */
export class MechanismAudio {
  private device?: AudioContext
  private master?: GainNode
  private rub?: GainNode
  private texture?: AudioBuffer
  private ripple = -1
  private last = -1
  enabled = false

  async toggle() {
    if (!this.device) {
      const ctx = new AudioContext()
      const master = ctx.createGain()
      master.gain.value = 0.38
      master.connect(ctx.destination)
      this.master = master
      const grains = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const samples = grains.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const noise = ctx.createBufferSource()
      noise.buffer = grains
      noise.loop = true
      const friction = ctx.createBiquadFilter()
      friction.type = 'bandpass'
      friction.frequency.value = 3700
      friction.Q.value = 0.84
      const gain = ctx.createGain()
      gain.gain.value = 0
      noise.connect(friction).connect(gain).connect(master)
      noise.start()
      this.rub = gain
      this.texture = grains
      this.device = ctx
    }
    const ctx = this.device
    if (!this.enabled) await ctx.resume()
    this.enabled = !this.enabled
    this.master!.gain.setTargetAtTime(this.enabled ? 0.38 : 0, ctx.currentTime, 0.025)
    return this.enabled
  }

  advance(t: number, motion: Motion, running: boolean) {
    const ctx = this.device
    if (!ctx || !this.enabled) return
    const now = ctx.currentTime
    const point = pose(motion, t)
    let v = 0
    if (this.last >= 0 && running && point.down) {
      const prev = pose(motion, this.last)
      v = Math.min(1, Math.hypot(point.x - prev.x, point.y - prev.y) * 0.37)
    }
    this.rub!.gain.setTargetAtTime(v * 0.075, now, 0.034)
    this.last = t
    if (!running || Math.floor(t * 48) === this.ripple) return
    this.ripple = Math.floor(t * 48)
    const tick = ctx.createBufferSource()
    tick.buffer = this.texture!
    const click = ctx.createBiquadFilter()
    click.type = 'bandpass'
    click.frequency.value = (this.ripple % 4 ? 1620 : 1070) + Math.random() * 110
    click.Q.value = 3.3
    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(0.33, now)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.045)
    tick.connect(click).connect(envelope).connect(this.master!)
    tick.start(now, Math.random(), 0.05)
  }
  silence() {
    if (this.device) this.rub?.gain.setTargetAtTime(0, this.device.currentTime, 0.028)
  }
}
