import { Modal } from '@/components'
import { usePersistedState } from '@/features/persist'
import { buttonClass, ghostButtonClass, Panel, PracticeShell } from '@/features/practice/ui'
import clsx from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router'
import { WORKFLOW_STEPS, WorkflowStep } from './steps'

const FIRST_ID = WORKFLOW_STEPS[0].id
const LAST_INDEX = WORKFLOW_STEPS.length - 1

export default function WorkflowPage() {
  // The id of the step the user is on. Steps before it count as done.
  const [savedId, setSavedId] = usePersistedState<string>('beatWorkflowStep', FIRST_ID)
  const currentIndex = Math.max(
    0,
    WORKFLOW_STEPS.findIndex((s) => s.id === savedId),
  )
  // The step shown in the panel. Starts on the current step and can be browsed without moving it.
  const [viewedIndex, setViewedIndex] = useState(currentIndex)
  const [confirmReset, setConfirmReset] = useState(false)

  const viewed = WORKFLOW_STEPS[viewedIndex]
  const isCurrent = viewedIndex === currentIndex

  function markCurrent(index: number) {
    setSavedId(WORKFLOW_STEPS[index].id)
  }

  function finishStep() {
    const next = Math.min(currentIndex + 1, LAST_INDEX)
    markCurrent(next)
    setViewedIndex(next)
  }

  function resetProgress() {
    setSavedId(FIRST_ID)
    setViewedIndex(0)
    setConfirmReset(false)
  }

  return (
    <PracticeShell>
      <div className="flex flex-col gap-6 md:flex-row">
        <nav className="shrink-0 md:w-64" aria-label="Beat workflow steps">
          <h1 className="mb-1 text-2xl font-semibold">Beat workflow</h1>
          <p className="mb-4 text-sm text-gray-600">
            {currentIndex === LAST_INDEX
              ? 'You are on the last step.'
              : `You are on step ${currentIndex + 1} of ${WORKFLOW_STEPS.length}.`}{' '}
            Your place is saved on this device.
          </p>
          <ol className="flex flex-col gap-1">
            {WORKFLOW_STEPS.map((step, i) => {
              const done = i < currentIndex
              const here = i === currentIndex
              return (
                <li key={step.id}>
                  <button
                    onClick={() => setViewedIndex(i)}
                    className={clsx(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition',
                      i === viewedIndex
                        ? 'bg-violet-600 text-white'
                        : 'bg-white hover:bg-violet-50',
                    )}
                  >
                    <span
                      className={clsx(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                        done
                          ? 'bg-green-500 text-white'
                          : here
                            ? 'bg-amber-400 text-gray-900'
                            : i === viewedIndex
                              ? 'bg-white/25'
                              : 'bg-gray-200',
                      )}
                    >
                      {done ? '✓' : i + 1}
                    </span>
                    <span className="flex flex-col">
                      {step.title}
                      {here && (
                        <span
                          className={clsx(
                            'text-xs font-normal',
                            i === viewedIndex ? 'text-violet-100' : 'text-gray-600',
                          )}
                        >
                          You are here
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <button
            className={clsx(ghostButtonClass, 'mt-4 w-full')}
            onClick={() => setConfirmReset(true)}
          >
            Start a new beat
          </button>
        </nav>

        <main className="min-w-0 grow">
          <StepView
            key={viewed.id}
            step={viewed}
            number={viewedIndex + 1}
            isCurrent={isCurrent}
            isLast={viewedIndex === LAST_INDEX}
            onMarkCurrent={() => markCurrent(viewedIndex)}
            onFinish={finishStep}
          />
        </main>
      </div>

      <Modal show={confirmReset} onClose={() => setConfirmReset(false)}>
        <div className="flex flex-col gap-4 p-6 pt-8">
          <h2 className="text-lg font-semibold text-gray-900">Start a new beat?</h2>
          <p className="text-sm text-gray-700">
            This clears your place in the workflow and sends you back to step 1. It does not touch
            anything else on the site or any files you saved.
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <button className={ghostButtonClass} onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
            <button className={buttonClass} onClick={resetProgress}>
              Reset progress
            </button>
          </div>
        </div>
      </Modal>
    </PracticeShell>
  )
}

function StepView(props: {
  step: WorkflowStep
  number: number
  isCurrent: boolean
  isLast: boolean
  onMarkCurrent: () => void
  onFinish: () => void
}) {
  const { step, number, isCurrent, isLast, onMarkCurrent, onFinish } = props
  return (
    <div className="flex flex-col gap-6">
      <Panel
        title={
          <>
            <span className="text-violet-700">Step {number}.</span> {step.title}
          </>
        }
      >
        <p className="max-w-prose text-gray-700">{step.goal}</p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {isCurrent ? (
            <button className={buttonClass} onClick={onFinish} disabled={isLast}>
              {isLast ? 'Last step' : 'Done, next step'}
            </button>
          ) : (
            <button className={buttonClass} onClick={onMarkCurrent}>
              I’m on this step
            </button>
          )}
          <span className="text-sm text-gray-600">
            {isCurrent
              ? isLast
                ? 'This is the last step. Start a new beat when you begin the next one.'
                : 'Mark it done when you have finished it.'
              : 'Moving here changes your saved place. Steps before it will show as done.'}
          </span>
        </div>
      </Panel>

      <Panel title="Practical tips">
        <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5 text-gray-700">
          {step.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </Panel>

      <Panel title="I’m stuck">
        <p className="mb-3 max-w-prose text-sm text-gray-600">
          Try these in order. Each one takes a few minutes.
        </p>
        <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5 text-gray-700">
          {step.stuck.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </Panel>

      <Panel title="Open in the app">
        <div className="flex flex-wrap gap-2">
          {step.links.map((l) => (
            <Link key={l.to} to={l.to} className={clsx(ghostButtonClass, 'no-underline')}>
              {l.label}
            </Link>
          ))}
        </div>
      </Panel>
    </div>
  )
}
