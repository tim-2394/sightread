import { describe, expect, test } from 'bun:test'
import { CATEGORIES, makeQuestion } from './questions'

// Small seeded RNG so failures are reproducible.
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('quiz questions', () => {
  for (const { id } of CATEGORIES) {
    test(`${id}: every question is well formed`, () => {
      const rng = mulberry32(42)
      for (let i = 0; i < 300; i++) {
        const q = makeQuestion([id], rng)
        expect(q.category).toBe(id)
        expect(q.prompt.length).toBeGreaterThan(0)
        expect(q.explanation.length).toBeGreaterThan(0)
        if (q.answer.type === 'choice') {
          const { choices, correct } = q.answer
          expect(choices.length).toBeGreaterThanOrEqual(2)
          expect(new Set(choices).size).toBe(choices.length)
          expect(correct).toBeGreaterThanOrEqual(0)
          expect(correct).toBeLessThan(choices.length)
        } else if (q.answer.type === 'grid') {
          const editable = q.answer.rows.filter((r) => !r.locked)
          expect(editable.length).toBeGreaterThan(0)
          for (const r of q.answer.rows) expect(r.target.length).toBe(q.answer.steps)
          for (const r of editable) expect(r.target).toContain('x')
        } else if (q.answer.type === 'play') {
          expect(q.answer.pcs.length).toBeGreaterThan(0)
        } else {
          expect(q.answer.bpm).toBeGreaterThan(0)
        }
      }
    })
  }

  test('drum questions have something to hear', () => {
    const rng = mulberry32(3)
    for (const id of ['drumsound', 'groove', 'rebuild'] as const) {
      for (let i = 0; i < 100; i++) {
        const { visual } = makeQuestion([id], rng)
        if (visual.kind !== 'drums') throw new Error('expected drums')
        const { steps, rows } = visual.pattern
        const audible = Object.values(rows).some((r) => /[xo]/.test(r.slice(0, steps)))
        expect(audible).toBe(true)
      }
    }
  })

  test('does not repeat a category back to back when several are enabled', () => {
    const rng = mulberry32(7)
    let prev = makeQuestion(['notes', 'clef'], rng).category
    for (let i = 0; i < 100; i++) {
      const next = makeQuestion(['notes', 'clef'], rng, prev).category
      expect(next).not.toBe(prev)
      prev = next
    }
  })
})
