import { nearestStep, noteFrequency, Pattern, TrackId, TRACKS, velocityOf } from './pattern'

const LOOKAHEAD_S = 0.12
const TICK_MS = 25
/** Exponential ramps cannot reach zero, so decays end at this level. */
export const ENV_FLOOR = 0.001
const BASS_DECAY_S = 1.4
const BASS_FADE_TC = 0.01
const BASS_FADE_TAIL_S = 0.1

export type MachineState = { pattern: Pattern; muted: TrackId[]; grit: boolean }

/** A decay as `voice` schedules it: exponential ramp from `peak` at `start` down to ENV_FLOOR at `start + decay`. */
export type Envelope = { peak: number; start: number; decay: number }

/** The level an envelope has reached at time t, following the same curve as exponentialRampToValueAtTime. */
export function envelopeLevel(env: Envelope, t: number): number {
  const x = (t - env.start) / env.decay
  if (x <= 0) return env.peak
  if (x >= 1) return ENV_FLOOR
  return env.peak * Math.pow(ENV_FLOOR / env.peak, x)
}

/** The AudioParam methods used to cut an envelope. Typed loosely so tests can pass a fake. */
export interface GainParamLike {
  setValueAtTime(value: number, time: number): unknown
  setTargetAtTime(target: number, time: number, timeConstant: number): unknown
  exponentialRampToValueAtTime(value: number, time: number): unknown
  cancelScheduledValues(time: number): unknown
  /** Missing in Firefox, so callers must not assume it exists. */
  cancelAndHoldAtTime?(time: number): unknown
}

/**
 * Cut an envelope at time t and fade it out from there.
 *
 * t is usually in the future (lookahead), so the audible curve must match the original decay
 * all the way up to t. Cancelling at t removes the ramp's end event (it lies after t), which
 * would leave the gain at the peak from the start of the note until t. So the ramp is rebuilt
 * shortened to end at t: the peak event at the note start is kept, and a new exponential ramp
 * from it ends at the level reached at t. A note that has not started by t is zeroed.
 */
export function cutEnvelope(param: GainParamLike, env: Envelope, t: number) {
  if (t <= env.start) {
    param.cancelScheduledValues(t)
    param.setValueAtTime(0, t)
    return
  }
  if (param.cancelAndHoldAtTime) {
    // Holds the ramp in progress at t and drops what follows it.
    param.cancelAndHoldAtTime(t)
  } else if (t > env.start + env.decay) {
    // The ramp already reaches its floor before t, so it ends before the cut. Cancelling at t keeps it.
    param.cancelScheduledValues(t)
  } else {
    param.cancelScheduledValues(t)
    param.exponentialRampToValueAtTime(envelopeLevel(env, t), t)
  }
  param.setTargetAtTime(0, t, BASS_FADE_TC)
}

/**
 * A small drum machine built from WebAudio oscillators and noise, so it needs no sample files.
 * Hits are scheduled slightly ahead on the audio clock, which keeps the timing tight even
 * when the page is busy.
 */
export class DrumMachine {
  private ctx: AudioContext | null = null
  private out!: AudioNode
  private noise!: AudioBuffer
  private shaper!: WaveShaperNode
  private bass: { gain: GainNode; osc: OscillatorNode; env: Envelope } | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private nextTime = 0
  private counter = 0
  private queue: { step: number; time: number }[] = []
  private history: { step: number; time: number }[] = []
  private getState: (() => MachineState) | null = null

  private ensure(): AudioContext {
    if (this.ctx) return this.ctx
    const ctx = new AudioContext()
    const master = ctx.createGain()
    master.gain.value = 0.8
    const comp = ctx.createDynamicsCompressor()
    master.connect(comp).connect(ctx.destination)
    this.out = master

    const len = ctx.sampleRate
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1

    this.shaper = ctx.createWaveShaper()
    const curve = new Float32Array(1024)
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / 511.5 - 1) * 6) / 1.5)
    this.shaper.curve = curve
    this.shaper.connect(this.out)
    this.ctx = ctx
    return ctx
  }

  get running() {
    return this.timer !== null
  }

  start(getState: () => MachineState) {
    const ctx = this.ensure()
    void ctx.resume()
    this.getState = getState
    this.counter = 0
    this.queue = []
    this.history = []
    this.nextTime = ctx.currentTime + 0.06
    this.timer = setInterval(this.tick, TICK_MS)
    this.tick()
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.queue = []
    this.silenceBass(this.ctx?.currentTime ?? 0)
  }

  dispose() {
    this.stop()
    void this.ctx?.close()
    this.ctx = null
  }

  /** The step that is audible right now, or null when stopped. */
  currentStep(): number | null {
    if (!this.ctx || !this.timer) return null
    let step: number | null = null
    while (this.queue.length && this.queue[0].time <= this.ctx.currentTime) {
      step = this.queue.shift()!.step
    }
    return step
  }

  /** The loop step nearest to this moment, for recording pad hits. Null when stopped. */
  stepNow(): number | null {
    if (!this.ctx || !this.timer) return null
    return nearestStep(this.history, this.ctx.currentTime)
  }

  /** Play one sound right away, for feedback when you click a cell. */
  audition(track: TrackId, o: { velocity?: number; bassNote?: number; grit?: boolean } = {}) {
    const ctx = this.ensure()
    void ctx.resume()
    this.voice(
      track,
      ctx.currentTime + 0.005,
      (o.velocity ?? 100) / 127,
      o.bassNote ?? 29,
      !!o.grit,
    )
  }

  /**
   * Play a pattern a fixed number of times, then stop. Returns how long it lasts in ms.
   * `stepBeats` is how many beats one step lasts (0.25 = 16th notes, 0.5 = 8th notes).
   */
  playPattern(p: Pattern, opts: { loops?: number; stepBeats?: number } = {}): number {
    const ctx = this.ensure()
    void ctx.resume()
    const stepSec = (60 / p.bpm) * (opts.stepBeats ?? 0.25)
    const total = p.steps * (opts.loops ?? 1)
    const t0 = ctx.currentTime + 0.06
    for (let i = 0; i < total; i++) {
      const idx = i % p.steps
      this.scheduleStep(p, idx, t0 + i * stepSec + this.swingDelay(p, idx, stepSec), [], false)
    }
    return (total * stepSec + 0.06) * 1000 + 600
  }

  private swingDelay(p: Pattern, idx: number, stepSec: number) {
    return idx % 2 === 1 ? (p.swing / 50 - 1) * stepSec : 0
  }

  private scheduleStep(p: Pattern, idx: number, t: number, muted: TrackId[], grit: boolean) {
    for (const track of TRACKS) {
      if (muted.includes(track.id)) continue
      const v = velocityOf(p.rows[track.id][idx] ?? '.')
      if (v) this.voice(track.id, t, v / 127, p.bassNote, grit)
    }
  }

  private tick = () => {
    const ctx = this.ctx
    const state = this.getState?.()
    if (!ctx || !state) return
    const p = state.pattern
    while (this.nextTime < ctx.currentTime + LOOKAHEAD_S) {
      const stepSec = 60 / p.bpm / 4
      const idx = this.counter % p.steps
      const t = this.nextTime + this.swingDelay(p, idx, stepSec)
      this.scheduleStep(p, idx, t, state.muted, state.grit)
      this.queue.push({ step: idx, time: t })
      this.history.push({ step: idx, time: t })
      if (this.history.length > 48) this.history.shift()
      this.nextTime += stepSec
      this.counter++
    }
  }

  private noiseSource(t: number, dur: number): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource()
    src.buffer = this.noise
    src.start(t, Math.random() * 0.5, dur)
    return src
  }

  /** Cut the sounding 808, if any, at time t. Its oscillator is stopped too. */
  private silenceBass(t: number) {
    if (!this.bass) return
    const { gain, osc, env } = this.bass
    cutEnvelope(gain.gain, env, t)
    osc.stop(t <= env.start ? t : t + BASS_FADE_TAIL_S)
    this.bass = null
  }

  private voice(track: TrackId, t: number, v: number, bassNote: number, grit: boolean) {
    const ctx = this.ctx!
    const out = this.out
    const gain = (peak: number, decay: number) => {
      const g = ctx.createGain()
      g.gain.setValueAtTime(peak, t)
      g.gain.exponentialRampToValueAtTime(ENV_FLOOR, t + decay)
      return g
    }
    const filter = (type: BiquadFilterType, freq: number, q = 1) => {
      const f = ctx.createBiquadFilter()
      f.type = type
      f.frequency.value = freq
      f.Q.value = q
      return f
    }

    switch (track) {
      case 'kick': {
        const o = ctx.createOscillator()
        o.frequency.setValueAtTime(165, t)
        o.frequency.exponentialRampToValueAtTime(46, t + 0.1)
        o.connect(gain(v * 1.1, 0.45)).connect(out)
        o.start(t)
        o.stop(t + 0.5)
        break
      }
      case 'snare': {
        const n = this.noiseSource(t, 0.25)
        n.connect(filter('highpass', 1500))
          .connect(gain(v * 0.7, 0.18))
          .connect(out)
        const o = ctx.createOscillator()
        o.type = 'triangle'
        o.frequency.setValueAtTime(220, t)
        o.frequency.exponentialRampToValueAtTime(130, t + 0.08)
        o.connect(gain(v * 0.6, 0.1)).connect(out)
        o.start(t)
        o.stop(t + 0.15)
        break
      }
      case 'clap': {
        const n = this.noiseSource(t, 0.3)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        for (const dt of [0, 0.011, 0.022]) {
          g.gain.setValueAtTime(v * 0.8, t + dt)
          g.gain.exponentialRampToValueAtTime(0.05, t + dt + 0.009)
        }
        g.gain.setValueAtTime(v * 0.8, t + 0.033)
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22)
        n.connect(filter('bandpass', 1500, 0.9))
          .connect(g)
          .connect(out)
        break
      }
      case 'hat':
      case 'open': {
        const decay = track === 'hat' ? 0.05 : 0.32
        const n = this.noiseSource(t, decay + 0.05)
        n.connect(filter('highpass', 7500))
          .connect(gain(v * 0.45, decay))
          .connect(out)
        break
      }
      case 'rim': {
        const o = ctx.createOscillator()
        o.type = 'square'
        o.frequency.value = 1650
        o.connect(filter('bandpass', 1650, 4))
          .connect(gain(v * 0.5, 0.035))
          .connect(out)
        o.start(t)
        o.stop(t + 0.06)
        break
      }
      case 'bass': {
        this.silenceBass(t)
        const f = noteFrequency(bassNote)
        const o = ctx.createOscillator()
        o.frequency.setValueAtTime(f * 1.6, t)
        o.frequency.exponentialRampToValueAtTime(f, t + 0.05)
        const env: Envelope = { peak: v * 1.2, start: t, decay: BASS_DECAY_S }
        const g = gain(env.peak, env.decay)
        o.connect(g).connect(grit ? this.shaper : out)
        o.start(t)
        o.stop(t + 1.5)
        this.bass = { gain: g, osc: o, env }
        break
      }
    }
  }
}

let shared: DrumMachine | null = null

/** One machine for pages that only play short sounds, so they don't each open an audio context. */
export function getSharedMachine(): DrumMachine {
  return (shared ??= new DrumMachine())
}
