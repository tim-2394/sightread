import { AppBar } from '@/components'
import midiState from '@/features/midi'
import { usePersistedState } from '@/features/persist'
import { getSynthStub } from '@/features/synth'
import { useLazyStableRef } from '@/hooks'
import { MidiStateEvent } from '@/types'
import clsx from 'clsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Accidental,
  Lesson,
  LESSONS,
  NoteLesson,
  NoteQuestion,
  RHYTHM_INFO,
  RhythmLesson,
  RhythmSymbol,
} from './lessons'
import { Staff, StaffItem } from './Staff'

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const BEAT_CHOICES = ['4', '2', '1', '½']
// Correct answers in a row needed to complete a lesson.
const GOAL_STREAK = 8

export default function LearnPage() {
  const [completed, setCompleted] = usePersistedState<string[]>('learnCompleted', [])
  const [lessonId, setLessonId] = useState(
    () => LESSONS.find((l) => !completed.includes(l.id))?.id ?? LESSONS[0].id,
  )
  const lesson = LESSONS.find((l) => l.id === lessonId) ?? LESSONS[0]
  const index = LESSONS.indexOf(lesson)

  const markComplete = useCallback(
    (id: string) => {
      if (!completed.includes(id)) setCompleted([...completed, id])
    },
    [completed, setCompleted],
  )

  return (
    <div className="flex min-h-screen flex-col bg-gray-100 text-gray-900">
      <AppBar />
      <div className="mx-auto flex w-full max-w-(--breakpoint-lg) grow flex-col gap-6 p-4 md:flex-row md:p-8">
        <nav className="shrink-0 md:w-64">
          <h1 className="mb-1 text-2xl font-semibold">Learn to read music</h1>
          <p className="mb-4 text-sm text-gray-600">
            {completed.length} of {LESSONS.length} lessons done
          </p>
          <ol className="flex flex-col gap-1">
            {LESSONS.map((l, i) => (
              <li key={l.id}>
                <button
                  onClick={() => setLessonId(l.id)}
                  className={clsx(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition',
                    l.id === lesson.id ? 'bg-violet-600 text-white' : 'bg-white hover:bg-violet-50',
                  )}
                >
                  <span
                    className={clsx(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                      completed.includes(l.id)
                        ? 'bg-green-500 text-white'
                        : l.id === lesson.id
                          ? 'bg-white/25'
                          : 'bg-gray-200',
                    )}
                  >
                    {completed.includes(l.id) ? '✓' : i + 1}
                  </span>
                  {l.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <main className="min-w-0 grow">
          <LessonView
            key={lesson.id}
            lesson={lesson}
            done={completed.includes(lesson.id)}
            onComplete={() => markComplete(lesson.id)}
            onNext={
              index < LESSONS.length - 1 ? () => setLessonId(LESSONS[index + 1].id) : undefined
            }
          />
        </main>
      </div>
    </div>
  )
}

function LessonView(props: {
  lesson: Lesson
  done: boolean
  onComplete: () => void
  onNext?: () => void
}) {
  const { lesson, ...quizProps } = props
  const demoItems: StaffItem[] =
    lesson.kind === 'notes'
      ? lesson.demo.map((note) => ({ type: 'note', note, label: note.name.replace(/\d/, '') }))
      : lesson.demo.map((symbol) => ({
          type: 'rhythm',
          symbol,
          label: RHYTHM_INFO[symbol].beats,
        }))

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-semibold">{lesson.title}</h2>
        <div className="mt-3 flex flex-col gap-2 text-gray-700">
          {lesson.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {lesson.mnemonic && (
          <p className="mt-3 inline-block rounded-md bg-violet-100 px-3 py-1 font-medium text-violet-800">
            {lesson.mnemonic}
          </p>
        )}
        {lesson.kind === 'rhythm' ? (
          <RhythmDemo lesson={lesson} />
        ) : (
          <div className="mt-4">
            <Staff clef={lesson.clef} items={demoItems} height={220} />
          </div>
        )}
      </section>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h3 className="mb-1 text-xl font-semibold">Practice</h3>
        {lesson.kind === 'notes' ? (
          <NoteQuiz lesson={lesson} {...quizProps} />
        ) : (
          <RhythmQuiz lesson={lesson} {...quizProps} />
        )}
      </section>
    </div>
  )
}

function RhythmDemo({ lesson }: { lesson: RhythmLesson }) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 md:grid-cols-4">
      {lesson.demo.map((symbol) => (
        <div key={symbol} className="flex flex-col items-center">
          <div className="w-full">
            <Staff clef={null} items={[{ type: 'rhythm', symbol }]} height={150} />
          </div>
          <span className="text-sm font-medium">{RHYTHM_INFO[symbol].name}</span>
          <span className="text-sm text-gray-500">{RHYTHM_INFO[symbol].beats} beat(s)</span>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Quiz plumbing shared by both lesson types.

type QuizProps = { done: boolean; onComplete: () => void; onNext?: () => void }
type Feedback = { correct: boolean; message: string } | null

function pick<T>(pool: T[], previous?: T): T {
  if (pool.length === 1) return pool[0]
  let next = pool[Math.floor(Math.random() * pool.length)]
  while (next === previous) next = pool[Math.floor(Math.random() * pool.length)]
  return next
}

function useQuizStats(onComplete: () => void) {
  const [streak, setStreak] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [total, setTotal] = useState(0)
  const record = (ok: boolean) => {
    setTotal((t) => t + 1)
    if (ok) setCorrect((c) => c + 1)
    const nextStreak = ok ? streak + 1 : 0
    setStreak(nextStreak)
    if (nextStreak >= GOAL_STREAK) onComplete()
  }
  return { streak, correct, total, record }
}

function Stats({ streak, correct, total }: { streak: number; correct: number; total: number }) {
  return (
    <div className="mb-2 flex items-center gap-4 text-sm text-gray-600">
      <span>
        Streak <b className="text-gray-900">{streak}</b> / {GOAL_STREAK}
      </span>
      <span>
        Correct{' '}
        <b className="text-gray-900">
          {correct}/{total}
        </b>
      </span>
    </div>
  )
}

function FeedbackBar(props: {
  feedback: Feedback
  done: boolean
  onNext?: () => void
  next: () => void
}) {
  const { feedback, done } = props
  return (
    <div className="mt-3 flex min-h-12 flex-wrap items-center gap-3">
      {feedback && (
        <span className={clsx('font-medium', feedback.correct ? 'text-green-600' : 'text-red-600')}>
          {feedback.message}
        </span>
      )}
      {feedback && !feedback.correct && (
        <button
          autoFocus
          onClick={props.next}
          className="rounded-md bg-violet-600 px-4 py-1.5 text-white hover:bg-violet-700"
        >
          Next
        </button>
      )}
      {done && (
        <span className="ml-auto flex items-center gap-3">
          <span className="font-medium text-green-600">Lesson complete ✓</span>
          {props.onNext && (
            <button
              onClick={props.onNext}
              className="rounded-md bg-green-600 px-4 py-1.5 text-white hover:bg-green-700"
            >
              Next lesson →
            </button>
          )}
        </span>
      )}
    </div>
  )
}

const choiceButton =
  'min-w-12 rounded-lg border border-gray-300 bg-white px-4 py-3 text-lg font-semibold transition hover:border-violet-500 hover:bg-violet-50 disabled:opacity-50'

// ---------------------------------------------------------------------------

function NoteQuiz({ lesson, done, onComplete, onNext }: QuizProps & { lesson: NoteLesson }) {
  const synth = useLazyStableRef(() => getSynthStub('acoustic_grand_piano'))
  const stats = useQuizStats(onComplete)
  const [question, setQuestion] = useState<NoteQuestion>(() => pick(lesson.pool))
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [accidental, setAccidental] = useState<Accidental | undefined>(undefined)
  const answered = feedback !== null

  const nextQuestion = useCallback(() => {
    setFeedback(null)
    setAccidental(undefined)
    setQuestion((prev) => pick(lesson.pool, prev))
  }, [lesson.pool])

  const advanceTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(advanceTimer.current), [])

  const submit = (ok: boolean) => {
    if (answered) return
    stats.record(ok)
    synth.playNote(question.midi, 0.7)
    setTimeout(() => synth.stopNote(question.midi), 700)
    if (ok) {
      setFeedback({ correct: true, message: `Yes, ${question.name}!` })
      advanceTimer.current = setTimeout(nextQuestion, 800)
    } else {
      setFeedback({ correct: false, message: `That was ${question.name}.` })
    }
  }

  const answerLetter = (letter: string) => {
    const delta = accidental === 'sharp' ? 1 : accidental === 'flat' ? -1 : 0
    const pc = (LETTER_PC[letter] + delta + 12) % 12
    submit(pc === question.midi % 12)
  }

  // A real MIDI keyboard works too: play the exact key.
  const submitRef = useRef(submit)
  submitRef.current = submit
  const questionRef = useRef(question)
  questionRef.current = question
  useEffect(() => {
    const handler = (e: MidiStateEvent) => {
      if (e.type !== 'down') return
      submitRef.current(e.note === questionRef.current.midi)
    }
    midiState.subscribe(handler)
    return () => midiState.unsubscribe(handler)
  }, [])

  return (
    <div>
      <p className="mb-2 text-gray-600">
        Which note is this? Click a letter
        {lesson.accidentals ? ' (add ♯ or ♭ first if needed)' : ''}, or play it on a connected MIDI
        keyboard.
      </p>
      <Stats {...stats} />
      <div className="rounded-lg border border-gray-200 bg-white">
        <Staff
          clef={question.clef}
          height={240}
          items={[
            {
              type: 'note',
              note: question,
              color: feedback ? (feedback.correct ? '#16a34a' : '#dc2626') : 'black',
            },
          ]}
        />
      </div>
      {lesson.accidentals && (
        <div className="mt-4 flex gap-2">
          {(
            [
              ['flat', '♭'],
              [undefined, '♮'],
              ['sharp', '♯'],
            ] as const
          ).map(([value, symbol]) => (
            <button
              key={symbol}
              disabled={answered}
              onClick={() => setAccidental(value)}
              className={clsx(
                choiceButton,
                accidental === value && 'border-violet-600 bg-violet-100',
              )}
              aria-pressed={accidental === value}
            >
              {symbol}
            </button>
          ))}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {LETTERS.map((l) => (
          <button
            key={l}
            disabled={answered}
            onClick={() => answerLetter(l)}
            className={choiceButton}
          >
            {l}
          </button>
        ))}
      </div>
      <FeedbackBar feedback={feedback} done={done} onNext={onNext} next={nextQuestion} />
    </div>
  )
}

function RhythmQuiz({ lesson, done, onComplete, onNext }: QuizProps & { lesson: RhythmLesson }) {
  const stats = useQuizStats(onComplete)
  const [symbol, setSymbol] = useState<RhythmSymbol>(() => pick(lesson.pool))
  const [feedback, setFeedback] = useState<Feedback>(null)
  const answered = feedback !== null
  const advanceTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(advanceTimer.current), [])

  const nextQuestion = useCallback(() => {
    setFeedback(null)
    setSymbol((prev) => pick(lesson.pool, prev))
  }, [lesson.pool])

  const answer = (beats: string) => {
    const info = RHYTHM_INFO[symbol]
    const ok = beats === info.beats
    stats.record(ok)
    if (ok) {
      setFeedback({
        correct: true,
        message: `Yes, a ${info.name.toLowerCase()} is ${info.beats} beat(s).`,
      })
      advanceTimer.current = setTimeout(nextQuestion, 900)
    } else {
      setFeedback({
        correct: false,
        message: `That is a ${info.name.toLowerCase()}: ${info.beats} beat(s).`,
      })
    }
  }

  return (
    <div>
      <p className="mb-2 text-gray-600">How many beats does this last (in 4/4 time)?</p>
      <Stats {...stats} />
      <div className="rounded-lg border border-gray-200 bg-white">
        <Staff
          clef={null}
          height={200}
          items={[
            {
              type: 'rhythm',
              symbol,
              color: feedback ? (feedback.correct ? '#16a34a' : '#dc2626') : 'black',
            },
          ]}
        />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {BEAT_CHOICES.map((b) => (
          <button key={b} disabled={answered} onClick={() => answer(b)} className={choiceButton}>
            {b}
          </button>
        ))}
      </div>
      <FeedbackBar feedback={feedback} done={done} onNext={onNext} next={nextQuestion} />
    </div>
  )
}
