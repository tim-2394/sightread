import { usePersistedState } from '@/features/persist'
import { HandPlacement } from '@/features/practice/HandPlacement'
import { useNoteEvents, usePianoSound, useReleaseOnUnmount } from '@/features/practice/hooks'
import { Keyboard } from '@/features/practice/Keyboard'
import { LevelOverview } from '@/features/practice/LevelOverview'
import { buttonClass, ghostButtonClass, Panel, PracticeShell, Stats } from '@/features/practice/ui'
import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  firstUnpassed,
  FROM,
  GOAL,
  handPositionPlacements,
  levelPlacements,
  LEVELS,
  nextTarget,
  PROGRESS_VERSION,
  readProgress,
  TO,
  type Level,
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
  const [showPlacementStep, setShowPlacementStep] = useState(true)
  const [showPlacementOverlay, setShowPlacementOverlay] = usePersistedState(
    'handsPlacementOverlay',
    true,
  )
  const level = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0]
  const { mode, hand, help: showHelp } = level

  // Help levels show the hand and the target keys. No-help levels show a bare keyboard.
  const guided = mode === 'fingers' && showHelp
  const showOverlayNow = guided && showPlacementOverlay
  const placements = useMemo(() => levelPlacements(level), [level])
  const handPosition = useMemo(() => handPositionPlacements(hand), [hand])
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
    setShowPlacementStep(true)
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
    if (showPlacementStep || e.type !== 'down') return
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
    () => (guided ? new Map(placements.map((p) => [p.note, String(p.finger)])) : undefined),
    [guided, placements],
  )
  const highlights = useMemo(() => {
    const m = new Map<number, string>()
    if (guided) placements.forEach((p) => m.set(p.note, '#bfdbfe'))
    if (mode === 'find' && showHelp) m.set(target, '#bbf7d0')
    return m
  }, [guided, mode, placements, showHelp, target])
  const keyboard = (
    <Keyboard
      from={FROM}
      to={TO}
      highlights={highlights}
      badges={showOverlayNow ? undefined : badges}
      flash={flash}
      labels
    />
  )

  return (
    <PracticeShell>
      <div className="flex flex-col gap-6 md:flex-row">
        <aside className="shrink-0 md:w-64">
          <h1 className="mb-1 text-2xl font-semibold">Keys and fingers</h1>
          <LevelOverview
            ariaLabel="Keys and fingers levels"
            itemLabel="levels"
            items={LEVELS.map((item) => ({ id: item.id, title: item.name }))}
            activeId={level.id}
            passedIds={passed}
            onSelect={(id) => {
              const selected = LEVELS.find((item) => item.id === id)
              if (selected) goTo(selected)
            }}
          />
        </aside>

        <main className="flex min-w-0 grow flex-col gap-6">
          <Panel>
            <p className="mb-4 max-w-prose text-gray-700">
              Fingers are numbered <b>1 to 5</b>, starting from the thumb. Rest your hand on five
              keys in a row: one finger per key, with no jumping around. This is the{' '}
              <b>five-finger position</b>, and almost every beginner song starts here.
            </p>
            {guided && (
              <label className="mb-4 flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={showPlacementOverlay}
                  onChange={(e) => setShowPlacementOverlay(e.target.checked)}
                />
                Keep hand placement visible during drills
              </label>
            )}

            {showPlacementStep ? (
              <div className="space-y-4">
                <div className="rounded-lg bg-violet-50 p-4 text-gray-700">
                  <h2 className="mb-1 text-lg font-semibold text-violet-900">Before you play</h2>
                  <p>
                    {hand === 'both'
                      ? 'Rest both hands over their five-finger positions.'
                      : `Rest your ${hand} hand over its five-finger position.`}{' '}
                    Keep the wrist relaxed and let the curved fingertips meet the keys shown below.
                  </p>
                </div>
                <HandPlacement from={FROM} to={TO} placements={handPosition}>
                  <Keyboard from={FROM} to={TO} labels />
                </HandPlacement>
                <div className="flex justify-end">
                  <button className={buttonClass} onClick={() => setShowPlacementStep(false)}>
                    Start first drill
                  </button>
                </div>
              </div>
            ) : (
              <>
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
                    className={clsx(
                      'mt-1 min-h-7 text-lg font-bold',
                      feedback?.ok && 'text-green-700',
                    )}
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

                {showOverlayNow ? (
                  <HandPlacement from={FROM} to={TO} placements={handPosition}>
                    {keyboard}
                  </HandPlacement>
                ) : (
                  keyboard
                )}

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
              </>
            )}
          </Panel>
          <Panel title="Hand shape">
            <ul className="list-disc space-y-1 pl-5 text-gray-700">
              <li>Curve your fingers like you hold a ball. Don't lay them flat.</li>
              <li>Play with the fingertips. Keep your wrist level and relaxed.</li>
              <li>Sit so your forearms are level with the keys, and keep your shoulders loose.</li>
              <li>Go slowly. Accuracy first, speed comes later.</li>
            </ul>
          </Panel>
        </main>
      </div>
    </PracticeShell>
  )
}
