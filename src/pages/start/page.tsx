import {
  getPersistedSongSettings,
  setPersistedSongSettings,
  usePersistedState,
} from '@/features/persist'
import { buttonClass, ghostButtonClass, Panel, PracticeShell } from '@/features/practice/ui'
import type { SongConfig } from '@/types'
import clsx from 'clsx'
import { Link, useNavigate } from 'react-router'
import { LESSONS } from '../learn/lessons'

type Step = {
  id: string
  title: string
  text: string
  to?: string
  song?: string
  action: string
}

const STEPS: Step[] = [
  {
    id: 'fingers',
    title: 'Hands and fingers',
    text: 'Learn the finger numbers and the five-finger position. Find any key by name.',
    to: '/hands',
    action: 'Open Keys and fingers',
  },
  {
    id: 'rhythm',
    title: 'Keep a steady beat',
    text: 'Tap along with a click so your notes land on time.',
    to: '/rhythm',
    action: 'Open Rhythm',
  },
  {
    id: 'twinkle',
    title: 'Your first song: Twinkle Twinkle',
    text: 'Note names are shown, and the song waits for you to press the right key. No rush.',
    song: 'twinkle-twinkle-little-star.mid',
    action: 'Play with wait mode',
  },
  {
    id: 'ode',
    title: 'Second song: Ode to Joy',
    text: 'Same setup: letters on the notes, waits for you. Try the right hand first.',
    song: 'ode-to-joy.mid',
    action: 'Play with wait mode',
  },
  {
    id: 'read',
    title: 'Learn to read sheet music',
    text: 'Nine short lessons: treble clef, bass clef, accidentals and rhythm.',
    to: '/learn',
    action: 'Open Read music',
  },
  {
    id: 'chords',
    title: 'Chords',
    text: 'Three notes together. The start of playing without sheet music.',
    to: '/chords',
    action: 'Open Chords',
  },
  {
    id: 'scales',
    title: 'Scales',
    text: 'Know which notes belong to a key.',
    to: '/scales',
    action: 'Open Scales',
  },
  {
    id: 'jam',
    title: 'Jam with a backing band',
    text: 'Play chords and scale notes over a band in any key.',
    to: '/jam',
    action: 'Open Jam',
  },
  {
    id: 'quiz',
    title: 'Test yourself',
    text: 'Random questions from everything above. Do a round whenever you want to check what stuck.',
    to: '/quiz',
    action: 'Open Quiz',
  },
]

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
  const [lessonsDone] = usePersistedState<string[]>('learnCompleted', [])
  const [days, setDays] = usePersistedState<string[]>('practiceDays', [])

  const isDone = (id: string) =>
    done.includes(id) || (id === 'read' && lessonsDone.length >= LESSONS.length)
  const next = STEPS.find((s) => !isDone(s.id))
  const practicedToday = days.includes(today())

  function openSong(file: string) {
    // Beginner setup: letters on the notes, and the song waits for the right key.
    // Only these two fields are stored: the player fills in the rest from the song itself.
    const existing = getPersistedSongSettings(file) ?? {}
    setPersistedSongSettings(file, {
      ...existing,
      waiting: true,
      noteLabels: 'alphabetical',
    } as SongConfig)
    navigate({ pathname: '/play', search: `?source=builtin&id=${encodeURIComponent(file)}` })
  }

  return (
    <PracticeShell>
      <Panel title="Start here">
        <p className="max-w-prose text-gray-700">
          Follow the steps in order. Each one builds on the last. Tick a step when you feel
          comfortable. You can always go back.
        </p>
        <p className="mt-2 text-sm text-gray-600">
          {STEPS.filter((s) => isDone(s.id)).length} of {STEPS.length} steps done
        </p>
      </Panel>

      <ol className="flex flex-col gap-3">
        {STEPS.map((step, i) => {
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
              </div>
              {step.to ? (
                <Link to={step.to} className={clsx(buttonClass, 'no-underline')}>
                  {step.action}
                </Link>
              ) : (
                <button className={buttonClass} onClick={() => openSong(step.song!)}>
                  {step.action}
                </button>
              )}
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={complete}
                  onChange={(e) =>
                    setDone(
                      e.target.checked ? [...done, step.id] : done.filter((d) => d !== step.id),
                    )
                  }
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
