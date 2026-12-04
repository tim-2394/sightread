import type { KEY_SIGNATURE } from '@/features/theory'
import type { Clef } from '@/types'

export type Accidental = 'sharp' | 'flat'

/** One note shown on the staff. */
export type NoteQuestion = {
  midi: number
  clef: Clef
  /** Key signature used only to pick the right staff position for the spelling. */
  keySig: KEY_SIGNATURE
  accidental?: Accidental
  /** Display name, e.g. "F♯4". */
  name: string
}

export type RhythmSymbol =
  | 'whole'
  | 'half'
  | 'quarter'
  | 'eighth'
  | 'restWhole'
  | 'restHalf'
  | 'restQuarter'
  | 'rest8th'

export const RHYTHM_INFO: Record<RhythmSymbol, { name: string; beats: string }> = {
  whole: { name: 'Whole note', beats: '4' },
  half: { name: 'Half note', beats: '2' },
  quarter: { name: 'Quarter note', beats: '1' },
  eighth: { name: 'Eighth note', beats: '½' },
  restWhole: { name: 'Whole rest', beats: '4' },
  restHalf: { name: 'Half rest', beats: '2' },
  restQuarter: { name: 'Quarter rest', beats: '1' },
  rest8th: { name: 'Eighth rest', beats: '½' },
}

type LessonBase = {
  id: string
  title: string
  blurb: string
  body: string[]
  mnemonic?: string
}

export type NoteLesson = LessonBase & {
  kind: 'notes'
  clef: Clef
  /** Notes drawn (and labelled) in the explanation. */
  demo: NoteQuestion[]
  /** Notes the quiz draws from. */
  pool: NoteQuestion[]
  accidentals?: boolean
}

export type RhythmLesson = LessonBase & {
  kind: 'rhythm'
  demo: RhythmSymbol[]
  pool: RhythmSymbol[]
}

export type Lesson = NoteLesson | RhythmLesson

const PITCH_CLASS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** q('treble', 'F#4') -> note question. Use "b" for flat. */
function q(clef: Clef, spelled: string): NoteQuestion {
  const m = /^([A-G])(#|b)?(\d)$/.exec(spelled)
  if (!m) throw new Error(`bad note ${spelled}`)
  const [, letter, acc, oct] = m
  const delta = acc === '#' ? 1 : acc === 'b' ? -1 : 0
  return {
    clef,
    midi: 12 * (+oct + 1) + PITCH_CLASS[letter] + delta,
    keySig: acc === 'b' ? 'Ab' : 'C',
    accidental: acc === '#' ? 'sharp' : acc === 'b' ? 'flat' : undefined,
    name: letter + (acc === '#' ? '♯' : acc === 'b' ? '♭' : '') + oct,
  }
}

const qs = (clef: Clef, names: string[]) => names.map((n) => q(clef, n))

export const LESSONS: Lesson[] = [
  {
    id: 'treble-lines',
    kind: 'notes',
    title: 'Treble clef: the lines',
    blurb: 'The five lines of the right-hand staff',
    clef: 'treble',
    body: [
      'Music is written on a staff: five lines, counted from the bottom up. Each line (and each gap between lines) is one letter name.',
      'The treble clef curls around the second line. That line is G, the G above middle C. It is mostly used for the right hand.',
      'Start with the lines only, from bottom to top: E G B D F.',
    ],
    mnemonic: 'Every Good Boy Does Fine',
    demo: qs('treble', ['E4', 'G4', 'B4', 'D5', 'F5']),
    pool: qs('treble', ['E4', 'G4', 'B4', 'D5', 'F5']),
  },
  {
    id: 'treble-spaces',
    kind: 'notes',
    title: 'Treble clef: the spaces',
    blurb: 'The four gaps between the lines',
    clef: 'treble',
    body: [
      'The spaces between the lines also have letters. From bottom to top they spell a word: F A C E.',
      'Notes sitting on a line have the line going through them. Notes in a space float between two lines.',
    ],
    mnemonic: 'FACE',
    demo: qs('treble', ['F4', 'A4', 'C5', 'E5']),
    pool: qs('treble', ['F4', 'A4', 'C5', 'E5']),
  },
  {
    id: 'treble-all',
    kind: 'notes',
    title: 'Treble clef: everything',
    blurb: 'Lines and spaces together',
    clef: 'treble',
    body: [
      'Now put it together. Going up one step always moves from a line to the next space, then the next line, and so on. The letters just run through the alphabet: E F G A B C D E F.',
      'If you forget a note, find a nearby one you know and count steps from it.',
    ],
    demo: qs('treble', ['E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5']),
    pool: qs('treble', ['E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5']),
  },
  {
    id: 'bass-lines',
    kind: 'notes',
    title: 'Bass clef: the lines',
    blurb: 'The left-hand staff',
    clef: 'bass',
    body: [
      'The bass clef is mostly used for the left hand. Its two dots surround the fourth line, which is F, the F below middle C.',
      'The lines from bottom to top are G B D F A.',
    ],
    mnemonic: 'Good Boys Do Fine Always',
    demo: qs('bass', ['G2', 'B2', 'D3', 'F3', 'A3']),
    pool: qs('bass', ['G2', 'B2', 'D3', 'F3', 'A3']),
  },
  {
    id: 'bass-spaces',
    kind: 'notes',
    title: 'Bass clef: the spaces',
    blurb: 'The gaps in the left-hand staff',
    clef: 'bass',
    body: [
      'Same staff, different letters. The spaces from bottom to top are A C E G.',
      'Notice that the same position means a different note than in the treble clef. Always check the clef first.',
    ],
    mnemonic: 'All Cows Eat Grass',
    demo: qs('bass', ['A2', 'C3', 'E3', 'G3']),
    pool: qs('bass', ['A2', 'C3', 'E3', 'G3']),
  },
  {
    id: 'bass-all',
    kind: 'notes',
    title: 'Bass clef: everything',
    blurb: 'Lines and spaces together',
    clef: 'bass',
    body: ['All bass staff notes, from G2 on the bottom line up to A3 on the top line.'],
    demo: qs('bass', ['G2', 'A2', 'B2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3']),
    pool: qs('bass', ['G2', 'A2', 'B2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3']),
  },
  {
    id: 'ledger',
    kind: 'notes',
    title: 'Ledger lines & middle C',
    blurb: 'Notes above and below the staff',
    clef: 'treble',
    body: [
      'When a note is too high or too low for the five lines, short extra lines called ledger lines are added.',
      'Middle C sits on its own ledger line between the two staves: just below the treble staff and just above the bass staff. It is the same key either way.',
      'In this practice the clef changes from question to question, so read it first.',
    ],
    demo: qs('treble', ['A3', 'B3', 'C4', 'D4']),
    pool: [
      ...qs('treble', ['A3', 'B3', 'C4', 'D4', 'G5', 'A5', 'B5', 'C6']),
      ...qs('bass', ['E2', 'F2', 'B3', 'C4', 'D4']),
    ],
  },
  {
    id: 'accidentals',
    kind: 'notes',
    title: 'Sharps & flats',
    blurb: 'The black keys',
    clef: 'treble',
    accidentals: true,
    body: [
      'A sharp (♯) raises a note to the very next key on the right, usually a black key. A flat (♭) lowers it to the next key on the left.',
      'The symbol is written just before the note and applies to that note for the rest of the measure.',
      'Practice: pick the letter, then choose ♯ or ♭ (or neither) before answering.',
    ],
    demo: qs('treble', ['F#4', 'C#5', 'Bb4', 'Eb5']),
    pool: [
      ...qs('treble', ['F#4', 'G#4', 'C#5', 'D#5', 'Ab4', 'Bb4', 'Db5', 'Eb5']),
      ...qs('treble', ['E4', 'G4', 'B4', 'D5']),
    ],
  },
  {
    id: 'rhythm',
    kind: 'rhythm',
    title: 'Note lengths & rests',
    blurb: 'How long to hold each note',
    body: [
      'Shape tells you how long a note lasts. A hollow head with no stem is a whole note. Add a stem and it is a half note. A filled head is a quarter note. Add a flag and it is an eighth note.',
      'Each note has a matching rest, which means silence for the same length.',
      'Counting in 4/4 time (four beats per measure): whole = 4 beats, half = 2, quarter = 1, eighth = half a beat.',
    ],
    demo: ['whole', 'half', 'quarter', 'eighth', 'restWhole', 'restHalf', 'restQuarter', 'rest8th'],
    pool: ['whole', 'half', 'quarter', 'eighth', 'restWhole', 'restHalf', 'restQuarter', 'rest8th'],
  },
]
