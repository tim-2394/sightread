import { describe, expect, test } from 'bun:test'
import { patternToMidi, PPQ } from './midi'
import { emptyRows, foldToBassRange, nearestStep, pad, PAD_NOTES, TRACKS } from './pattern'
import { PRESETS } from './presets'

type Ev = { tick: number; status: number; data: number[] }

/** Minimal reader for the single-track files we write. */
function read(bytes: Uint8Array) {
  const dv = new DataView(bytes.buffer)
  const ascii = (o: number) => String.fromCharCode(...bytes.slice(o, o + 4))
  expect(ascii(0)).toBe('MThd')
  expect(dv.getUint16(8)).toBe(0)
  expect(dv.getUint16(12)).toBe(PPQ)
  expect(ascii(14)).toBe('MTrk')
  const end = 22 + dv.getUint32(18)
  expect(end).toBe(bytes.length)
  const events: Ev[] = []
  let tempo = 0
  let o = 22
  let tick = 0
  while (o < end) {
    let delta = 0
    let b: number
    do {
      b = bytes[o++]
      delta = (delta << 7) | (b & 0x7f)
    } while (b & 0x80)
    tick += delta
    const status = bytes[o++]
    if (status === 0xff) {
      const type = bytes[o++]
      const len = bytes[o++]
      if (type === 0x51) tempo = (bytes[o] << 16) | (bytes[o + 1] << 8) | bytes[o + 2]
      o += len
      if (type === 0x2f) events.push({ tick, status: 0xff2f, data: [] })
    } else {
      events.push({ tick, status, data: [bytes[o], bytes[o + 1]] })
      o += 2
    }
  }
  return { events, tempo }
}

describe('patternToMidi', () => {
  test('writes tempo, notes and a loop-length end marker', () => {
    const rows = emptyRows()
    rows.kick = pad('x.......x.......')
    rows.snare = pad('....o.......x...')
    const { events, tempo } = read(
      patternToMidi({ bpm: 120, swing: 50, steps: 16, bassNote: 29, rows }),
    )
    expect(tempo).toBe(500_000)
    const ons = events.filter((e) => e.status === 0x99)
    expect(ons.map((e) => [e.tick, e.data[0], e.data[1]])).toEqual([
      [0, 36, 100],
      [480, 38, 50],
      [960, 36, 100],
      [1440, 38, 100],
    ])
    expect(events.filter((e) => e.status === 0x89)).toHaveLength(4)
    expect(events.at(-1)).toEqual({ tick: 1920, status: 0xff2f, data: [] })
  })

  test('swing delays odd steps only', () => {
    const rows = emptyRows()
    rows.hat = pad('xxxx............')
    const { events } = read(patternToMidi({ bpm: 90, swing: 66, steps: 16, bassNote: 29, rows }))
    const ticks = events.filter((e) => e.status === 0x99).map((e) => e.tick)
    // 66% swing pushes odd 16ths late by about a third of a step (38 of 120 ticks).
    expect(ticks).toEqual([0, 158, 240, 398])
  })

  test('808 goes on channel 1 and ends before its next hit', () => {
    const rows = emptyRows()
    rows.bass = pad('x...x...')
    const { events } = read(patternToMidi({ bpm: 140, swing: 50, steps: 8, bassNote: 31, rows }))
    const on = events.filter((e) => e.status === 0x90)
    const off = events.filter((e) => e.status === 0x80)
    expect(on.map((e) => [e.tick, e.data[0]])).toEqual([
      [0, 31],
      [480, 31],
    ])
    expect(off.map((e) => e.tick)).toEqual([475, 955])
  })

  test('every preset exports a valid file', () => {
    for (const p of PRESETS) {
      expect(p.pattern.steps).toBeLessThanOrEqual(16)
      const { events } = read(patternToMidi(p.pattern))
      expect(events.some((e) => e.status === 0x99 || e.status === 0x90)).toBe(true)
    }
  })
})

describe('pads', () => {
  test('nearestStep picks the closest scheduled step', () => {
    const history = [
      { step: 3, time: 1.0 },
      { step: 4, time: 1.2 },
      { step: 5, time: 1.4 },
    ]
    expect(nearestStep(history, 1.27)).toBe(4)
    expect(nearestStep(history, 1.35)).toBe(5)
    expect(nearestStep(history, 0.5)).toBe(3)
    expect(nearestStep([], 1)).toBeNull()
  })

  test('pad notes match the General MIDI notes we export', () => {
    for (const t of TRACKS) {
      if (t.note !== null) expect(PAD_NOTES[t.note]).toBe(t.id)
    }
  })

  test('foldToBassRange keeps the note name and stays in C1 to B2', () => {
    for (let n = 0; n < 128; n++) {
      const f = foldToBassRange(n)
      expect(f).toBeGreaterThanOrEqual(24)
      expect(f).toBeLessThan(48)
      expect(f % 12).toBe(n % 12)
    }
  })
})
