import { getSynthStub, Synth } from '@/features/synth'
import { chordMidi, ChordQuality, Root } from '@/features/theory/chords'

export type EngineChord = { root: Root; quality: ChordQuality; bars: number; roman: string }

export type EngineConfig = {
  chords: EngineChord[]
  bpm: number
  /** Called on every beat with where we are. Uses audio-clock-ish timing. */
  onBeat: (pos: { chordIndex: number; beat: number; bar: number; barsTotal: number }) => void
}

const BEATS_PER_BAR = 4
const LOOKAHEAD_MS = 25
const SCHEDULE_AHEAD_MS = 60

/**
 * A tiny backing band: piano comping, bass, and a click. Beats are scheduled
 * with a short lookahead timer, which is steady enough for practising.
 */
export class JamEngine {
  private piano: Synth = getSynthStub('acoustic_grand_piano')
  private bass: Synth = getSynthStub('acoustic_bass')
  private click: Synth = getSynthStub('woodblock', { metronome: true })
  private accent: Synth = getSynthStub('agogo', { metronome: true })

  private timer: ReturnType<typeof setInterval> | undefined
  private config: EngineConfig | undefined
  private beatIndex = 0
  private nextBeatAt = 0
  private heldChord: number[] = []
  private heldBass: number | undefined
  private visualTimers = new Set<ReturnType<typeof setTimeout>>()
  clickEnabled = true

  get running() {
    return this.timer !== undefined
  }

  setBpm(bpm: number) {
    if (this.config) this.config = { ...this.config, bpm }
  }

  start(config: EngineConfig) {
    this.stop()
    this.config = config
    this.beatIndex = 0
    this.nextBeatAt = performance.now() + 150
    this.timer = setInterval(() => this.tick(), LOOKAHEAD_MS)
  }

  stop() {
    if (this.timer !== undefined) clearInterval(this.timer)
    this.timer = undefined
    this.visualTimers.forEach(clearTimeout)
    this.visualTimers.clear()
    this.releaseChord()
  }

  private tick() {
    const config = this.config
    if (!config) return
    while (this.nextBeatAt < performance.now() + SCHEDULE_AHEAD_MS) {
      const at = this.nextBeatAt
      const delay = Math.max(0, at - performance.now())
      const beatIndex = this.beatIndex
      const timeout = setTimeout(() => {
        this.visualTimers.delete(timeout)
        if (this.running) this.playBeat(beatIndex)
      }, delay)
      this.visualTimers.add(timeout)
      this.beatIndex++
      this.nextBeatAt += (60 / config.bpm) * 1000
    }
  }

  private position(beatIndex: number) {
    const config = this.config!
    const barsTotal = config.chords.reduce((sum, c) => sum + c.bars, 0)
    const barIndex = Math.floor(beatIndex / BEATS_PER_BAR) % barsTotal
    const beat = beatIndex % BEATS_PER_BAR
    let remaining = barIndex
    let chordIndex = 0
    for (; chordIndex < config.chords.length; chordIndex++) {
      if (remaining < config.chords[chordIndex].bars) break
      remaining -= config.chords[chordIndex].bars
    }
    return { chordIndex, beat, bar: barIndex, barsTotal, firstBarOfChord: remaining === 0 }
  }

  private playBeat(beatIndex: number) {
    const config = this.config
    if (!config) return
    const pos = this.position(beatIndex)
    const chord = config.chords[pos.chordIndex]
    config.onBeat(pos)

    if (this.clickEnabled) {
      ;(pos.beat === 0 ? this.accent : this.click).playNote(pos.beat === 0 ? 70 : 55)
    }

    // Comp and bass on beats 1 and 3.
    if (pos.beat === 0 || pos.beat === 2) {
      this.releaseChord()
      const notes = chordMidi(chord.root, chord.quality, 0, 3)
      notes.forEach((n) => this.piano.playNote(n, pos.beat === 0 ? 58 : 46))
      this.heldChord = notes
      const bassNote = 36 + chord.root.pc // C2..B2
      this.bass.playNote(bassNote, pos.beat === 0 ? 95 : 75)
      this.heldBass = bassNote
    }
  }

  private releaseChord() {
    this.heldChord.forEach((n) => this.piano.stopNote(n))
    this.heldChord = []
    if (this.heldBass !== undefined) this.bass.stopNote(this.heldBass)
    this.heldBass = undefined
  }
}
