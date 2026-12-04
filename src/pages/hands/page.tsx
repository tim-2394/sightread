import { usePersistedState } from '@/features/persist'
import { useNoteEvents, usePianoSound, useReleaseOnUnmount } from '@/features/practice/hooks'
import { Keyboard } from '@/features/practice/Keyboard'
import {
  buttonClass,
  Field,
  ghostButtonClass,
  Panel,
  PracticeShell,
  selectClass,
  Stats,
} from '@/features/practice/ui'
import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  firstUnpassed,
  FROM,
  GOAL,
  levelFor,
  levelPlacements,
  LEVELS,
  nextTarget,
  PROGRESS_VERSION,
  readProgress,
  TO,
  type Hand,
  type Level,
  type Mode,
} from './levels'

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const FINGER_NAMES = ['', 'thumb', 'index finger', 'middle finger', 'ring finger', 'pinky']

const noteName = (n: number) => NAMES[n % 12] + (Math.floor(n / 12) - 1)

export default function HandsPage() {
  usePianoSound()
  useReleaseOnUnmount()
  // `handsPassed` holds passed level ids. `handsPassedVersion` says how it was written.
  const [savedPassed, setSavedPassed] = usePersistedState<string[]>('handsPassed', [])
  const [savedVersion, setSavedVersion] = usePersistedState<number>('handsPassedVersion', 0)
  const progress = useMemo(
    () => readProgress(savedPassed, savedVersion),
    [savedPassed, savedVersion],
  )
  const passed = progress.passed
  const [levelId, setLevelId] = useState(() => firstUnpassed(passed).id)
  const level = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0]
  const { mode, hand, help: showHelp } = level

  const placements = useMemo(() => levelPlacements(level), [level])
  const pick = () => nextTarget(level)

  const [target, setTarget] = useState<number>(() => 60)
  const [streak, setStreak] = useState(0)
  const [best, setBest] = useState(0)
  const [feedback, setFeedback] = useState<{ ok: boolean; note: number; text: string } | null>(null)
  // The key that was just played, colored green or red.
  const [flash, setFlash] = useState<ReadonlyMap<number, string>>()

  // Green fades quickly so it doesn't hide the next target. Red stays until the next key.
  // Nothing waits for this: the next note can be played right away.
  useEffect(() => {
    if (!feedback) return setFlash(undefined)
    setFlash(new Map([[feedback.note, feedback.ok ? '#86efac' : '#fca5a5']]))
    if (!feedback.ok) return
    const t = setTimeout(() => setFlash(undefined), 400)
    return () => clearTimeout(t)
  }, [feedback])

  const levelIndex = LEVELS.indexOf(level)
  const nextLevel = LEVELS[levelIndex + 1]

  // Saves from before sub-steps are migrated once, then written at the current version.
  useEffect(() => {
    if (!progress.needsSave) return
    setSavedPassed(progress.passed)
    setSavedVersion(PROGRESS_VERSION)
  }, [progress, setSavedPassed, setSavedVersion])

  useEffect(() => {
    if (streak >= GOAL && !passed.includes(level.id)) {
      setSavedPassed([...passed, level.id])
      setSavedVersion(PROGRESS_VERSION)
    }
  }, [streak, level.id, passed, setSavedPassed, setSavedVersion])

  function goTo(l: Level) {
    setLevelId(l.id)
    setStreak(0)
    setFeedback(null)
  }

  // A new level needs a fresh target inside its range.
  useEffect(() => {
    setTarget(pick())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level.id])

  function next() {
    setTarget(pick())
    setFeedback(null)
  }

  useNoteEvents((e) => {
    if (e.type !== 'down') return
    if (e.note === target) {
      setStreak((s) => {
        const n = s + 1
        setBest((b) => Math.max(b, n))
        return n
      })
      setFeedback({ ok: true, note: e.note, text: 'Correct!' })
      setTarget(pick())
    } else {
      setStreak(0)
      setFeedback({
        ok: false,
        note: e.note,
        text: `Wrong: that was ${noteName(e.note)}. Look for ${noteName(target)}.`,
      })
    }
  })

  const wrong = feedback?.ok === false
  const placement = placements.find((p) => p.note === target)
  const badges = useMemo(
    () =>
      mode === 'fingers' && showHelp
        ? new Map(placements.map((p) => [p.note, String(p.finger)]))
        : undefined,
    [mode, showHelp, placements],
  )
  const highlights = useMemo(() => {
    const m = new Map<number, string>()
    if (mode === 'fingers') placements.forEach((p) => m.set(p.note, '#bfdbfe'))
    if (mode === 'find' && showHelp) m.set(target, '#bbf7d0')
    return m
  }, [mode, placements, showHelp, target])

  return (
    <PracticeShell>
      <Panel title="Keys and fingers">
        <p className="mb-4 max-w-prose text-gray-700">
          Fingers are numbered <b>1 to 5</b>, starting from the thumb. Rest your hand on five keys
          in a row: one finger per key, with no jumping around. This is the{' '}
          <b>five-finger position</b>, and almost every beginner song starts here.
        </p>
        <div className="mb-4 flex flex-wrap gap-2">
          {LEVELS.map((l, i) => (
            <button
              key={l.id}
              onClick={() => goTo(l)}
              className={clsx(
                'rounded-lg border px-3 py-1.5 text-sm transition',
                l.id === level.id
                  ? 'border-violet-600 bg-violet-600 text-white'
                  : passed.includes(l.id)
                    ? 'border-green-600 bg-green-50 text-green-800'
                    : 'border-gray-300 bg-white text-gray-700 hover:border-violet-500',
              )}
            >
              {passed.includes(l.id) ? '✓' : i + 1} {l.name}
            </button>
          ))}
        </div>
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <Field label="Practice">
            <select
              className={selectClass}
              value={mode}
              onChange={(e) => goTo(levelFor(e.target.value as Mode, hand, showHelp))}
            >
              <option value="fingers">Five-finger position</option>
              <option value="find">Find the key</option>
            </select>
          </Field>
          {mode === 'fingers' && (
            <Field label="Hand">
              <select
                className={selectClass}
                value={hand}
                onChange={(e) => goTo(levelFor(mode, e.target.value as Hand, showHelp))}
              >
                <option value="right">Right hand (C4 to G4)</option>
                <option value="left">Left hand (C3 to G3)</option>
                <option value="both">Both hands</option>
              </select>
            </Field>
          )}
          <label className="flex items-center gap-2 pb-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={showHelp}
              onChange={(e) => goTo(levelFor(mode, hand, e.target.checked))}
            />
            {mode === 'fingers' ? 'Show finger numbers' : 'Show the key'}
          </label>
        </div>

        <div
          className={clsx(
            'mb-4 rounded-lg p-4 text-center',
            wrong ? 'bg-red-100 text-red-900' : 'bg-violet-50 text-gray-700',
          )}
        >
          <div className="text-sm">Press</div>
          <div className={clsx('text-4xl font-bold', !wrong && 'text-violet-800')}>
            {noteName(target)}
          </div>
          {mode === 'fingers' && placement && (
            <div>
              with finger <b>{placement.finger}</b> ({FINGER_NAMES[placement.finger]},{' '}
              {placement.hand} hand)
            </div>
          )}
          <div
            aria-live="polite"
            className={clsx('mt-1 min-h-7 text-lg font-bold', feedback?.ok && 'text-green-700')}
          >
            {feedback?.text}
          </div>
        </div>

        {streak >= GOAL && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-green-100 p-3 font-medium text-green-800">
            <span>
              Level {levelIndex + 1} passed: {GOAL} in a row.
            </span>
            {nextLevel ? (
              <button className={buttonClass} onClick={() => goTo(nextLevel)}>
                Next: {nextLevel.name}
              </button>
            ) : (
              <Link className={clsx(buttonClass, 'no-underline')} to="/rhythm">
                Next: Rhythm
              </Link>
            )}
          </div>
        )}

        <Keyboard
          from={FROM}
          to={TO}
          highlights={highlights}
          badges={badges}
          flash={flash}
          labels
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Stats
            items={[
              ['Streak', `${streak}`],
              ['Best', `${best}`],
              ['Goal', `${GOAL} in a row`],
            ]}
          />
          <div className="flex gap-2">
            <button className={ghostButtonClass} onClick={next}>
              Skip
            </button>
            <button
              className={buttonClass}
              onClick={() => {
                setStreak(0)
                setBest(0)
                next()
              }}
            >
              Restart
            </button>
          </div>
        </div>
      </Panel>
      <Panel title="Hand shape">
        <ul className="list-disc space-y-1 pl-5 text-gray-700">
          <li>Curve your fingers like you hold a ball. Don't lay them flat.</li>
          <li>Play with the fingertips. Keep your wrist level and relaxed.</li>
          <li>Sit so your forearms are level with the keys, and keep your shoulders loose.</li>
          <li>Go slowly. Accuracy first, speed comes later.</li>
        </ul>
      </Panel>
    </PracticeShell>
  )
}
