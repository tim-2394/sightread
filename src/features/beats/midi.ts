import { Pattern, swingOffset, TRACKS, velocityOf } from './pattern'

export const PPQ = 480
const STEP_TICKS = PPQ / 4

type Ev = { tick: number; bytes: number[]; order: number }

function vlq(n: number): number[] {
  const out = [n & 0x7f]
  while ((n >>= 7) > 0) out.unshift((n & 0x7f) | 0x80)
  return out
}

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const u16 = (n: number) => [(n >>> 8) & 255, n & 255]

/** How long the 808 rings, in steps: until its next hit, at most half a bar. */
function bassLength(row: string, steps: number, from: number): number {
  const max = Math.min(8, steps)
  for (let i = 1; i < max; i++) {
    if (velocityOf(row[(from + i) % steps]) > 0) return i
  }
  return max
}

/**
 * One loop of the pattern as a Standard MIDI File (format 0). Drums go on channel 10 with
 * General MIDI note numbers. The 808 goes on channel 1 so it can drive its own sampler.
 */
export function patternToMidi(p: Pattern): Uint8Array {
  const evs: Ev[] = []
  const loopTicks = p.steps * STEP_TICKS
  const swingTicks = Math.round(swingOffset(p.swing) * STEP_TICKS)

  for (const track of TRACKS) {
    const row = p.rows[track.id]
    for (let s = 0; s < p.steps; s++) {
      const vel = velocityOf(row[s] ?? '.')
      if (!vel) continue
      const on = s * STEP_TICKS + (s % 2 === 1 ? swingTicks : 0)
      if (track.id === 'bass') {
        const len = bassLength(row, p.steps, s) * STEP_TICKS
        evs.push({ tick: on, bytes: [0x90, p.bassNote, vel], order: 1 })
        evs.push({ tick: on + len - 5, bytes: [0x80, p.bassNote, 0], order: 0 })
      } else {
        evs.push({ tick: on, bytes: [0x99, track.note as number, vel], order: 1 })
        evs.push({ tick: on + STEP_TICKS / 2, bytes: [0x89, track.note as number, 0], order: 0 })
      }
    }
  }
  evs.sort((a, b) => a.tick - b.tick || a.order - b.order)

  const body: number[] = []
  // Tempo, time signature, name.
  const usPerBeat = Math.round(60_000_000 / p.bpm)
  body.push(0, 0xff, 0x51, 3, (usPerBeat >> 16) & 255, (usPerBeat >> 8) & 255, usPerBeat & 255)
  const wholeBeats = p.steps % 4 === 0
  body.push(0, 0xff, 0x58, 4, wholeBeats ? p.steps / 4 : p.steps, wholeBeats ? 2 : 4, 24, 8)
  const name = Array.from(new TextEncoder().encode('Sightread beat'))
  body.push(0, 0xff, 0x03, name.length, ...name)

  let last = 0
  for (const ev of evs) {
    body.push(...vlq(Math.max(0, ev.tick - last)), ...ev.bytes)
    last = Math.max(last, ev.tick)
  }
  body.push(...vlq(Math.max(0, loopTicks - last)), 0xff, 0x2f, 0)

  const header = [0x4d, 0x54, 0x68, 0x64, ...u32(6), ...u16(0), ...u16(1), ...u16(PPQ)]
  const track = [0x4d, 0x54, 0x72, 0x6b, ...u32(body.length), ...body]
  return new Uint8Array([...header, ...track])
}

export function downloadMidi(p: Pattern) {
  const bytes = patternToMidi(p)
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'audio/midi' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `beat-${p.bpm}bpm.mid`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
