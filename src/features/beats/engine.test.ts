import { afterEach, describe, expect, test } from 'bun:test'
import { cutEnvelope, DrumMachine, Envelope, envelopeLevel, GainParamLike } from './engine'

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
      this.cancelAndHoldAtTime = (t: number) => {
        // Same audible result as the spec's hold: the curve keeps its value at t and nothing after it.
        const v = this.valueAt(t)
        this.cancelScheduledValues(t)
        this.setValueAtTime(v, t)
      }
    }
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

describe('cutEnvelope', () => {
  for (const withHold of [true, false]) {
    const label = withHold ? 'with cancelAndHoldAtTime' : 'fallback without cancelAndHoldAtTime'

    test(`holds the decayed level at the cut, not the peak (${label})`, () => {
      const env: Envelope = { peak: PEAK, start: 0, decay: DECAY }
      const param = new FakeParam(1, withHold)
      param.setValueAtTime(PEAK, 0)
      param.exponentialRampToValueAtTime(0.001, DECAY)

      cutEnvelope(param, env, 0.5)

      const level = envelopeLevel(env, 0.5)
      expect(level).toBeLessThan(PEAK / 5)
      expect(param.valueAt(0.5)).toBeCloseTo(level, 9)
      // Nothing after the cut rises back above the level it was cut at.
      expect(maxOver(param, 0.5, 0.7)).toBeLessThanOrEqual(level + 1e-9)
    })

    test(`a note that has not started yet is zeroed (${label})`, () => {
      const env: Envelope = { peak: PEAK, start: 0.5, decay: DECAY }
      const param = new FakeParam(1, withHold)
      param.setValueAtTime(PEAK, 0.5)
      param.exponentialRampToValueAtTime(0.001, 0.5 + DECAY)

      cutEnvelope(param, env, 0.2)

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

      ctx.currentTime = 0
      machine.audition('bass', { velocity: 127, bassNote: 29 })
      const first = ctx.gains[ctx.gains.length - 1].gain
      const firstOsc = ctx.oscillators[ctx.oscillators.length - 1]

      // Second hit lands while the first is still decaying (1.4 s decay, lookahead-style time).
      ctx.currentTime = 0.5
      machine.audition('bass', { velocity: 127, bassNote: 29 })

      const cutAt = 0.505
      const level = envelopeLevel({ peak: PEAK, start: 0.005, decay: DECAY }, cutAt)
      expect(first.valueAt(cutAt)).toBeCloseTo(level, 9)
      expect(maxOver(first, cutAt, 0.7)).toBeLessThanOrEqual(level + 1e-9)
      expect(firstOsc.stopAt).toBeCloseTo(cutAt + 0.1, 9)
    })

    test(`stop() cuts the sounding 808 and stops its oscillator (${label})`, () => {
      const ctx = installFakeAudio(withHold)
      const machine = new DrumMachine()

      ctx.currentTime = 0
      machine.audition('bass', { velocity: 127, bassNote: 29 })
      ctx.currentTime = 0.5
      machine.audition('bass', { velocity: 127, bassNote: 29 })
      const second = ctx.gains[ctx.gains.length - 1].gain
      const secondOsc = ctx.oscillators[ctx.oscillators.length - 1]

      ctx.currentTime = 0.6
      machine.stop()

      const level = envelopeLevel({ peak: PEAK, start: 0.505, decay: DECAY }, 0.6)
      expect(second.valueAt(0.6)).toBeCloseTo(level, 9)
      expect(maxOver(second, 0.6, 0.8)).toBeLessThanOrEqual(level + 1e-9)
      expect(secondOsc.stopAt).toBeCloseTo(0.7, 9)
    })
  }
})
