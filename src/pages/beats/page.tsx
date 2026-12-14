import { usePersistedState } from '@/features/persist'
import { LevelOverview } from '@/features/practice/LevelOverview'
import { buttonClass, ghostButtonClass, Panel, PracticeShell } from '@/features/practice/ui'
import clsx from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router'
import { BEAT_LESSONS, BeatLesson, GridRow } from './lessons'

export default function BeatsPage() {
  const [done, setDone] = usePersistedState<string[]>('beatsDone', [])
  const [lessonId, setLessonId] = useState(
    () => BEAT_LESSONS.find((l) => !done.includes(l.id))?.id ?? BEAT_LESSONS[0].id,
  )
  const lesson = BEAT_LESSONS.find((l) => l.id === lessonId) ?? BEAT_LESSONS[0]
  const index = BEAT_LESSONS.indexOf(lesson)
  const next = BEAT_LESSONS[index + 1]

  function finish() {
    if (!done.includes(lesson.id)) setDone([...done, lesson.id])
    if (next) {
      setLessonId(next.id)
      window.scrollTo({ top: 0 })
    }
  }

  return (
    <PracticeShell>
      <div className="flex flex-col gap-6 md:flex-row">
        <aside className="shrink-0 md:w-64">
          <h1 className="mb-1 text-2xl font-semibold">Beat making</h1>
          <LevelOverview
            ariaLabel="Beat making lessons"
            itemLabel="lessons"
            items={BEAT_LESSONS}
            activeId={lesson.id}
            passedIds={done}
            onSelect={setLessonId}
          />
          <p className="mt-3 text-sm text-gray-600">Works in FL Studio, Logic or any other DAW.</p>
        </aside>

        <main className="min-w-0 grow">
          <LessonView
            key={lesson.id}
            lesson={lesson}
            done={done.includes(lesson.id)}
            hasNext={!!next}
            onFinish={finish}
          />
        </main>
      </div>
    </PracticeShell>
  )
}

function LessonView(props: {
  lesson: BeatLesson
  done: boolean
  hasNext: boolean
  onFinish: () => void
}) {
  const { lesson } = props
  return (
    <div className="flex flex-col gap-6">
      <Panel title={lesson.title}>
        <div className="flex max-w-prose flex-col gap-3 text-gray-700">
          {lesson.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {lesson.grids?.map((g) => (
          <figure key={g.caption} className="mt-5 overflow-x-auto">
            <div className="flex flex-col gap-1">
              {g.rows.map((r) => (
                <StepRow key={r.label} row={r} />
              ))}
            </div>
            <figcaption className="mt-2 text-sm text-gray-600">{g.caption}</figcaption>
          </figure>
        ))}
      </Panel>

      {lesson.open && (
        <Panel title="Hear it">
          <div className="flex flex-wrap gap-2">
            {lesson.open.map((o) => (
              <Link
                key={o.preset}
                to={`/sequencer?preset=${o.preset}`}
                className={clsx(ghostButtonClass, 'no-underline')}
              >
                {o.label}
              </Link>
            ))}
          </div>
          <p className="mt-3 text-sm text-gray-600">Opens in the sequencer so you can change it.</p>
        </Panel>
      )}

      {lesson.tryIt && (
        <Panel title="Try it">
          <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5 text-gray-700">
            {lesson.tryIt.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Panel>
      )}

      {lesson.daw && (
        <Panel title="In your DAW">
          <dl className="grid max-w-prose gap-3 text-gray-700">
            <div>
              <dt className="text-sm font-semibold text-gray-900">FL Studio</dt>
              <dd>{lesson.daw.fl}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-gray-900">Logic Pro</dt>
              <dd>{lesson.daw.logic}</dd>
            </div>
          </dl>
        </Panel>
      )}

      {lesson.listen && (
        <Panel title="Listen for it">
          <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5 text-gray-700">
            {lesson.listen.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Panel>
      )}

      <div>
        <button className={buttonClass} onClick={props.onFinish}>
          {props.done ? (props.hasNext ? 'Next lesson' : 'Done') : 'Done, next'}
        </button>
      </div>
    </div>
  )
}

/** Non-interactive pattern diagram. Steps are grouped in fours (one beat). */
function StepRow({ row }: { row: GridRow }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-14 shrink-0 text-right text-xs font-medium text-gray-600">
        {row.label}
      </span>
      <div className="flex gap-2">
        {Array.from({ length: Math.ceil(row.steps.length / 4) }, (_, g) => (
          <div key={g} className="flex gap-0.5">
            {row.steps
              .slice(g * 4, g * 4 + 4)
              .split('')
              .map((c, i) => (
                <span
                  key={i}
                  className={clsx(
                    'h-6 w-6 rounded-sm',
                    c === 'x' ? 'bg-violet-600' : c === 'o' ? 'bg-violet-300' : 'bg-gray-200',
                  )}
                />
              ))}
          </div>
        ))}
      </div>
    </div>
  )
}
