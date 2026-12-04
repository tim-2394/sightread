import { emptyRows, pad, Pattern, TrackId } from '@/features/beats/pattern'
import { getPreset } from '@/features/beats/presets'
import {
  chordMidi,
  chordName,
  ChordQuality,
  chordTones,
  ROOTS,
  SCALES,
  scaleTones,
  ScaleType,
} from '@/features/theory/chords'
import type { Clef } from '@/types'
import { LESSONS, NoteQuestion, RHYTHM_INFO, RhythmSymbol } from '../learn/lessons'

export type Category =
  | 'notes'
  | 'clef'
  | 'accidentals'
  | 'rhythm'
  | 'tempo'
  | 'keys'
  | 'chords'
  | 'scales'
  | 'ear'
  | 'taptempo'
  | 'drumsound'
  | 'groove'
  | 'rebuild'

export const CATEGORIES: { id: Category; label: string; blurb: string }[] = [
  { id: 'notes', label: 'Read notes', blurb: 'Name the note on the staff' },
  { id: 'clef', label: 'Clefs', blurb: 'Treble or bass?' },
  { id: 'accidentals', label: 'Sharps & flats', blurb: 'Sharp, flat or natural?' },
  { id: 'rhythm', label: 'Note lengths', blurb: 'Names, beats and rests' },
  { id: 'tempo', label: 'Tempo', blurb: 'Listen and guess the speed' },
  { id: 'keys', label: 'Piano keys', blurb: 'Find a note on the keyboard' },
  { id: 'chords', label: 'Chords', blurb: 'Play or name a chord' },
  { id: 'scales', label: 'Scales', blurb: 'Which note belongs in the scale' },
  { id: 'ear', label: 'Ear training', blurb: 'Higher or lower, major or minor' },
  { id: 'taptempo', label: 'Tap the tempo', blurb: 'Listen, then tap the same speed' },
  { id: 'drumsound', label: 'Name that drum', blurb: 'Kick, snare, clap or hat?' },
  { id: 'groove', label: 'Beat styles', blurb: 'Name the style, straight or swung' },
  { id: 'rebuild', label: 'Rebuild the beat', blurb: 'Hear a drum pattern, then enter it' },
]

export type Visual =
  | { kind: 'note'; note: NoteQuestion }
  | { kind: 'rhythm'; symbol: RhythmSymbol }
  | { kind: 'clicks'; bpm: number }
  /** Notes to play for the ear. `at` is the start in ms from the beginning. */
  | { kind: 'sound'; notes: { midi: number; at: number }[] }
  /** A drum pattern to hear. `stepBeats` is the length of one step in beats. */
  | { kind: 'drums'; pattern: Pattern; loops: number; stepBeats?: number }
  | { kind: 'none' }

export type Answer =
  | { type: 'choice'; choices: string[]; correct: number }
  /** Press the notes on a keyboard. Octave doesn't matter, pitch classes must match exactly. */
  | { type: 'play'; pcs: number[]; label: string }
  /** Tap at the tempo you heard. */
  | { type: 'tap'; bpm: number }
  /** Fill in a step grid. Locked rows are shown as hints, the others must match `target`. */
  | {
      type: 'grid'
      steps: number
      rows: { track: TrackId; label: string; target: string; locked: boolean }[]
    }

export type Question = {
  category: Category
  prompt: string
  visual: Visual
  answer: Answer
  /** Shown after answering. */
  explanation: string
}

export type Rng = () => number

export function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)]
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Build a choice answer: correct text plus distractors, shuffled. */
function choice(correct: string, wrong: string[], rng: Rng): Answer {
  // At most 4 answers, so the choices stay easy to scan.
  const unique = [...new Set(wrong.filter((w) => w !== correct))].slice(0, 3)
  const choices = shuffle([correct, ...unique], rng)
  return { type: 'choice', choices, correct: choices.indexOf(correct) }
}

// ---- Note pools, built from the reading lessons ----
const allNotes = LESSONS.flatMap((l) => (l.kind === 'notes' ? l.pool : []))
const dedupe = (notes: NoteQuestion[]) => [
  ...new Map(notes.map((n) => [`${n.clef}${n.midi}${n.accidental ?? ''}`, n])).values(),
]
const plainNotes = dedupe(allNotes.filter((n) => !n.accidental))
const accidentalNotes = dedupe(allNotes.filter((n) => n.accidental))

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const clefName = (c: Clef) => (c === 'treble' ? 'Treble clef' : 'Bass clef')

function notesQuestion(rng: Rng): Question {
  const note = pick(plainNotes, rng)
  const letter = note.name[0]
  return {
    category: 'notes',
    prompt: 'What note is this?',
    visual: { kind: 'note', note },
    answer: choice(letter, shuffle(LETTERS, rng).slice(0, 4), rng),
    explanation: `It is ${note.name} in the ${note.clef} clef.`,
  }
}

function clefQuestion(rng: Rng): Question {
  const note = pick(plainNotes, rng)
  return {
    category: 'clef',
    prompt: 'Which clef is this?',
    visual: { kind: 'note', note },
    answer: choice(clefName(note.clef), ['Treble clef', 'Bass clef'], rng),
    explanation: `${note.name} is written in the ${note.clef} clef. Treble is mostly the right hand, bass the left.`,
  }
}

function accidentalQuestion(rng: Rng): Question {
  const pool = rng() < 0.7 ? accidentalNotes : plainNotes
  const note = pick(pool, rng)
  const word =
    note.accidental === 'sharp' ? 'Sharp' : note.accidental === 'flat' ? 'Flat' : 'Natural'
  return {
    category: 'accidentals',
    prompt: 'Is this note sharp, flat or natural?',
    visual: { kind: 'note', note },
    answer: choice(word, ['Sharp', 'Flat', 'Natural'], rng),
    explanation:
      word === 'Natural'
        ? `No ♯ or ♭ in front, so it is a natural note: ${note.name}.`
        : `${note.name}. ${word === 'Sharp' ? '♯ raises the note to the next key on the right.' : '♭ lowers the note to the next key on the left.'}`,
  }
}

const beatsText = (beats: string) =>
  beats === '1' ? '1 beat' : beats === '½' ? '½ a beat' : `${beats} beats`

const RHYTHMS = Object.keys(RHYTHM_INFO) as RhythmSymbol[]

function rhythmQuestion(rng: Rng): Question {
  const symbol = pick(RHYTHMS, rng)
  const info = RHYTHM_INFO[symbol]
  if (rng() < 0.5) {
    return {
      category: 'rhythm',
      prompt: 'What is this called?',
      visual: { kind: 'rhythm', symbol },
      answer: choice(
        info.name,
        shuffle(
          RHYTHMS.map((s) => RHYTHM_INFO[s].name),
          rng,
        ).slice(0, 5),
        rng,
      ),
      explanation: `${info.name}: ${beatsText(info.beats)}.`,
    }
  }
  const beats = ['4', '2', '1', '½']
  return {
    category: 'rhythm',
    prompt: 'How many beats does this last (in 4/4)?',
    visual: { kind: 'rhythm', symbol },
    answer: choice(info.beats, beats, rng),
    explanation: `${info.name}: ${beatsText(info.beats)}.`,
  }
}

function tempoQuestion(rng: Rng): Question {
  const bpm = 60 + 5 * Math.floor(rng() * 15) // 60..130
  if (rng() < 0.5) {
    const word = bpm < 80 ? 'Slow' : bpm <= 110 ? 'Medium' : 'Fast'
    return {
      category: 'tempo',
      prompt: 'Listen to the beat. How fast is it?',
      visual: { kind: 'clicks', bpm },
      answer: {
        type: 'choice',
        choices: ['Slow (under 80)', 'Medium (80–110)', 'Fast (over 110)'],
        correct: ['Slow', 'Medium', 'Fast'].indexOf(word),
      },
      explanation: `That was ${bpm} BPM, so ${word.toLowerCase()}. BPM means beats per minute.`,
    }
  }
  const options = [bpm * 0.65, bpm * 0.8, bpm * 1.25, bpm * 1.5]
    .map((v) => Math.round(v / 5) * 5)
    .filter((v) => v >= 40 && v <= 200 && v !== bpm)
  const wrong = shuffle(options, rng)
    .slice(0, 3)
    .map((v) => `${v} BPM`)
  const answer = choice(`${bpm} BPM`, wrong, rng)
  if (answer.type === 'choice') {
    // Show the speeds from slow to fast so the answer is not a shuffle puzzle.
    const sorted = [...answer.choices].sort((a, b) => parseInt(a) - parseInt(b))
    answer.choices = sorted
    answer.correct = sorted.indexOf(`${bpm} BPM`)
  }
  return {
    category: 'tempo',
    prompt: 'Listen to the beat. What BPM is it?',
    visual: { kind: 'clicks', bpm },
    answer,
    explanation: `That was ${bpm} BPM. A tip: 60 BPM is one beat per second.`,
  }
}

const KEY_NAMES: { label: string; pc: number; hint: string }[] = [
  { label: 'C', pc: 0, hint: 'the white key just left of a group of two black keys' },
  { label: 'D', pc: 2, hint: 'the white key between the two black keys of a pair' },
  { label: 'E', pc: 4, hint: 'the white key just right of a group of two black keys' },
  { label: 'F', pc: 5, hint: 'the white key just left of a group of three black keys' },
  { label: 'G', pc: 7, hint: 'the white key between the first two black keys of a group of three' },
  { label: 'A', pc: 9, hint: 'the white key between the last two black keys of a group of three' },
  { label: 'B', pc: 11, hint: 'the white key just right of a group of three black keys' },
  { label: 'C♯ / D♭', pc: 1, hint: 'the first black key of a group of two' },
  { label: 'F♯ / G♭', pc: 6, hint: 'the first black key of a group of three' },
  { label: 'B♭ / A♯', pc: 10, hint: 'the last black key of a group of three' },
]

function keysQuestion(rng: Rng): Question {
  const key = pick(KEY_NAMES, rng)
  return {
    category: 'keys',
    prompt: `Press ${key.label} on the keyboard`,
    visual: { kind: 'none' },
    answer: { type: 'play', pcs: [key.pc], label: key.label },
    explanation: `${key.label} is ${key.hint}. Any octave counts.`,
  }
}

const TRIADS: ChordQuality[] = ['maj', 'min', 'dim', 'aug']

function chordsQuestion(rng: Rng): Question {
  const root = pick(ROOTS, rng)
  const quality = pick(TRIADS, rng)
  const tones = chordTones(root, quality)
  const noteList = (q: ChordQuality) =>
    chordTones(root, q)
      .map((n) => n.name)
      .join(' ')
  if (rng() < 0.5) {
    return {
      category: 'chords',
      prompt: `Play a ${chordName(root, quality)} chord`,
      visual: { kind: 'none' },
      answer: { type: 'play', pcs: tones.map((n) => n.pc), label: chordName(root, quality) },
      explanation: `${chordName(root, quality)} = ${noteList(quality)}.`,
    }
  }
  return {
    category: 'chords',
    prompt: `Which notes make a ${chordName(root, quality)} chord?`,
    visual: { kind: 'none' },
    answer: choice(noteList(quality), TRIADS.filter((q) => q !== quality).map(noteList), rng),
    explanation: `${chordName(root, quality)} = ${noteList(quality)}.`,
  }
}

const QUIZ_SCALES: ScaleType[] = ['major', 'naturalMinor']
const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th']

function scalesQuestion(rng: Rng): Question {
  const root = pick(ROOTS, rng)
  const type = pick(QUIZ_SCALES, rng)
  const tones = scaleTones(root, type)
  const names = tones.map((t) => t.name)
  const label = `${root.name} ${SCALES[type].label.toLowerCase()}`
  if (rng() < 0.5) {
    const i = 1 + Math.floor(rng() * 6) // skip the root: that's too easy
    const wrong = shuffle(
      names.filter((_, j) => j !== i),
      rng,
    ).slice(0, 3)
    return {
      category: 'scales',
      prompt: `What is the ${ORDINALS[i]} note of the ${label} scale?`,
      visual: { kind: 'none' },
      answer: choice(names[i], wrong, rng),
      explanation: `${label}: ${names.join(' ')}.`,
    }
  }
  const pcs = new Set(tones.map((t) => t.pc))
  const outside = ROOTS.filter((r) => !pcs.has(r.pc)).map((r) => r.name)
  const odd = pick(outside, rng)
  return {
    category: 'scales',
    prompt: `Which note is NOT in the ${label} scale?`,
    visual: { kind: 'none' },
    answer: choice(odd, shuffle(names, rng).slice(0, 3), rng),
    explanation: `${label}: ${names.join(' ')}. ${odd} is not in it.`,
  }
}

const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
const midiName = (n: number) => NOTE_NAMES[n % 12] + (Math.floor(n / 12) - 1)

function earQuestion(rng: Rng): Question {
  const kind = Math.floor(rng() * 3)
  if (kind === 0) {
    const first = 55 + Math.floor(rng() * 18)
    const diff = (1 + Math.floor(rng() * 9)) * (rng() < 0.5 ? 1 : -1)
    const second = first + diff
    const higher = diff > 0
    return {
      category: 'ear',
      prompt: 'Two notes. Is the second one higher or lower?',
      visual: {
        kind: 'sound',
        notes: [
          { midi: first, at: 0 },
          { midi: second, at: 800 },
        ],
      },
      answer: choice(higher ? 'Higher' : 'Lower', ['Higher', 'Lower'], rng),
      explanation: `${midiName(first)} then ${midiName(second)}: the second note was ${higher ? 'higher' : 'lower'}.`,
    }
  }
  if (kind === 1) {
    const root = pick(ROOTS, rng)
    const quality = pick(['maj', 'min'] as const, rng)
    const major = quality === 'maj'
    return {
      category: 'ear',
      prompt: 'Does this chord sound major or minor?',
      visual: {
        kind: 'sound',
        notes: chordMidi(root, quality, 0, 4).map((midi) => ({ midi, at: 0 })),
      },
      answer: choice(
        major ? 'Major (bright)' : 'Minor (sad)',
        ['Major (bright)', 'Minor (sad)'],
        rng,
      ),
      explanation: `${chordName(root, quality)}. Major sounds bright, minor sounds darker and sadder.`,
    }
  }
  const first = 55 + Math.floor(rng() * 14)
  const step = rng() < 0.5
  const gap = step ? 1 + Math.floor(rng() * 2) : 5 + Math.floor(rng() * 5)
  const second = rng() < 0.5 ? first + gap : first - gap
  return {
    category: 'ear',
    prompt: 'Two notes. Are they neighbours (a step) or far apart (a leap)?',
    visual: {
      kind: 'sound',
      notes: [
        { midi: first, at: 0 },
        { midi: second, at: 800 },
      ],
    },
    answer: choice(
      step ? 'Step (neighbours)' : 'Leap (far apart)',
      ['Step (neighbours)', 'Leap (far apart)'],
      rng,
    ),
    explanation: `${midiName(first)} and ${midiName(second)} are ${gap} semitones apart: ${step ? 'a step' : 'a leap'}.`,
  }
}

function tapTempoQuestion(rng: Rng): Question {
  const bpm = 60 + 5 * Math.floor(rng() * 13) // 60..120
  return {
    category: 'taptempo',
    prompt: 'Listen to the beat, then tap 5 times at the same speed',
    visual: { kind: 'clicks', bpm },
    answer: { type: 'tap', bpm },
    explanation: `The beat was ${bpm} BPM. Within about 12% counts as right.`,
  }
}

// ---- Beat making ----
const DRUMS: { track: TrackId; name: string; tell: string }[] = [
  { track: 'kick', name: 'Kick', tell: 'a deep, low thump' },
  { track: 'snare', name: 'Snare', tell: 'a sharp crack with a noisy rattle' },
  { track: 'clap', name: 'Clap', tell: 'a few quick bursts of noise' },
  { track: 'hat', name: 'Closed hi-hat', tell: 'a short, bright tick' },
  { track: 'open', name: 'Open hi-hat', tell: 'a bright hiss that rings out' },
  { track: 'rim', name: 'Rim', tell: 'a dry, wooden click' },
]

function drumPattern(
  rows: Partial<Record<TrackId, string>>,
  extra: Partial<Pattern> = {},
): Pattern {
  const all = emptyRows()
  for (const [k, v] of Object.entries(rows)) all[k as TrackId] = pad(v as string)
  return { bpm: 90, swing: 50, steps: 16, bassNote: 29, rows: all, ...extra }
}

function drumSoundQuestion(rng: Rng): Question {
  const drum = pick(DRUMS, rng)
  const wrong = shuffle(
    DRUMS.filter((d) => d !== drum),
    rng,
  ).map((d) => d.name)
  return {
    category: 'drumsound',
    prompt: 'Which drum is this?',
    visual: {
      kind: 'drums',
      pattern: drumPattern({ [drum.track]: 'x.x.' }, { bpm: 70, steps: 4 }),
      loops: 1,
    },
    answer: choice(drum.name, wrong, rng),
    explanation: `${drum.name}: ${drum.tell}.`,
  }
}

const STYLES = [
  {
    preset: 'boom-bap',
    name: 'Boom bap',
    tell: 'Medium-slow tempo, a kick and snare backbeat, a lazy swung feel.',
  },
  {
    preset: 'trap',
    name: 'Trap',
    tell: 'Fast hi-hats, but the snare only hits once per bar, so it feels half as fast.',
  },
  {
    preset: 'house',
    name: 'House',
    tell: 'A kick on every beat ("four on the floor") with hats between the kicks.',
  },
  {
    preset: 'slow-pulse',
    name: 'Ambient',
    tell: 'Very slow and sparse, with soft hits and a lot of space.',
  },
]

function groovesQuestion(rng: Rng): Question {
  if (rng() < 0.5) {
    const style = pick(STYLES, rng)
    return {
      category: 'groove',
      prompt: 'Which style is this beat?',
      visual: { kind: 'drums', pattern: getPreset(style.preset)!.pattern, loops: 2 },
      answer: choice(
        style.name,
        STYLES.map((s) => s.name),
        rng,
      ),
      explanation: `${style.name}. ${style.tell}`,
    }
  }
  const swung = rng() < 0.5
  return {
    category: 'groove',
    prompt: 'Are these hi-hats straight or swung?',
    visual: {
      kind: 'drums',
      pattern: drumPattern(
        {
          hat: 'xoxoxoxoxoxoxoxo',
          snare: '....x.......x...',
          kick: 'x.......x.......',
        },
        { bpm: 80, swing: swung ? 62 : 50 },
      ),
      loops: 2,
    },
    answer: choice(swung ? 'Swung' : 'Straight', ['Straight', 'Swung'], rng),
    explanation: swung
      ? 'Swung: every second hat lands a little late, which gives a bouncy, rolling feel.'
      : 'Straight: the hats are perfectly even, like a metronome.',
  }
}

const EIGHTHS = ['1', '&', '2', '&', '3', '&', '4', '&']

function rebuildQuestion(rng: Rng): Question {
  const snare = Array(8).fill('.')
  snare[2] = snare[6] = 'x'
  const kick = Array(8).fill('.')
  kick[0] = 'x'
  const extras = shuffle([3, 4, 5, 7], rng).slice(0, 1 + Math.floor(rng() * 2))
  for (const i of extras) kick[i] = 'x'
  const rows = { hat: 'xxxxxxxx', snare: snare.join(''), kick: kick.join('') }
  // Half the time the snare is given and only the kick is missing.
  const lockSnare = rng() < 0.5
  return {
    category: 'rebuild',
    prompt: lockSnare ? 'Find the kick pattern' : 'Rebuild the kick and snare',
    visual: {
      kind: 'drums',
      pattern: drumPattern(rows, { bpm: 80, steps: 8 }),
      loops: 2,
      stepBeats: 0.5,
    },
    answer: {
      type: 'grid',
      steps: 8,
      rows: [
        { track: 'hat', label: 'Hat', target: rows.hat, locked: true },
        { track: 'snare', label: 'Snare', target: rows.snare, locked: lockSnare },
        { track: 'kick', label: 'Kick', target: rows.kick, locked: false },
      ],
    },
    explanation: `Steps are 8th notes (${EIGHTHS.join(' ')}). Snare: ${hits(rows.snare)}. Kick: ${hits(rows.kick)}.`,
  }
}

const hits = (row: string) =>
  row
    .split('')
    .flatMap((c, i) => (c === 'x' ? [EIGHTHS[i]] : []))
    .join(', ')

const GENERATORS: Record<Category, (rng: Rng) => Question> = {
  notes: notesQuestion,
  clef: clefQuestion,
  accidentals: accidentalQuestion,
  rhythm: rhythmQuestion,
  tempo: tempoQuestion,
  keys: keysQuestion,
  chords: chordsQuestion,
  scales: scalesQuestion,
  ear: earQuestion,
  taptempo: tapTempoQuestion,
  drumsound: drumSoundQuestion,
  groove: groovesQuestion,
  rebuild: rebuildQuestion,
}

/** A random question from one of the enabled categories, avoiding `previous` category if possible. */
export function makeQuestion(
  categories: readonly Category[],
  rng: Rng = Math.random,
  previous?: Category,
): Question {
  const options = categories.length > 1 ? categories.filter((c) => c !== previous) : categories
  return GENERATORS[pick(options, rng)](rng)
}
