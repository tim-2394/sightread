import { describe, expect, test } from 'bun:test'
import {
  firstUnpassed,
  FROM,
  handPositionPlacements,
  levelFor,
  levelPlacements,
  LEVELS,
  migrateLegacyPassed,
  nextTarget,
  PROGRESS_VERSION,
  readProgress,
  TO,
} from './levels'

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

const ids = LEVELS.map((l) => l.id)
const indexOf = (id: string) => ids.indexOf(id)

/** Every level as it was before the sub-steps were added. */
const LEGACY_ORDER = ['right-help', 'right', 'left-help', 'left', 'find-help', 'find']

describe('level list', () => {
  test('ids are unique and kebab-case', () => {
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z0-9]+)*$/)
  })

  test('legacy ids still exist', () => {
    for (const id of LEGACY_ORDER) expect(indexOf(id)).toBeGreaterThanOrEqual(0)
  })

  test('each hand gets a three-finger step before its full five-finger step', () => {
    expect(indexOf('right-3-help')).toBeLessThan(indexOf('right-help'))
    expect(indexOf('left-3-help')).toBeLessThan(indexOf('left-help'))
  })

  test('the mixed step comes before help is removed', () => {
    const firstNoHelp = LEVELS.findIndex((l) => !l.help && l.mode === 'fingers')
    expect(indexOf('both-help')).toBeLessThan(firstNoHelp)
    expect(indexOf('both-help')).toBeGreaterThan(indexOf('right-help'))
    expect(indexOf('both-help')).toBeGreaterThan(indexOf('left-help'))
  })

  test('find the key comes last', () => {
    expect(indexOf('find-help')).toBeGreaterThan(indexOf('both'))
    expect(ids[ids.length - 1]).toBe('find')
  })

  test('sub-steps use only fingers 1 to 5 and only in fingers mode', () => {
    for (const l of LEVELS) {
      if (!l.fingers) continue
      expect(l.mode).toBe('fingers')
      expect(l.fingers.length).toBeGreaterThan(0)
      for (const f of l.fingers) expect(f >= 1 && f <= 5).toBe(true)
    }
  })
})

describe('levelPlacements', () => {
  test('hand illustrations keep the full five-finger position in a three-finger level', () => {
    expect(
      handPositionPlacements(LEVELS[indexOf('right-3-help')].hand).map((p) => p.finger),
    ).toEqual([1, 2, 3, 4, 5])
  })

  test('right hand, three fingers, C4 to E4', () => {
    const p = levelPlacements(LEVELS[indexOf('right-3-help')])
    expect(p.map((x) => [x.note, x.finger])).toEqual([
      [60, 1],
      [62, 2],
      [64, 3],
    ])
  })

  test('left hand, three fingers, G3 to E3', () => {
    const p = levelPlacements(LEVELS[indexOf('left-3-help')])
    expect(p.map((x) => [x.note, x.finger])).toEqual([
      [52, 3],
      [53, 2],
      [55, 1],
    ])
  })

  test('right hand full position: C4 to G4 with fingers 1 to 5', () => {
    const p = levelPlacements(LEVELS[indexOf('right-help')])
    expect(p.map((x) => [x.note, x.finger])).toEqual([
      [60, 1],
      [62, 2],
      [64, 3],
      [65, 4],
      [67, 5],
    ])
  })

  test('left hand full position: pinky on C3', () => {
    const p = levelPlacements(LEVELS[indexOf('left-help')])
    expect(p.map((x) => [x.note, x.finger])).toEqual([
      [48, 5],
      [50, 4],
      [52, 3],
      [53, 2],
      [55, 1],
    ])
  })

  test('both hands combines both positions without repeating a key', () => {
    const p = levelPlacements(LEVELS[indexOf('both-help')])
    expect(p).toHaveLength(10)
    expect(new Set(p.map((x) => x.note)).size).toBe(10)
    expect(p.filter((x) => x.hand === 'left')).toHaveLength(5)
    expect(p.filter((x) => x.hand === 'right')).toHaveLength(5)
  })

  test('find levels have no placements', () => {
    expect(levelPlacements(LEVELS[indexOf('find')])).toEqual([])
  })
})

describe('nextTarget', () => {
  test('fingers levels only pick keys from their placements', () => {
    const rng = mulberry32(1)
    const allowed = new Set(levelPlacements(LEVELS[indexOf('right-3-help')]).map((p) => p.note))
    for (let i = 0; i < 200; i++) {
      expect(allowed.has(nextTarget(LEVELS[indexOf('right-3-help')], rng))).toBe(true)
    }
  })

  test('both hands can pick from either hand', () => {
    const rng = mulberry32(2)
    const seen = new Set<number>()
    for (let i = 0; i < 500; i++) seen.add(nextTarget(LEVELS[indexOf('both-help')], rng))
    expect([...seen].some((n) => n < 60)).toBe(true)
    expect([...seen].some((n) => n >= 60)).toBe(true)
  })

  test('find the key picks white keys between C3 and B4', () => {
    const rng = mulberry32(3)
    for (let i = 0; i < 300; i++) {
      const n = nextTarget(LEVELS[indexOf('find')], rng)
      expect(n).toBeGreaterThanOrEqual(FROM)
      expect(n).toBeLessThanOrEqual(TO)
      expect([1, 3, 6, 8, 10]).not.toContain(n % 12)
    }
  })
})

describe('levelFor', () => {
  test('resolves every dropdown combination to a full level', () => {
    expect(levelFor('fingers', 'right', true).id).toBe('right-help')
    expect(levelFor('fingers', 'right', false).id).toBe('right')
    expect(levelFor('fingers', 'left', true).id).toBe('left-help')
    expect(levelFor('fingers', 'left', false).id).toBe('left')
    expect(levelFor('fingers', 'both', true).id).toBe('both-help')
    expect(levelFor('fingers', 'both', false).id).toBe('both')
    expect(levelFor('find', 'right', true).id).toBe('find-help')
    expect(levelFor('find', 'right', false).id).toBe('find')
  })
})

describe('fresh users', () => {
  test('no saved progress and no version: nothing passed, and the version is written', () => {
    expect(readProgress(null, undefined)).toEqual({ passed: [], needsSave: true })
    expect(readProgress(null, 0)).toEqual({ passed: [], needsSave: true })
  })

  test('passing a sub-step does not mark the earlier sub-steps as passed', () => {
    const saved = ['left-3-help']
    expect(readProgress(saved, PROGRESS_VERSION)).toEqual({ passed: saved, needsSave: false })
    expect(firstUnpassed(readProgress(saved, PROGRESS_VERSION).passed).id).toBe('right-3-help')
  })

  test('passing a later level directly does not mark earlier sub-steps as passed', () => {
    for (const id of ['both-help', 'both', 'find', 'find-help']) {
      const { passed } = readProgress([id], PROGRESS_VERSION)
      expect(passed).toEqual([id])
    }
  })

  test('new sub-step ids imply nothing, even in a save with no version', () => {
    expect(readProgress(['left-3-help'], undefined).passed).toEqual(['left-3-help'])
    expect(readProgress(['both-help'], undefined).passed).toEqual(['both-help'])
  })
})

describe('saved progress from before sub-steps', () => {
  test('empty and invalid saves give nothing passed', () => {
    expect(readProgress([], undefined).passed).toEqual([])
    expect(readProgress('right-help', undefined).passed).toEqual([])
    expect(readProgress({ 'right-help': true }, undefined).passed).toEqual([])
    expect(readProgress(null, undefined).passed).toEqual([])
  })

  test('ignores non-string entries', () => {
    expect(readProgress(['right-help', 3, null], undefined).passed).toContain('right-help')
  })

  test('keeps every saved id, including unknown ones', () => {
    const saved = ['left-help', 'find', 'some-removed-level']
    const { passed } = readProgress(saved, undefined)
    for (const id of saved) expect(passed).toContain(id)
  })

  test('a passed five-finger level passes the three-finger step for that hand', () => {
    const { passed } = readProgress(['right-help'], undefined)
    expect(passed).toContain('right-3-help')
    expect(passed).toContain('right-help')
    expect(passed).not.toContain('left-3-help')
    expect(passed).not.toContain('left-help')
    expect(passed).not.toContain('both-help')
  })

  test('a passed no-help hand level also passes that hand three-finger step', () => {
    const { passed } = readProgress(['left'], undefined)
    expect(passed).toContain('left-3-help')
    expect(passed).not.toContain('left-help')
    expect(passed).not.toContain('right-3-help')
    expect(passed).not.toContain('both-help')
  })

  test('both-help is implied only when both hands are done', () => {
    expect(readProgress(['right-help', 'left-help'], undefined).passed).toContain('both-help')
    expect(readProgress(['right', 'left'], undefined).passed).toContain('both-help')
    expect(readProgress(['right', 'left'], undefined).passed).toContain('both')
    expect(readProgress(['right-help'], undefined).passed).not.toContain('both-help')
    expect(readProgress(['right-help'], undefined).passed).not.toContain('both')
  })

  test('find the key implies no finger sub-step', () => {
    expect(readProgress(['find'], undefined).passed).toEqual(['find'])
    expect(readProgress(['find-help'], undefined).passed).toEqual(['find-help'])
  })

  test('a user who passed everything from before gets every new step too', () => {
    const { passed } = readProgress(LEGACY_ORDER, undefined)
    for (const id of ids) expect(passed).toContain(id)
  })

  test('migration runs once: the written save is read as is afterwards', () => {
    const first = readProgress(['right-help', 'left-help'], undefined)
    expect(first.needsSave).toBe(true)
    const later = readProgress(first.passed, PROGRESS_VERSION)
    expect(later).toEqual({ passed: first.passed, needsSave: false })
  })

  test('migration is idempotent on its own output', () => {
    for (const saved of [['right-help'], ['left'], ['find'], ['right', 'left'], []]) {
      const once = migrateLegacyPassed(saved)
      expect(new Set(migrateLegacyPassed(once))).toEqual(new Set(once))
    }
  })

  test('a user who passed the old levels resumes at the first level they did not pass', () => {
    // Passed right-help and left-help under the old list.
    const { passed } = readProgress(['right-help', 'left-help'], undefined)
    expect(firstUnpassed(passed).id).toBe('right')
  })

  test('a user who passed only find the key starts at the first sub-step', () => {
    expect(firstUnpassed(readProgress(['find'], undefined).passed).id).toBe('right-3-help')
  })

  test('a user who passed everything starts at the first level again', () => {
    const { passed } = readProgress(LEGACY_ORDER, undefined)
    expect(firstUnpassed(passed).id).toBe(LEVELS[0].id)
  })
})
