export type TrackId = 'open' | 'hat' | 'rim' | 'clap' | 'snare' | 'kick' | 'bass'

/** Rows shown top to bottom. `note` is the General MIDI drum note used on export. */
export const TRACKS: { id: TrackId; label: string; note: number | null }[] = [
  { id: 'open', label: 'Open hat', note: 46 },
  { id: 'hat', label: 'Hat', note: 42 },
  { id: 'rim', label: 'Rim', note: 37 },
  { id: 'clap', label: 'Clap', note: 39 },
  { id: 'snare', label: 'Snare', note: 38 },
  { id: 'kick', label: 'Kick', note: 36 },
  { id: 'bass', label: '808', note: null },
]

export const MAX_STEPS = 16
export const STEP_COUNTS = [5, 6, 7, 8, 12, 16]

/** A row is a string of MAX_STEPS characters: x = hit, o = soft hit, . = empty. */
export type Pattern = {
  bpm: number
  /** Where the second 16th of each pair lands: 50 = straight, 66 = triplet feel. */
  swing: number
  /** How many of the 16 steps are played before the loop restarts. */
  steps: number
  /** MIDI note the 808 plays. */
  bassNote: number
  rows: Record<TrackId, string>
}

export const SOFT_VELOCITY = 50
export const HIT_VELOCITY = 100

export function pad(row: string): string {
  return row.padEnd(MAX_STEPS, '.').slice(0, MAX_STEPS)
}

export function velocityOf(c: string): number {
  return c === 'x' ? HIT_VELOCITY : c === 'o' ? SOFT_VELOCITY : 0
}

/** Click order: empty, hit, soft, empty. */
export function nextCell(c: string): string {
  return c === '.' ? 'x' : c === 'x' ? 'o' : '.'
}

export function setCell(row: string, step: number, c: string): string {
  const r = pad(row)
  return r.slice(0, step) + c + r.slice(step + 1)
}

export function emptyRows(): Record<TrackId, string> {
  return {
    open: pad(''),
    hat: pad(''),
    rim: pad(''),
    clap: pad(''),
    snare: pad(''),
    kick: pad(''),
    bass: pad(''),
  }
}

/** Seconds the second step of a 16th pair is pushed late, as a fraction of one step. */
export function swingOffset(swing: number): number {
  return swing / 50 - 1
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export function noteLabel(midi: number): string {
  return `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`
}

export function noteFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

/**
 * Pad notes. A Launchkey in Drum mode sends C1 to D#2 (36 to 51) on MIDI channel 10, which
 * matches General MIDI. The 808 has no GM note, so it gets 40 (E1), which is otherwise unused.
 */
export const PAD_CHANNEL = 9
export const PAD_NOTES: Record<number, TrackId> = {
  36: 'kick',
  37: 'rim',
  38: 'snare',
  39: 'clap',
  40: 'bass',
  42: 'hat',
  46: 'open',
}

/** Keep any key on a keyboard inside the 808 range (C1 to B2) while keeping its note name. */
export function foldToBassRange(midi: number): number {
  return 24 + (midi % 24)
}

/** Which step is closest in time to `t`? `history` holds recent scheduled steps. */
export function nearestStep(history: { step: number; time: number }[], t: number): number | null {
  let best: number | null = null
  let bestDiff = Infinity
  for (const h of history) {
    const d = Math.abs(h.time - t)
    if (d < bestDiff) {
      bestDiff = d
      best = h.step
    }
  }
  return best
}
