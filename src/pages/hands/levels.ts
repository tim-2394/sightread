/** Correct answers in a row needed to pass a level. */
export const GOAL = 10

/** Practice range: C3 to B4. */
export const FROM = 48
export const TO = 71

export type Hand = 'right' | 'left' | 'both'
export type Mode = 'fingers' | 'find'
export type SingleHand = Exclude<Hand, 'both'>

/** A key to press in a fingers level, with the finger that presses it. */
export type Placement = { note: number; finger: number; hand: SingleHand }

export type Level = {
  /** Stored in `handsPassed`. Never change an id, or saved progress is lost. */
  id: string
  name: string
  mode: Mode
  hand: Hand
  help: boolean
  /** Fingers in use, 1 is the thumb. Omitted means all five. */
  fingers?: readonly number[]
}

/**
 * Ids that existed before the sub-steps were added. `migratePassed` only adds
 * the new sub-steps, so these are never marked as passed by migration.
 */
const LEGACY_IDS = ['right-help', 'right', 'left-help', 'left', 'find-help', 'find']

/**
 * Passed in order. Each hand gets an easier three-finger step first, then the
 * mixed step. Help is removed only after the mixed step.
 */
export const LEVELS: readonly Level[] = [
  {
    id: 'right-3-help',
    name: 'Right hand: fingers 1 to 3',
    mode: 'fingers',
    hand: 'right',
    help: true,
    fingers: [1, 2, 3],
  },
  { id: 'right-help', name: 'Right hand', mode: 'fingers', hand: 'right', help: true },
  {
    id: 'left-3-help',
    name: 'Left hand: fingers 1 to 3',
    mode: 'fingers',
    hand: 'left',
    help: true,
    fingers: [1, 2, 3],
  },
  { id: 'left-help', name: 'Left hand', mode: 'fingers', hand: 'left', help: true },
  { id: 'both-help', name: 'Both hands', mode: 'fingers', hand: 'both', help: true },
  { id: 'right', name: 'Right hand, no help', mode: 'fingers', hand: 'right', help: false },
  { id: 'left', name: 'Left hand, no help', mode: 'fingers', hand: 'left', help: false },
  { id: 'both', name: 'Both hands, no help', mode: 'fingers', hand: 'both', help: false },
  { id: 'find-help', name: 'Find the key', mode: 'find', hand: 'right', help: true },
  { id: 'find', name: 'Find the key, no help', mode: 'find', hand: 'right', help: false },
]

/** Five-finger position: right thumb on C4, left pinky on C3. */
function fiveFingerPosition(hand: SingleHand): Placement[] {
  const startC = hand === 'right' ? 60 : 48
  return [0, 2, 4, 5, 7].map((semi, i) => ({
    note: startC + semi,
    finger: hand === 'right' ? i + 1 : 5 - i,
    hand,
  }))
}

/** Keys to show and press in a fingers level. Empty for find levels. */
export function levelPlacements(level: Level): Placement[] {
  if (level.mode !== 'fingers') return []
  const hands: SingleHand[] = level.hand === 'both' ? ['right', 'left'] : [level.hand]
  return hands
    .flatMap(fiveFingerPosition)
    .filter((p) => !level.fingers || level.fingers.includes(p.finger))
}

const WHITE_KEYS = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i).filter(
  (n) => ![1, 3, 6, 8, 10].includes(n % 12),
)

/** Next target note. Fingers levels pick from their placements, find levels from white keys. */
export function nextTarget(level: Level, random: () => number = Math.random): number {
  const pool = level.mode === 'find' ? WHITE_KEYS : levelPlacements(level).map((p) => p.note)
  return pool[Math.floor(random() * pool.length)]
}

/** The full level (all five fingers) for the practice dropdowns and checkbox. */
export function levelFor(mode: Mode, hand: Hand, help: boolean): Level {
  const level = LEVELS.find(
    (l) => !l.fingers && l.mode === mode && l.help === help && (mode === 'find' || l.hand === hand),
  )
  if (!level) throw new Error(`No hands level for ${mode}, ${hand}, help ${help}`)
  return level
}

/** The first level not yet passed, or the first level when all are passed. */
export function firstUnpassed(passed: readonly string[]): Level {
  return LEVELS.find((l) => !passed.includes(l.id)) ?? LEVELS[0]
}

/**
 * Turns the saved `handsPassed` list into the list used now.
 *
 * Saves only ever held level ids, and ids are stable, so old saves still match.
 * Sub-steps were added later, so a user who passed a level already did the
 * easier steps before it. Each new sub-step before the furthest passed level
 * is therefore marked passed. Legacy levels are not added, so the saved
 * progress itself is never changed beyond that.
 *
 * Pure and idempotent. Unknown ids are kept.
 */
export function migratePassed(stored: unknown): string[] {
  const passed = new Set(
    Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [],
  )
  let furthest = -1
  LEVELS.forEach((l, i) => {
    if (passed.has(l.id)) furthest = i
  })
  LEVELS.forEach((l, i) => {
    if (i < furthest && !LEGACY_IDS.includes(l.id)) passed.add(l.id)
  })
  return [...passed]
}
