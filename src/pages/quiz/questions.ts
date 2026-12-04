import {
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

export const CATEGORIES: { id: Category; label: string; blurb: string }[] = [
  { id: 'notes', label: 'Read notes', blurb: 'Name the note on the staff' },
  { id: 'clef', label: 'Clefs', blurb: 'Treble or bass?' },
  { id: 'accidentals', label: 'Sharps & flats', blurb: 'Sharp, flat or natural?' },
  { id: 'rhythm', label: 'Note lengths', blurb: 'Names, beats and rests' },
  { id: 'tempo', label: 'Tempo', blurb: 'Listen and guess the speed' },
  { id: 'keys', label: 'Piano keys', blurb: 'Find a note on the keyboard' },
  { id: 'chords', label: 'Chords', blurb: 'Play or name a chord' },
  { id: 'scales', label: 'Scales', blurb: 'Which note belongs in the scale' },
]

export type Visual =
  | { kind: 'note'; note: NoteQuestion }
  | { kind: 'rhythm'; symbol: RhythmSymbol }
  | { kind: 'clicks'; bpm: number }
  | { kind: 'none' }

export type Answer =
  | { type: 'choice'; choices: string[]; correct: number }
  /** Press the notes on a keyboard. Octave doesn't matter, pitch classes must match exactly. */
  | { type: 'play'; pcs: number[]; label: string }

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

const GENERATORS: Record<Category, (rng: Rng) => Question> = {
  notes: notesQuestion,
  clef: clefQuestion,
  accidentals: accidentalQuestion,
  rhythm: rhythmQuestion,
  tempo: tempoQuestion,
  keys: keysQuestion,
  chords: chordsQuestion,
  scales: scalesQuestion,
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
