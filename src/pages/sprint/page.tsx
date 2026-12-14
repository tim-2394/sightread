import { usePersistedState } from '@/features/persist'
import { useNoteEvents, usePianoSound, useReleaseOnUnmount } from '@/features/practice/hooks'
import { Keyboard } from '@/features/practice/Keyboard'
import { buttonClass, ghostButtonClass, Panel, PracticeShell } from '@/features/practice/ui'
import clsx from 'clsx'
import { useEffect, useMemo, useReducer, useState } from 'react'
import { Staff } from '../learn/Staff'
import {
  gameReducer,
  getLevel,
  IDLE_STATE,
  KEY_FROM,
  KEY_TO,
  letterOf,
  LEVELS,
  START_LIVES,
  timeFor,
  type LevelId,
} from './game'

type Best = Partial<Record<LevelId, number>>

const GOOD = '#86efac'
const BAD = '#fca5a5'
/** How long a miss stays on screen before the next target. */
const MISS_PAUSE_MS = 1100

export default function SprintPage() {
  const [state, dispatch] = useReducer(gameReducer, IDLE_STATE)
  const [best, setBest] = usePersistedState<Best>('sprintBest', {})
  const [lastLevel, setLastLevel] = usePersistedState<LevelId>('sprintLevel', 'keys')
  const { phase, level, target, feedback } = state
  usePianoSound()
  useReleaseOnUnmount()

  useNoteEvents((e) => {
    if (e.type === 'down')
      dispatch({ type: 'press', midi: e.note, now: performance.now(), rng: Math.random })
  })

  // Countdown: ask the reducer to time out once the deadline passes.
  const [remaining, setRemaining] = useState(1)
  useEffect(() => {
    if (phase !== 'playing' || feedback) return
    const total = timeFor(level, state.score) * 1000
    let raf = 0
    const tick = () => {
      const now = performance.now()
      setRemaining(Math.max(0, (state.deadline - now) / total))
      if (now >= state.deadline) {
        dispatch({ type: 'timeout', now })
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, feedback, state.deadline, level, state.score])

  // After a miss, show the right answer for a moment, then continue.
  useEffect(() => {
    if (!feedback || phase !== 'playing') return
    const id = setTimeout(
      () => dispatch({ type: 'resume', now: performance.now(), rng: Math.random }),
      MISS_PAUSE_MS,
    )
    return () => clearTimeout(id)
  }, [feedback, phase])

  // Save a new personal best when a run ends.
  useEffect(() => {
    if (phase === 'over' && state.score > (best[level] ?? 0)) {
      setBest({ ...best, [level]: state.score })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const highlights = useMemo(() => {
    const m = new Map<number, string>()
    if (phase !== 'idle' && level === 'keys') m.set(target.midi, '#c4b5fd')
    return m
  }, [phase, level, target])

  const flash = useMemo(() => {
    const m = new Map<number, string>()
    if (!feedback) return m
    m.set(target.midi, GOOD)
    if (feedback.kind === 'wrong') m.set(feedback.pressed, BAD)
    return m
  }, [feedback, target])

  function start(id: LevelId) {
    setLastLevel(id)
    setRemaining(1)
    dispatch({ type: 'start', level: id, now: performance.now(), rng: Math.random })
  }

  if (phase === 'idle') {
    return (
      <PracticeShell>
        <Panel title="Note sprint">
          <p className="mb-4 max-w-prose text-gray-700">
            A note appears. Hit the right key before the countdown runs out. It gets faster with
            every hit. A wrong key or a timeout costs a life, and you have {START_LIVES}. Use a MIDI
            keyboard, the on-screen keys or your computer keyboard.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                onClick={() => start(l.id)}
                className={clsx(
                  'rounded-lg border-2 bg-white p-4 text-left transition hover:border-violet-500',
                  l.id === lastLevel ? 'border-violet-400' : 'border-gray-200',
                )}
              >
                <span className="block text-lg font-semibold">{l.label}</span>
                <span className="mt-1 block text-sm text-gray-600">{l.blurb}</span>
                <span className="mt-3 block text-sm text-gray-500">
                  Best: <b className="text-gray-900">{best[l.id] ?? 0}</b>
                </span>
              </button>
            ))}
          </div>
        </Panel>
      </PracticeShell>
    )
  }

  const over = phase === 'over'
  const color = feedback ? '#dc2626' : 'black'

  return (
    <PracticeShell>
      <Panel
        title={
          <span className="flex flex-wrap items-baseline justify-between gap-4">
            <span>{getLevel(level).label}</span>
            <span className="flex items-baseline gap-5 text-sm font-normal text-gray-500">
              <span>
                Score <b className="text-gray-900">{state.score}</b>
              </span>
              <span>
                Streak <b className="text-gray-900">{state.streak}</b>
              </span>
              <Lives lives={state.lives} />
            </span>
          </span>
        }
      >
        <div
          className="mb-4 h-3 overflow-hidden rounded-full bg-gray-200"
          role="progressbar"
          aria-label="Time left"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((feedback || over ? 0 : remaining) * 100)}
        >
          <div
            className={clsx(
              'h-full rounded-full',
              remaining > 0.4 ? 'bg-violet-500' : remaining > 0.2 ? 'bg-amber-500' : 'bg-red-500',
            )}
            style={{ width: `${(feedback || over ? 0 : remaining) * 100}%` }}
          />
        </div>

        <div className="mb-4 flex min-h-[220px] items-center justify-center rounded-lg border border-gray-200 bg-white">
          {level === 'keys' && (
            <p className="px-4 text-center text-2xl font-medium text-gray-700">
              {feedback ? 'Missed it' : 'Press the lit key'}
            </p>
          )}
          {level === 'letters' && (
            <span
              className="text-8xl font-bold select-none"
              style={{ color: feedback ? '#dc2626' : undefined }}
            >
              {letterOf(target)}
            </span>
          )}
          {level === 'staff' && (
            <Staff
              clef={target.clef}
              height={220}
              items={[{ type: 'note', note: target, color }]}
            />
          )}
        </div>

        <div className="mb-4 h-6 text-center text-lg font-medium">
          {feedback?.kind === 'wrong' && <span className="text-red-600">Not that one</span>}
          {feedback?.kind === 'timeout' && <span className="text-red-600">Too slow</span>}
          {feedback && <span className="ml-2 text-gray-600">It was {target.name}</span>}
        </div>

        <Keyboard from={KEY_FROM} to={KEY_TO} highlights={highlights} flash={flash} />

        {over && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white p-5 text-center">
            <h3 className="text-2xl font-semibold">Game over</h3>
            <p className="mt-2 text-gray-700">
              You hit <b>{state.score}</b> {state.score === 1 ? 'note' : 'notes'}. Best streak{' '}
              <b>{state.bestStreak}</b>.
              {state.score > 0 && state.score >= (best[level] ?? 0) && ' New personal best!'}
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <button className={buttonClass} onClick={() => start(level)}>
                Play again
              </button>
              <button className={ghostButtonClass} onClick={() => dispatch({ type: 'reset' })}>
                Change level
              </button>
            </div>
          </div>
        )}
        {!over && (
          <div className="mt-4 text-right">
            <button className={ghostButtonClass} onClick={() => dispatch({ type: 'reset' })}>
              Quit
            </button>
          </div>
        )}
      </Panel>
    </PracticeShell>
  )
}

function Lives({ lives }: { lives: number }) {
  return (
    <span aria-label={`${lives} lives left`} className="text-xl tracking-wide">
      {Array.from({ length: START_LIVES }, (_, i) => (
        <span key={i} style={{ opacity: i < lives ? 1 : 0.2 }}>
          ❤️
        </span>
      ))}
    </span>
  )
}
