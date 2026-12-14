import type { NoteQuestion } from '../learn/lessons'

export type LevelId = 'keys' | 'letters' | 'staff'

export type Level = {
  id: LevelId
  label: string
  blurb: string
  /** Seconds to hit the first target. */
  startSeconds: number
  /** The countdown never gets shorter than this. */
  minSeconds: number
}

export const LEVELS: Level[] = [
  {
    id: 'keys',
    label: 'Easy: find the key',
    blurb: 'The key to press lights up on the keyboard.',
    startSeconds: 5,
    minSeconds: 2,
  },
  {
    id: 'letters',
    label: 'Medium: note names',
    blurb: 'You only see a letter, like F. Any octave counts.',
    startSeconds: 4,
    minSeconds: 2,
  },
  {
    id: 'staff',
    label: 'Hard: read the staff',
    blurb: 'The note is written on a staff. Play the exact pitch.',
    startSeconds: 5,
    minSeconds: 2.5,
  },
]

export const START_LIVES = 3
/** The countdown shrinks by this much for every correct answer. */
const SPEEDUP_PER_POINT = 0.08

/** Keyboard range shown (C3 to B5). */
export const KEY_FROM = 48
export const KEY_TO = 83

export function getLevel(id: LevelId): Level {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0]
}

/** Seconds allowed for the next target, given how many were already hit. */
export function timeFor(level: LevelId, score: number): number {
  const { startSeconds, minSeconds } = getLevel(level)
  return Math.max(minSeconds, startSeconds - score * SPEEDUP_PER_POINT)
}

const WHITE_NAMES: Record<number, string> = {
  0: 'C',
  2: 'D',
  4: 'E',
  5: 'F',
  7: 'G',
  9: 'A',
  11: 'B',
}

/** Every white key in the keyboard range, as a staff-ready note (treble from middle C up). */
export const TARGETS: NoteQuestion[] = (() => {
  const notes: NoteQuestion[] = []
  for (let midi = KEY_FROM; midi <= KEY_TO; midi++) {
    const letter = WHITE_NAMES[midi % 12]
    if (!letter) continue
    notes.push({
      midi,
      clef: midi >= 60 ? 'treble' : 'bass',
      keySig: 'C',
      name: `${letter}${Math.floor(midi / 12) - 1}`,
    })
  }
  return notes
})()

export function letterOf(note: NoteQuestion): string {
  return note.name[0]
}

export type Rng = () => number

export function pickTarget(rng: Rng, previous?: NoteQuestion): NoteQuestion {
  const pool = previous ? TARGETS.filter((n) => n.midi !== previous.midi) : TARGETS
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
}

/** The letter level accepts any octave. The others need the exact key. */
export function isCorrect(level: LevelId, target: NoteQuestion, midi: number): boolean {
  return level === 'letters' ? midi % 12 === target.midi % 12 : midi === target.midi
}

export type Feedback = { kind: 'wrong'; pressed: number } | { kind: 'timeout' }

export type GameState = {
  phase: 'idle' | 'playing' | 'over'
  level: LevelId
  target: NoteQuestion
  lives: number
  score: number
  streak: number
  bestStreak: number
  /** performance.now() value when the countdown runs out. */
  deadline: number
  /** Set while a miss is shown. Input is ignored until `resume`. */
  feedback: Feedback | null
}

export type GameAction =
  | { type: 'start'; level: LevelId; now: number; rng: Rng }
  | { type: 'press'; midi: number; now: number; rng: Rng }
  | { type: 'timeout'; now: number }
  | { type: 'resume'; now: number; rng: Rng }
  | { type: 'reset' }

export const IDLE_STATE: GameState = {
  phase: 'idle',
  level: 'keys',
  target: TARGETS[0],
  lives: START_LIVES,
  score: 0,
  streak: 0,
  bestStreak: 0,
  deadline: 0,
  feedback: null,
}

function miss(state: GameState, feedback: Feedback): GameState {
  const lives = state.lives - 1
  return {
    ...state,
    lives,
    streak: 0,
    feedback,
    phase: lives <= 0 ? 'over' : 'playing',
  }
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'start':
      return {
        ...IDLE_STATE,
        phase: 'playing',
        level: action.level,
        target: pickTarget(action.rng),
        deadline: action.now + timeFor(action.level, 0) * 1000,
      }
    case 'press': {
      if (state.phase !== 'playing' || state.feedback) return state
      if (!isCorrect(state.level, state.target, action.midi)) {
        return miss(state, { kind: 'wrong', pressed: action.midi })
      }
      const score = state.score + 1
      const streak = state.streak + 1
      return {
        ...state,
        score,
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
        target: pickTarget(action.rng, state.target),
        deadline: action.now + timeFor(state.level, score) * 1000,
      }
    }
    case 'timeout':
      if (state.phase !== 'playing' || state.feedback || action.now < state.deadline) return state
      return miss(state, { kind: 'timeout' })
    case 'resume':
      if (state.phase !== 'playing' || !state.feedback) return state
      return {
        ...state,
        feedback: null,
        target: pickTarget(action.rng, state.target),
        deadline: action.now + timeFor(state.level, state.score) * 1000,
      }
    case 'reset':
      return IDLE_STATE
  }
}
