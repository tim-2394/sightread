import { AppBar } from '@/components'
import clsx from 'clsx'
import { PropsWithChildren, ReactNode } from 'react'
import { Link, useLocation } from 'react-router'

const TABS = [
  { to: '/start', label: 'Start here' },
  { to: '/hands', label: 'Keys & fingers' },
  { to: '/rhythm', label: 'Rhythm' },
  { to: '/learn', label: 'Read music' },
  { to: '/chords', label: 'Chords' },
  { to: '/scales', label: 'Scales' },
  { to: '/jam', label: 'Jam' },
  { to: '/beats', label: 'Beat making' },
  { to: '/sequencer', label: 'Sequencer' },
  { to: '/daw', label: 'DAW tips' },
  { to: '/quiz', label: 'Quiz' },
]

/** Page frame shared by Read music, Chords, Scales and Jam. */
export function PracticeShell({ children }: PropsWithChildren) {
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-screen flex-col bg-gray-100 text-gray-900">
      <AppBar />
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-(--breakpoint-lg) gap-1 overflow-x-auto px-4 md:px-8">
          {TABS.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              className={clsx(
                'border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap no-underline transition',
                pathname === tab.to
                  ? 'border-violet-600 text-violet-700'
                  : 'border-transparent text-gray-600 hover:text-gray-900',
              )}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-(--breakpoint-lg) grow flex-col gap-6 p-4 md:p-8">
        {children}
      </div>
    </div>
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
