import { describe, expect, it } from 'bun:test'
import {
  gameReducer,
  IDLE_STATE,
  isCorrect,
  pickTarget,
  START_LIVES,
  TARGETS,
  timeFor,
  type GameState,
} from './game'

const rng = () => 0
const start = (level: 'keys' | 'letters' | 'staff' = 'keys') =>
  gameReducer(IDLE_STATE, { type: 'start', level, now: 0, rng })

describe('sprint targets', () => {
  it('only uses white keys, treble from middle C', () => {
    for (const n of TARGETS) {
      expect([0, 2, 4, 5, 7, 9, 11]).toContain(n.midi % 12)
      expect(n.clef).toBe(n.midi >= 60 ? 'treble' : 'bass')
    }
    expect(TARGETS.find((n) => n.midi === 60)?.name).toBe('C4')
  })

  it('never repeats the previous target', () => {
    const prev = TARGETS[0]
    expect(pickTarget(rng, prev).midi).not.toBe(prev.midi)
  })

  it('accepts any octave on the letter level only', () => {
    const c4 = TARGETS.find((n) => n.midi === 60)!
    expect(isCorrect('letters', c4, 72)).toBe(true)
    expect(isCorrect('keys', c4, 72)).toBe(false)
    expect(isCorrect('staff', c4, 60)).toBe(true)
  })
})

describe('sprint timer', () => {
  it('speeds up but never below the floor', () => {
    expect(timeFor('keys', 0)).toBe(5)
    expect(timeFor('keys', 10)).toBeLessThan(5)
    expect(timeFor('keys', 1000)).toBe(2)
  })
})

describe('sprint reducer', () => {
  it('starts with three lives', () => {
    const s = start()
    expect(s.phase).toBe('playing')
    expect(s.lives).toBe(START_LIVES)
    expect(s.deadline).toBe(5000)
  })

  it('scores a correct press and moves on', () => {
    const s = start()
    const next = gameReducer(s, { type: 'press', midi: s.target.midi, now: 1000, rng })
    expect(next.score).toBe(1)
    expect(next.streak).toBe(1)
    expect(next.target.midi).not.toBe(s.target.midi)
    expect(next.deadline).toBeGreaterThan(1000)
  })

  it('costs a life on a wrong key and locks input until resume', () => {
    const s = start()
    const wrong = gameReducer(s, { type: 'press', midi: s.target.midi + 1, now: 100, rng })
    expect(wrong.lives).toBe(START_LIVES - 1)
    expect(wrong.feedback).toEqual({ kind: 'wrong', pressed: s.target.midi + 1 })
    expect(gameReducer(wrong, { type: 'press', midi: s.target.midi, now: 200, rng })).toBe(wrong)
    const resumed = gameReducer(wrong, { type: 'resume', now: 1000, rng })
    expect(resumed.feedback).toBeNull()
    expect(resumed.target.midi).not.toBe(s.target.midi)
  })

  it('costs a life when time runs out, but not early', () => {
    const s = start()
    expect(gameReducer(s, { type: 'timeout', now: 4999 })).toBe(s)
    const out = gameReducer(s, { type: 'timeout', now: 5000 })
    expect(out.lives).toBe(START_LIVES - 1)
    expect(out.feedback).toEqual({ kind: 'timeout' })
  })

  it('ends after the third miss and keeps the best streak', () => {
    let s: GameState = start()
    s = gameReducer(s, { type: 'press', midi: s.target.midi, now: 10, rng })
    s = gameReducer(s, { type: 'press', midi: s.target.midi, now: 20, rng })
    for (let i = 0; i < START_LIVES; i++) {
      s = gameReducer(s, { type: 'press', midi: -1, now: 30, rng })
      s = gameReducer(s, { type: 'resume', now: 40, rng })
    }
    expect(s.phase).toBe('over')
    expect(s.score).toBe(2)
    expect(s.bestStreak).toBe(2)
    expect(s.streak).toBe(0)
  })
})
