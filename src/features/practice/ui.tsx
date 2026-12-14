import { AppBar } from '@/components'
import { usePersistedState } from '@/features/persist'
import { LESSONS } from '@/pages/learn/lessons'
import { isStepDone, openStartSong, START_STEPS } from '@/pages/start/progress'
import clsx from 'clsx'
import { PropsWithChildren, ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { LEARN_TABS } from './tabs'

/** Page frame shared by Read music, Chords, Scales and Jam. */
export function PracticeShell({ children }: PropsWithChildren) {
  const { pathname, search } = useLocation()
  return (
    <div className="flex min-h-screen flex-col bg-gray-100 text-gray-900">
      <AppBar />
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-(--breakpoint-lg) gap-1 overflow-x-auto px-4 md:px-8 lg:max-w-none">
          {LEARN_TABS.map((tab) => {
            const isActive = pathname === tab.to
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={isActive ? 'page' : undefined}
                className={clsx(
                  'border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap no-underline transition',
                  isActive
                    ? 'border-violet-600 text-violet-700'
                    : 'border-transparent text-gray-600 hover:text-gray-900',
                )}
              >
                {tab.label}
              </Link>
            )
          })}
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-(--breakpoint-2xl) grow flex-col gap-4 p-4 md:flex-row md:gap-6 md:p-8">
        <StartProgressSidebar pathname={pathname} search={search} />
        <div className="flex min-w-0 grow flex-col gap-6">{children}</div>
      </div>
    </div>
  )
}

function StartProgressSidebar({ pathname, search }: { pathname: string; search: string }) {
  const navigate = useNavigate()
  const [open, setOpen] = usePersistedState<boolean>('learnSidebarOpen', false)
  const [done] = usePersistedState<string[]>('startDone', [])
  const [undone] = usePersistedState<string[]>('startUndone', [])
  const [handsPassed] = usePersistedState<string[]>('handsPassed', [])
  const [handsPassedVersion] = usePersistedState<number>('handsPassedVersion', 0)
  const [rhythmPassed] = usePersistedState<string[]>('rhythmPassed', [])
  const [songCompletions] = usePersistedState<string[]>('songCompletions', [])
  const [learnCompleted] = usePersistedState<string[]>('learnCompleted', [])
  const [chordsCorrect] = usePersistedState<number>('chordsCorrect', 0)
  const [scalesCompleted] = usePersistedState<string[]>('scalesCompleted', [])
  const [jamPracticeSeconds] = usePersistedState<number>('jamPracticeSeconds', 0)
  const [quizStats] = usePersistedState<Record<string, { right: number; total: number }>>(
    'quizStats',
    {},
  )
  const progress = {
    handsPassed,
    handsPassedVersion,
    rhythmPassed,
    songCompletions,
    learnCompleted,
    chordsCorrect,
    scalesCompleted,
    jamPracticeSeconds,
    quizStats,
  }
  const finishedCount = START_STEPS.filter((step) =>
    isStepDone(step.id, progress, LESSONS.length, done, undone),
  ).length
  const nextStep = START_STEPS.find(
    (step) => !isStepDone(step.id, progress, LESSONS.length, done, undone),
  )
  const currentSong = new URLSearchParams(search).get('id')
  const songId = currentSong

  return (
    <aside className={clsx('w-full shrink-0', open ? 'md:w-64' : 'md:w-10')}>
      <div className={clsx('rounded-xl bg-white shadow-sm', open ? 'p-4' : 'p-2 md:p-1')}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="start-progress-steps"
          onClick={() => setOpen(!open)}
          aria-label={open ? undefined : 'Expand Start here sidebar'}
          className={clsx(
            'flex min-h-8 w-full items-center justify-between gap-3 text-left',
            !open && 'md:flex-col md:justify-center md:gap-2',
          )}
        >
          <span className={clsx('flex min-w-0 items-center gap-2', !open && 'md:hidden')}>
            <span className="font-semibold">Start here</span>
            <span className="text-sm text-gray-600">
              {finishedCount} of {START_STEPS.length} steps
            </span>
          </span>
          {!open && (
            <span className="hidden text-xs font-semibold tracking-wide [writing-mode:vertical-rl] md:block">
              Start here
            </span>
          )}
          <span aria-hidden="true">{open ? '−' : '＋'}</span>
        </button>
        <nav
          id="start-progress-steps"
          aria-label="Start here steps"
          className="mt-3"
          hidden={!open}
        >
          <ol className="flex flex-col gap-1">
            {START_STEPS.map((step, index) => {
              const isDone = isStepDone(step.id, progress, LESSONS.length, done, undone)
              const isCurrent = step.to === pathname || (step.song != null && songId === step.song)
              const isNext = nextStep?.id === step.id
              const to = step.to ?? `/play?source=builtin&id=${encodeURIComponent(step.song ?? '')}`
              return (
                <li key={step.id}>
                  <Link
                    to={to}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={(event) => {
                      if (!step.song) return
                      event.preventDefault()
                      openStartSong(step.song, navigate)
                    }}
                    className={clsx(
                      'flex items-center gap-2 rounded-lg px-2 py-2 text-sm no-underline',
                      isNext ? 'bg-violet-50 font-semibold text-violet-900' : 'text-gray-700',
                      isCurrent && 'ring-2 ring-violet-500',
                      !isCurrent && 'hover:bg-violet-50',
                    )}
                  >
                    <span
                      className={clsx(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                        isDone ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-700',
                      )}
                      aria-hidden="true"
                    >
                      {isDone ? '✓' : index + 1}
                    </span>
                    <span className="min-w-0">{step.title}</span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </nav>
      </div>
    </aside>
  )
}

export function Panel({ title, children }: PropsWithChildren<{ title?: ReactNode }>) {
  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      {title && <h2 className="mb-3 text-xl font-semibold">{title}</h2>}
      {children}
    </section>
  )
}

export function Field({ label, children }: PropsWithChildren<{ label: string }>) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-gray-600">
      {label}
      {children}
    </label>
  )
}

/**
 * A labelled control with an optional tip. Unlike Field, the label is not a wrapper, so the tip's
 * button never becomes part of the control's name. Pass `htmlFor` (the select's id) for a native
 * select, so its label still names it.
 */
export function Control({
  label,
  htmlFor,
  tip,
  children,
}: PropsWithChildren<{ label: string; htmlFor?: string; tip?: ReactNode }>) {
  return (
    <div className="flex flex-col gap-1 text-sm font-medium text-gray-600">
      <div className="flex items-center gap-1">
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}
        {tip}
      </div>
      {children}
    </div>
  )
}

export const selectClass =
  'rounded-lg border border-gray-300 bg-white px-3 py-2 text-base font-normal text-gray-900'

export const buttonClass =
  'rounded-lg bg-violet-600 px-5 py-2 font-medium text-white transition hover:bg-violet-700 disabled:opacity-50'
export const ghostButtonClass =
  'rounded-lg border border-gray-300 bg-white px-5 py-2 font-medium text-gray-800 transition hover:border-violet-500 hover:bg-violet-50'

export function Stats({ items }: { items: [string, string | number][] }) {
  return (
    <div className="flex flex-wrap items-center gap-5 text-sm text-gray-600">
      {items.map(([label, value]) => (
        <span key={label}>
          {label} <b className="text-gray-900">{value}</b>
        </span>
      ))}
    </div>
  )
}
