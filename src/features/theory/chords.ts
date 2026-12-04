/**
 * Chord, scale and progression theory used by the Chords, Scales and Jam pages.
 * Everything is spelled with proper letter names (e.g. E♭ not D♯ in C minor).
 */

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const
const NATURAL_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export type Root = { name: string; pc: number }

/** The 12 keys, in the spelling most players expect. */
export const ROOTS: Root[] = [
  { name: 'C', pc: 0 },
  { name: 'D♭', pc: 1 },
  { name: 'D', pc: 2 },
  { name: 'E♭', pc: 3 },
  { name: 'E', pc: 4 },
  { name: 'F', pc: 5 },
  { name: 'F♯', pc: 6 },
  { name: 'G', pc: 7 },
  { name: 'A♭', pc: 8 },
  { name: 'A', pc: 9 },
  { name: 'B♭', pc: 10 },
  { name: 'B', pc: 11 },
]

/** An interval as (semitones, letter steps). E.g. a major third is [4, 2]. */
type Interval = readonly [semitones: number, letters: number]

export type SpelledNote = { name: string; pc: number }

function accidentalString(diff: number): string {
  if (diff === 0) return ''
  if (diff > 0) return diff === 1 ? '♯' : '𝄪'
  return diff === -1 ? '♭' : '♭♭'
}

function parseRootName(name: string): { letter: string; accidental: number } {
  const letter = name[0]
  const rest = name.slice(1)
  return { letter, accidental: rest === '♯' ? 1 : rest === '♭' ? -1 : 0 }
}

export function spell(
  rootName: string,
  rootPc: number,
  intervals: readonly Interval[],
): SpelledNote[] {
  const { letter } = parseRootName(rootName)
  const letterIndex = LETTERS.indexOf(letter as (typeof LETTERS)[number])
  return intervals.map(([semitones, steps]) => {
    const targetLetter = LETTERS[(letterIndex + steps) % 7]
    const pc = (rootPc + semitones) % 12
    // Signed distance from the natural letter to the target pitch class, in [-6, 5].
    let diff = (pc - NATURAL_PC[targetLetter] + 12) % 12
    if (diff > 6) diff -= 12
    return { name: targetLetter + accidentalString(diff), pc }
  })
}

// --- Chords ----------------------------------------------------------------

export type ChordQuality = 'maj' | 'min' | 'dim' | 'aug' | 'maj7' | 'min7' | 'dom7'

type ChordDef = {
  label: string
  symbol: string
  intervals: readonly Interval[]
  /** Plain-English recipe shown to beginners. */
  recipe: string
}

export const CHORDS: Record<ChordQuality, ChordDef> = {
  maj: {
    label: 'major',
    symbol: '',
    intervals: [
      [0, 0],
      [4, 2],
      [7, 4],
    ],
    recipe: 'root + major third (4 semitones) + fifth (7)',
  },
  min: {
    label: 'minor',
    symbol: 'm',
    intervals: [
      [0, 0],
      [3, 2],
      [7, 4],
    ],
    recipe: 'root + minor third (3 semitones) + fifth (7)',
  },
  dim: {
    label: 'diminished',
    symbol: 'dim',
    intervals: [
      [0, 0],
      [3, 2],
      [6, 4],
    ],
    recipe: 'root + minor third (3) + flat fifth (6)',
  },
  aug: {
    label: 'augmented',
    symbol: 'aug',
    intervals: [
      [0, 0],
      [4, 2],
      [8, 4],
    ],
    recipe: 'root + major third (4) + sharp fifth (8)',
  },
  maj7: {
    label: 'major 7th',
    symbol: 'maj7',
    intervals: [
      [0, 0],
      [4, 2],
      [7, 4],
      [11, 6],
    ],
    recipe: 'major triad + major seventh (11)',
  },
  min7: {
    label: 'minor 7th',
    symbol: 'm7',
    intervals: [
      [0, 0],
      [3, 2],
      [7, 4],
      [10, 6],
    ],
    recipe: 'minor triad + minor seventh (10)',
  },
  dom7: {
    label: 'dominant 7th',
    symbol: '7',
    intervals: [
      [0, 0],
      [4, 2],
      [7, 4],
      [10, 6],
    ],
    recipe: 'major triad + minor seventh (10)',
  },
}

export function chordSymbol(root: Root, quality: ChordQuality): string {
  return root.name + CHORDS[quality].symbol
}

export function chordName(root: Root, quality: ChordQuality): string {
  return `${root.name} ${CHORDS[quality].label}`
}

/** Chord tones in root position, spelled correctly. */
export function chordTones(root: Root, quality: ChordQuality): SpelledNote[] {
  return spell(root.name, root.pc, CHORDS[quality].intervals)
}

export const INVERSION_LABELS = ['root position', '1st inversion', '2nd inversion', '3rd inversion']

/**
 * MIDI notes (ascending) of a chord. `inversion` moves that many of the lowest
 * notes up an octave. The root sits in `octave` before inverting.
 */
export function chordMidi(root: Root, quality: ChordQuality, inversion = 0, octave = 4): number[] {
  const base = 12 * (octave + 1) + root.pc
  const notes = CHORDS[quality].intervals.map(([semitones]) => base + semitones)
  for (let i = 0; i < inversion; i++) {
    notes.push(notes.shift()! + 12)
  }
  return notes
}

export function chordSize(quality: ChordQuality): number {
  return CHORDS[quality].intervals.length
}

// --- Scales ----------------------------------------------------------------

export type ScaleType =
  | 'major'
  | 'naturalMinor'
  | 'majorPent'
  | 'minorPent'
  | 'blues'
  | 'dorian'
  | 'mixolydian'

type ScaleDef = {
  label: string
  intervals: readonly Interval[]
  /** Step pattern: W = whole step, H = half step, m3 = minor third. */
  formula: string
  blurb: string
}

export const SCALES: Record<ScaleType, ScaleDef> = {
  major: {
    label: 'Major',
    intervals: [
      [0, 0],
      [2, 1],
      [4, 2],
      [5, 3],
      [7, 4],
      [9, 5],
      [11, 6],
    ],
    formula: 'W W H W W W H',
    blurb: 'The "do re mi" scale. Bright and happy.',
  },
  naturalMinor: {
    label: 'Natural minor',
    intervals: [
      [0, 0],
      [2, 1],
      [3, 2],
      [5, 3],
      [7, 4],
      [8, 5],
      [10, 6],
    ],
    formula: 'W H W W H W W',
    blurb: 'Darker and more serious. Same notes as the major scale that starts 3 semitones higher.',
  },
  majorPent: {
    label: 'Major pentatonic',
    intervals: [
      [0, 0],
      [2, 1],
      [4, 2],
      [7, 4],
      [9, 5],
    ],
    formula: 'W W m3 W m3',
    blurb: 'Five notes, no clashes. The safest scale for pop, country and gospel solos.',
  },
  minorPent: {
    label: 'Minor pentatonic',
    intervals: [
      [0, 0],
      [3, 2],
      [5, 3],
      [7, 4],
      [10, 6],
    ],
    formula: 'm3 W W m3 W',
    blurb: 'The rock and blues workhorse. Sounds good over almost any minor or blues chord.',
  },
  blues: {
    label: 'Blues',
    intervals: [
      [0, 0],
      [3, 2],
      [5, 3],
      [6, 3],
      [7, 4],
      [10, 6],
    ],
    formula: 'm3 W H H m3 W',
    blurb: 'Minor pentatonic plus the "blue note" (flat five) for that bluesy bend.',
  },
  dorian: {
    label: 'Dorian',
    intervals: [
      [0, 0],
      [2, 1],
      [3, 2],
      [5, 3],
      [7, 4],
      [9, 5],
      [10, 6],
    ],
    formula: 'W H W W W H W',
    blurb: 'Minor with a brighter sixth. Jazzy and funky, great over minor 7th chords.',
  },
  mixolydian: {
    label: 'Mixolydian',
    intervals: [
      [0, 0],
      [2, 1],
      [4, 2],
      [5, 3],
      [7, 4],
      [9, 5],
      [10, 6],
    ],
    formula: 'W W H W W H W',
    blurb: 'Major with a flat seventh. Sounds great over dominant 7th chords.',
  },
}

export const SCALE_TYPES = Object.keys(SCALES) as ScaleType[]

export function scaleTones(root: Root, scale: ScaleType): SpelledNote[] {
  return spell(root.name, root.pc, SCALES[scale].intervals)
}

/** MIDI notes of one octave of the scale, ascending, ending on the upper root. */
export function scaleMidi(root: Root, scale: ScaleType, octave = 4): number[] {
  const base = 12 * (octave + 1) + root.pc
  return [...SCALES[scale].intervals.map(([semitones]) => base + semitones), base + 12]
}

/** All MIDI notes in [from, to] whose pitch class belongs to the set. */
export function notesInRange(pcs: Iterable<number>, from: number, to: number): number[] {
  const set = new Set(pcs)
  const out: number[] = []
  for (let n = from; n <= to; n++) {
    if (set.has(n % 12)) out.push(n)
  }
  return out
}

// --- Progressions (for the Jam page) ---------------------------------------

export type ProgressionChord = {
  /** Semitones above the key's tonic. */
  offset: number
  quality: ChordQuality
  roman: string
  /** Bars the chord lasts. */
  bars: number
}

export type Progression = {
  id: string
  label: string
  blurb: string
  chords: ProgressionChord[]
  /** Scale to improvise with, built on the key's tonic. */
  scale: ScaleType
  /** Short tip shown while jamming. */
  tip: string
}

const c = (offset: number, quality: ChordQuality, roman: string, bars = 1): ProgressionChord => ({
  offset,
  quality,
  roman,
  bars,
})

export const PROGRESSIONS: Progression[] = [
  {
    id: 'pop',
    label: 'Pop: I – V – vi – IV',
    blurb: 'The progression behind a thousand hits.',
    scale: 'majorPent',
    tip: 'Stay on the major pentatonic. Land on the root of each chord when it changes.',
    chords: [c(0, 'maj', 'I'), c(7, 'maj', 'V'), c(9, 'min', 'vi'), c(5, 'maj', 'IV')],
  },
  {
    id: 'fifties',
    label: '50s: I – vi – IV – V',
    blurb: 'Doo-wop and early rock and roll.',
    scale: 'majorPent',
    tip: 'Repeat a short rhythm on the pentatonic notes and let the chords do the moving.',
    chords: [c(0, 'maj', 'I'), c(9, 'min', 'vi'), c(5, 'maj', 'IV'), c(7, 'maj', 'V')],
  },
  {
    id: 'blues',
    label: '12-bar blues',
    blurb: 'The foundation of blues, rock and jazz.',
    scale: 'blues',
    tip: 'The blues scale works over every chord. Play short phrases, then leave space.',
    chords: [
      c(0, 'dom7', 'I7', 4),
      c(5, 'dom7', 'IV7', 2),
      c(0, 'dom7', 'I7', 2),
      c(7, 'dom7', 'V7', 1),
      c(5, 'dom7', 'IV7', 1),
      c(0, 'dom7', 'I7', 2),
    ],
  },
  {
    id: 'minor',
    label: 'Minor: i – VI – III – VII',
    blurb: 'Dramatic and cinematic.',
    scale: 'minorPent',
    tip: 'Use the minor pentatonic of the key. Try ending phrases on the root.',
    chords: [c(0, 'min', 'i'), c(8, 'maj', 'VI'), c(3, 'maj', 'III'), c(10, 'maj', 'VII')],
  },
  {
    id: 'jazz',
    label: 'Jazz: ii – V – I',
    blurb: 'The most common cadence in jazz.',
    scale: 'major',
    tip: 'Use the major scale. Aim for the 3rd of each chord as it changes.',
    chords: [c(2, 'min7', 'ii7'), c(7, 'dom7', 'V7'), c(0, 'maj7', 'Imaj7', 2)],
  },
]

/** Resolve a progression to concrete chords in a key. */
export function progressionInKey(
  progression: Progression,
  key: Root,
): { root: Root; quality: ChordQuality; roman: string; bars: number }[] {
  return progression.chords.map((chord) => {
    const pc = (key.pc + chord.offset) % 12
    // Prefer the spelling from the 12 standard roots, except keep letters sensible.
    const root = ROOTS.find((r) => r.pc === pc)!
    return { root, quality: chord.quality, roman: chord.roman, bars: chord.bars }
  })
}
