import { usePersistedState } from '@/features/persist'
import { buttonClass, ghostButtonClass, Panel, PracticeShell } from '@/features/practice/ui'
import clsx from 'clsx'
import { Link, useNavigate } from 'react-router'
import { LESSONS } from '../learn/lessons'
import { isStepDone, openStartSong, START_STEPS } from './progress'

const PLAN = [
  { min: 2, text: 'Warm up: five-finger position, each hand', to: '/hands' },
  { min: 2, text: 'Rhythm: one pattern with the click', to: '/rhythm' },
  { min: 4, text: 'Song: the current song, slowly, with wait mode', to: '/songs' },
  { min: 2, text: 'One new thing: a lesson, a chord or a scale', to: '/learn' },
]

const today = () => new Date().toISOString().slice(0, 10)

/** Consecutive practiced days, ending today (or yesterday if today isn't done yet). */
function streak(days: string[]) {
  const set = new Set(days)
  const d = new Date()
  if (!set.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1)
  let n = 0
  while (set.has(d.toISOString().slice(0, 10))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export default function StartPage() {
  const navigate = useNavigate()
  const [done, setDone] = usePersistedState<string[]>('startDone', [])
  const [undone, setUndone] = usePersistedState<string[]>('startUndone', [])
  const [handsPassed] = usePersistedState<string[]>('handsPassed', [])
  const [handsPassedVersion] = usePersistedState<number>('handsPassedVersion', 0)
  const [rhythmPassed] = usePersistedState<string[]>('rhythmPassed', [])
  const [songCompletions] = usePersistedState<string[]>('songCompletions', [])
  const [lessonsDone] = usePersistedState<string[]>('learnCompleted', [])
  const [chordsCorrect] = usePersistedState<number>('chordsCorrect', 0)
  const [scalesCompleted] = usePersistedState<string[]>('scalesCompleted', [])
  const [jamPracticeSeconds] = usePersistedState<number>('jamPracticeSeconds', 0)
  const [quizStats] = usePersistedState<Record<string, { right: number; total: number }>>(
    'quizStats',
    {},
  )
  const [days, setDays] = usePersistedState<string[]>('practiceDays', [])

  const progress = {
    handsPassed,
    handsPassedVersion,
    rhythmPassed,
    songCompletions,
    learnCompleted: lessonsDone,
    chordsCorrect,
    scalesCompleted,
    jamPracticeSeconds,
    quizStats,
  }
  const isDone = (id: string) => isStepDone(id, progress, LESSONS.length, done, undone)
  const next = START_STEPS.find((s) => !isDone(s.id))
  const practicedToday = days.includes(today())

  return (
    <PracticeShell>
      <Panel title="Start here">
        <p className="max-w-prose text-gray-700">
          Follow the steps in order. Each one builds on the last. Tick a step when you feel
          comfortable. You can always go back.
        </p>
        <p className="mt-2 text-sm text-gray-600">
          {START_STEPS.filter((s) => isDone(s.id)).length} of {START_STEPS.length} steps done
        </p>
      </Panel>

      <ol className="flex flex-col gap-3">
        {START_STEPS.map((step, i) => {
          const complete = isDone(step.id)
          return (
            <li
              key={step.id}
              className={clsx(
                'flex flex-wrap items-center gap-4 rounded-xl p-5 shadow-sm',
                step === next ? 'bg-violet-50 ring-2 ring-violet-500' : 'bg-white',
              )}
            >
              <span
                className={clsx(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  complete ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-700',
                )}
              >
                {complete ? '✓' : i + 1}
              </span>
              <div className="min-w-60 flex-1">
                <h3 className="text-lg font-semibold">{step.title}</h3>
                <p className="text-sm text-gray-600">{step.text}</p>
                <p className="mt-1 text-xs text-gray-500">Complete by: {step.completionRule}</p>
              </div>
              {step.to ? (
                <Link to={step.to} className={clsx(buttonClass, 'no-underline')}>
                  {step.action}
                </Link>
              ) : (
                <button className={buttonClass} onClick={() => openStartSong(step.song!, navigate)}>
                  {step.action}
                </button>
              )}
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={complete}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setDone(done.includes(step.id) ? done : [...done, step.id])
                      setUndone(undone.filter((id) => id !== step.id))
                    } else {
                      setDone(done.filter((id) => id !== step.id))
                      setUndone(undone.includes(step.id) ? undone : [...undone, step.id])
                    }
                  }}
                />
                Done
              </label>
            </li>
          )
        })}
      </ol>

      <Panel title="Today's 10 minutes">
        <ul className="mb-4 flex flex-col gap-2">
          {PLAN.map((item) => (
            <li key={item.text} className="flex items-center gap-3">
              <span className="w-14 shrink-0 text-sm font-semibold text-violet-700">
                {item.min} min
              </span>
              <Link to={item.to} className="text-gray-800">
                {item.text}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-4">
          <button
            className={practicedToday ? ghostButtonClass : buttonClass}
            disabled={practicedToday}
            onClick={() => setDays([...days, today()])}
          >
            {practicedToday ? 'Done for today ✓' : 'I practiced today'}
          </button>
          <span className="text-sm text-gray-600">
            Streak: <b className="text-gray-900">{streak(days)}</b> day
            {streak(days) === 1 ? '' : 's'}
            {' · '}
            {days.length} day{days.length === 1 ? '' : 's'} in total
          </span>
        </div>
        <p className="mt-3 text-sm text-gray-600">
          Ten minutes every day beats one hour once a week.
        </p>
      </Panel>
    </PracticeShell>
  )
}
