import { afterEach, describe, expect, test } from 'bun:test'
import {
  cutEnvelope,
  DrumMachine,
  ENV_FLOOR,
  Envelope,
  envelopeLevel,
  GainParamLike,
} from './engine'

type Ev =
  | { kind: 'set'; time: number; value: number }
  | { kind: 'exp'; time: number; value: number }
  | { kind: 'target'; time: number; value: number; tc: number }

type Seg =
  | { kind: 'hold'; t0: number; v0: number }
  | { kind: 'exp'; t0: number; v0: number; t1: number; v1: number }
  | { kind: 'target'; t0: number; v0: number; to: number; tc: number }

function segValue(s: Seg, t: number): number {
  if (s.kind === 'hold') return s.v0
  if (s.kind === 'exp') {
    if (t >= s.t1) return s.v1
    return s.v0 * Math.pow(s.v1 / s.v0, (t - s.t0) / (s.t1 - s.t0))
  }
  return s.to + (s.v0 - s.to) * Math.exp(-(t - s.t0) / s.tc)
}

/**
 * Fake AudioParam that records automation events and evaluates the resulting curve at any time,
 * following the WebAudio rules for the three event kinds used here.
 */
class FakeParam implements GainParamLike {
  events: Ev[] = []
  cancelAndHoldAtTime?: (t: number) => unknown

  constructor(
    private initial: number,
    withHold: boolean,
  ) {
    if (withHold) {
      this.cancelAndHoldAtTime = (t: number) => this.cancelAndHold(t)
    }
  }

  /**
   * Spec behavior for the cases used here: a ramp in progress at t is cut short at t and holds
   * its value there, so the audible curve up to t is unchanged. Later events are dropped.
   */
  private cancelAndHold(t: number) {
    const v = this.valueAt(t)
    const sorted = [...this.events].sort((a, b) => a.time - b.time)
    const kept: Ev[] = []
    let prev = -Infinity
    let truncated = false
    for (const e of sorted) {
      if (e.time < t) kept.push(e)
      else if (e.kind === 'exp' && prev < t && !truncated) {
        kept.push({ kind: 'exp', time: t, value: v })
        truncated = true
      }
      prev = e.time
    }
    this.events = kept
  }

  setValueAtTime(value: number, time: number) {
    this.events.push({ kind: 'set', time, value })
  }

  exponentialRampToValueAtTime(value: number, time: number) {
    this.events.push({ kind: 'exp', time, value })
  }

  setTargetAtTime(target: number, time: number, timeConstant: number) {
    this.events.push({ kind: 'target', time, value: target, tc: timeConstant })
  }

  cancelScheduledValues(time: number) {
    this.events = this.events.filter((e) => e.time < time)
  }

  valueAt(t: number): number {
    let seg: Seg = { kind: 'hold', t0: -Infinity, v0: this.initial }
    let last = -Infinity
    for (const e of [...this.events].sort((a, b) => a.time - b.time)) {
      // A ramp that is still in progress at t counts, so only non-ramp events after t are skipped.
      if (e.time > t && e.kind !== 'exp') break
      if (e.kind === 'set') seg = { kind: 'hold', t0: e.time, v0: e.value }
      else if (e.kind === 'exp')
        seg = { kind: 'exp', t0: last, v0: segValue(seg, last), t1: e.time, v1: e.value }
      else seg = { kind: 'target', t0: e.time, v0: segValue(seg, e.time), to: e.value, tc: e.tc }
      last = e.time
      if (e.time > t) break
    }
    return segValue(seg, t)
  }
}

const passthrough = {
  connect<T>(x: T): T {
    return x
  },
}

class FakeAudioContext {
  currentTime = 0
  sampleRate = 8000
  destination = { ...passthrough }
  gains: { gain: FakeParam }[] = []
  oscillators: { frequency: FakeParam; startAt: number; stopAt: number }[] = []

  constructor(private withHold: boolean) {}

  createGain() {
    const node = { ...passthrough, gain: new FakeParam(1, this.withHold) }
    this.gains.push(node)
    return node
  }

  createOscillator() {
    const node = {
      ...passthrough,
      frequency: new FakeParam(0, this.withHold),
      startAt: NaN,
      stopAt: NaN,
      start(t: number) {
        this.startAt = t
      },
      stop(t: number) {
        this.stopAt = t
      },
    }
    this.oscillators.push(node)
    return node
  }

  createBiquadFilter() {
    return { ...passthrough, type: '', frequency: { value: 0 }, Q: { value: 0 } }
  }

  createBufferSource() {
    return { ...passthrough, buffer: null, start() {} }
  }

  createBuffer() {
    return { getChannelData: () => new Float32Array(8000) }
  }

  createWaveShaper() {
    return { ...passthrough, curve: null }
  }

  createDynamicsCompressor() {
    return { ...passthrough }
  }

  resume() {
    return Promise.resolve()
  }

  close() {
    return Promise.resolve()
  }
}

const realAudioContext = globalThis.AudioContext

function installFakeAudio(withHold: boolean): FakeAudioContext {
  const ctx = new FakeAudioContext(withHold)
  globalThis.AudioContext = function () {
    return ctx
  } as unknown as typeof AudioContext
  return ctx
}

afterEach(() => {
  globalThis.AudioContext = realAudioContext
})

/** Largest value the param reaches over [from, to]. */
function maxOver(param: FakeParam, from: number, to: number, step = 0.002): number {
  let max = -Infinity
  for (let t = from; t <= to + 1e-9; t += step) max = Math.max(max, param.valueAt(t))
  return max
}

const PEAK = 1.2
const DECAY = 1.4

describe('envelopeLevel', () => {
  const env: Envelope = { peak: PEAK, start: 1, decay: DECAY }

  test('starts at the peak and ends at the floor', () => {
    expect(envelopeLevel(env, 1)).toBeCloseTo(PEAK, 12)
    expect(envelopeLevel(env, 1 + DECAY)).toBeCloseTo(0.001, 12)
    expect(envelopeLevel(env, 10)).toBeCloseTo(0.001, 12)
  })

  test('follows an exponential curve, so the midpoint is the geometric mean', () => {
    expect(envelopeLevel(env, 1 + DECAY / 2)).toBeCloseTo(Math.sqrt(PEAK * 0.001), 12)
  })
})

/** Largest gap between the param and an expected curve over [from, to]. */
function maxGap(
  param: FakeParam,
  expected: (t: number) => number,
  from: number,
  to: number,
  step = 0.001,
) {
  let gap = 0
  for (let t = from; t < to - 1e-9; t += step)
    gap = Math.max(gap, Math.abs(param.valueAt(t) - expected(t)))
  return gap
}

describe('cutEnvelope', () => {
  const env: Envelope = { peak: PEAK, start: 0, decay: DECAY }
  const original = (t: number) => envelopeLevel(env, t)

  for (const withHold of [true, false]) {
    const label = withHold ? 'with cancelAndHoldAtTime' : 'fallback without cancelAndHoldAtTime'

    // The cut is scheduled at `now`, while t (the cut time) is still ahead on the audio clock.
    for (const [now, t] of [
      [0.2, 0.5],
      [1.0, 1.4], // exactly at the decay end
      [1.5, 1.6], // after the decay end
    ] as const) {
      test(`follows the original decay from the call up to t, then fades (cut ${t}s, ${label})`, () => {
        const param = new FakeParam(1, withHold)
        param.setValueAtTime(PEAK, env.start)
        param.exponentialRampToValueAtTime(ENV_FLOOR, env.start + DECAY)

        // Sampling starts at `now`, after the scheduling call and before t.
        expect(maxGap(param, original, now, t)).toBeLessThan(1e-9)

        cutEnvelope(param, env, t)

        expect(maxGap(param, original, now, t)).toBeLessThan(1e-9)
        expect(param.valueAt(t)).toBeCloseTo(envelopeLevel(env, t), 9)
        // After the cut nothing rises back above the level it was cut at.
        expect(maxOver(param, t, t + 0.2)).toBeLessThanOrEqual(envelopeLevel(env, t) + 1e-9)
      })
    }

    test(`a note that has not started yet is zeroed (${label})`, () => {
      const late: Envelope = { peak: PEAK, start: 0.5, decay: DECAY }
      const param = new FakeParam(1, withHold)
      param.setValueAtTime(PEAK, late.start)
      param.exponentialRampToValueAtTime(ENV_FLOOR, late.start + DECAY)

      cutEnvelope(param, late, 0.2)

      expect(maxOver(param, 0.2, 2)).toBe(0)
    })
  }
})

describe('DrumMachine bass cut', () => {
  for (const withHold of [true, false]) {
    const label = withHold ? 'with cancelAndHoldAtTime' : 'fallback without cancelAndHoldAtTime'

    test(`an 808 is not heard again when the next one starts (${label})`, () => {
      const ctx = installFakeAudio(withHold)
      const machine = new DrumMachine()
      const firstEnv: Envelope = { peak: PEAK, start: 0.005, decay: DECAY }

      ctx.currentTime = 0
      machine.audition('bass', { velocity: 127, bassNote: 29 })
      const first = ctx.gains[ctx.gains.length - 1].gain
      const firstOsc = ctx.oscillators[ctx.oscillators.length - 1]

      // Second hit is scheduled at 0.5 s, while the first is still decaying; its start is 0.505 s.
      ctx.currentTime = 0.5
      machine.audition('bass', { velocity: 127, bassNote: 29 })

      const cutAt = 0.505
      const level = envelopeLevel(firstEnv, cutAt)
      // Between the call and the cut the first note keeps its original decay (no jump back up).
      expect(maxGap(first, (t) => envelopeLevel(firstEnv, t), 0.5, cutAt)).toBeLessThan(1e-9)
      expect(first.valueAt(cutAt)).toBeCloseTo(level, 9)
      expect(maxOver(first, cutAt, 0.7)).toBeLessThanOrEqual(level + 1e-9)
      expect(firstOsc.stopAt).toBeCloseTo(cutAt + 0.1, 9)
    })

    test(`stop() cuts the sounding 808 and stops its oscillator (${label})`, () => {
      const ctx = installFakeAudio(withHold)
      const machine = new DrumMachine()
      const secondEnv: Envelope = { peak: PEAK, start: 0.505, decay: DECAY }

      ctx.currentTime = 0
      machine.audition('bass', { velocity: 127, bassNote: 29 })
      ctx.currentTime = 0.5
      machine.audition('bass', { velocity: 127, bassNote: 29 })
      const second = ctx.gains[ctx.gains.length - 1].gain
      const secondOsc = ctx.oscillators[ctx.oscillators.length - 1]

      ctx.currentTime = 0.6
      machine.stop()

      const level = envelopeLevel(secondEnv, 0.6)
      expect(maxGap(second, (t) => envelopeLevel(secondEnv, t), 0.505, 0.6)).toBeLessThan(1e-9)
      expect(second.valueAt(0.6)).toBeCloseTo(level, 9)
      expect(maxOver(second, 0.6, 0.8)).toBeLessThanOrEqual(level + 1e-9)
      expect(secondOsc.stopAt).toBeCloseTo(0.7, 9)
    })
  }
})
