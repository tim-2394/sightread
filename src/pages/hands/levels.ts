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

/** Full hand position for a placement illustration, even in three-finger levels. */
export function handPositionPlacements(hand: Hand): Placement[] {
  const hands: SingleHand[] = hand === 'both' ? ['left', 'right'] : [hand]
  return hands.flatMap(fiveFingerPosition)
}

/** Keys to show and press in a fingers level. Empty for find levels. */
export function levelPlacements(level: Level): Placement[] {
  if (level.mode !== 'fingers') return []
  return handPositionPlacements(level.hand).filter(
    (p) => !level.fingers || level.fingers.includes(p.finger),
  )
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
 * Version of the saved progress. Saves with no version were made before the
 * sub-steps existed. From version 2 on, `handsPassed` is the full list of
 * passed ids, and it is read as is.
 */
export const PROGRESS_VERSION = 2

/**
 * New sub-steps that each pre-sub-step level really covers. The sub-step is the
 * same hand with fewer fingers, so passing the full level shows it is done.
 * Find the key covers no finger step.
 */
const LEGACY_COVERS = new Map<string, readonly string[]>([
  ['right-help', ['right-3-help']],
  ['right', ['right-3-help']],
  ['left-help', ['left-3-help']],
  ['left', ['left-3-help']],
])

/** A hand counts as done when its help or no-help level was passed. */
function handDone(legacy: ReadonlySet<string>, hand: 'right' | 'left'): boolean {
  return legacy.has(`${hand}-help`) || legacy.has(hand)
}

/**
 * New sub-steps that a set of pre-sub-step ids really covers. The mixed steps
 * combine both hands, so they count only once each hand is done.
 */
function impliedBy(legacy: ReadonlySet<string>): Set<string> {
  const implied = new Set<string>()
  for (const id of legacy) for (const n of LEGACY_COVERS.get(id) ?? []) implied.add(n)
  if (handDone(legacy, 'right') && handDone(legacy, 'left')) implied.add('both-help')
  if (legacy.has('right') && legacy.has('left')) implied.add('both')
  return implied
}

function readIds(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
}

/**
 * Pre-sub-step saves: keep every saved id and add only the new steps they
 * really cover. Unknown ids are kept. Pure.
 */
export function migrateLegacyPassed(stored: unknown): string[] {
  const legacy = new Set(readIds(stored))
  const added = [...impliedBy(legacy)].filter((id) => !legacy.has(id))
  return [...legacy, ...added]
}

/**
 * What the page uses, and whether the saved data must be written back once.
 * Only saves with no version are migrated. A fresh user has no saved list, so
 * nothing is implied for them, and later saves are read as they are.
 */
export function readProgress(
  stored: unknown,
  version: unknown,
): { passed: string[]; needsSave: boolean } {
  if (version === PROGRESS_VERSION) return { passed: readIds(stored), needsSave: false }
  return { passed: migrateLegacyPassed(stored), needsSave: true }
}
