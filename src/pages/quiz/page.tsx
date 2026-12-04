import midiState from '@/features/midi'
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
} from '@/features/practice/ui'
import { getSynthStub } from '@/features/synth'
import { notesInRange } from '@/features/theory/chords'
import { useLazyStableRef } from '@/hooks'
import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Staff } from '../learn/Staff'
import { CATEGORIES, Category, makeQuestion, Question } from './questions'

type Settings = { categories: Category[]; count: number }
type Stats = Partial<Record<Category, { right: number; total: number }>>
type Round = { question: Question; correct: boolean }

const DEFAULTS: Settings = { categories: CATEGORIES.map((c) => c.id), count: 10 }
const KEY_FROM = 48
const KEY_TO = 83
/** Wait this long after the last key before judging a chord. */
const CHORD_IDLE_MS = 600
const TAPS_NEEDED = 5
const TAP_TOLERANCE = 0.12

export default function QuizPage() {
  const [settings, setSettings] = usePersistedState<Settings>('quizSettings', DEFAULTS)
  const [stats, setStats] = usePersistedState<Stats>('quizStats', {})
  const [rounds, setRounds] = useState<Round[] | null>(null) // finished answers
  const [question, setQuestion] = useState<Question | null>(null)
  const [finished, setFinished] = useState(false)
  const [qid, setQid] = useState(0)

  const categories = settings.categories.length ? settings.categories : DEFAULTS.categories

  function start() {
    setRounds([])
    setFinished(false)
    setQid(0)
    setQuestion(makeQuestion(categories))
  }

  function record(correct: boolean) {
    if (!question) return
    setRounds((r) => [...(r ?? []), { question, correct }])
    const prev = stats[question.category] ?? { right: 0, total: 0 }
    setStats({
      ...stats,
      [question.category]: { right: prev.right + (correct ? 1 : 0), total: prev.total + 1 },
    })
  }

  function next() {
    const answered = rounds?.length ?? 0
    if (settings.count > 0 && answered >= settings.count) {
      setFinished(true)
      setQuestion(null)
      return
    }
    setQid(qid + 1)
    setQuestion(makeQuestion(categories, Math.random, question?.category))
  }

  function endNow() {
    setFinished(true)
    setQuestion(null)
  }

  if (rounds && finished) {
    return (
      <PracticeShell>
        <Results
          rounds={rounds}
          onAgain={start}
          onSetup={() => {
            setRounds(null)
            setFinished(false)
          }}
        />
      </PracticeShell>
    )
  }

  if (rounds && question) {
    return (
      <PracticeShell>
        <Asking
          // A fresh component per question resets all per-question state.
          key={qid}
          question={question}
          index={qid}
          total={settings.count}
          score={rounds.filter((r) => r.correct).length}
          onAnswered={record}
          onNext={next}
          onEnd={endNow}
          isLast={settings.count > 0 && qid + 1 >= settings.count}
        />
      </PracticeShell>
    )
  }

  return (
    <PracticeShell>
      <Panel title="Quiz">
        <p className="mb-4 max-w-prose text-gray-700">
          Random questions from everything you have learned: reading notes, clefs, rhythm, tempo,
          keys, chords and scales. Pick what to include.
        </p>
        <div className="mb-5 grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map((c) => {
            const on = categories.includes(c.id)
            const s = stats[c.id]
            return (
              <label
                key={c.id}
                className={clsx(
                  'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition',
                  on ? 'border-violet-500 bg-violet-50' : 'border-gray-200 bg-white',
                )}
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={on}
                  onChange={() =>
                    setSettings({
                      ...settings,
                      categories: on ? categories.filter((x) => x !== c.id) : [...categories, c.id],
                    })
                  }
                />
                <span className="flex-1">
                  <span className="block font-medium">{c.label}</span>
                  <span className="block text-sm text-gray-600">{c.blurb}</span>
                </span>
                {s && s.total > 0 && (
                  <span className="text-sm text-gray-500" title="All-time accuracy">
                    {Math.round((100 * s.right) / s.total)}%
                  </span>
                )}
              </label>
            )
          })}
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Questions">
            <select
              className={selectClass}
              value={settings.count}
              onChange={(e) => setSettings({ ...settings, count: Number(e.target.value) })}
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={0}>Keep going until I stop</option>
            </select>
          </Field>
          <button
            className={buttonClass}
            disabled={settings.categories.length === 0}
            onClick={start}
          >
            Start quiz
          </button>
          <button
            className={ghostButtonClass}
            onClick={() => setSettings({ ...settings, categories: DEFAULTS.categories })}
          >
            Select all
          </button>
        </div>
        {settings.categories.length === 0 && (
          <p className="mt-3 text-sm text-red-600">Pick at least one topic.</p>
        )}
      </Panel>
    </PracticeShell>
  )
}

function Asking(props: {
  question: Question
  index: number
  total: number
  score: number
  isLast: boolean
  onAnswered: (correct: boolean) => void
  onNext: () => void
  onEnd: () => void
}) {
  const { question, index, total, score, isLast } = props
  const { answer } = question
  const [result, setResult] = useState<'right' | 'wrong' | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [played, setPlayed] = useState<string | null>(null)
  usePianoSound()
  useReleaseOnUnmount()

  function resolve(correct: boolean) {
    if (result) return
    setResult(correct ? 'right' : 'wrong')
    props.onAnswered(correct)
  }

  // Keyboard answers: collect notes until the player pauses, then judge the set.
  const collected = useRef(new Set<number>())
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const taps = useRef<number[]>([])
  const [tapCount, setTapCount] = useState(0)
  function handleTap() {
    if (result || answer.type !== 'tap') return
    const now = performance.now()
    const last = taps.current[taps.current.length - 1]
    // A long pause means a fresh start.
    if (last !== undefined && now - last > (60000 / answer.bpm) * 2.5) taps.current = []
    taps.current.push(now)
    setTapCount(taps.current.length)
    if (taps.current.length < TAPS_NEEDED) return
    const t = taps.current
    const avg = (t[t.length - 1] - t[0]) / (t.length - 1)
    const tapped = Math.round(60000 / avg)
    const ok = Math.abs(tapped - answer.bpm) / answer.bpm <= TAP_TOLERANCE
    setPlayed(`You tapped about ${tapped} BPM.`)
    resolve(ok)
  }
  useEffect(() => {
    if (answer.type !== 'tap') return
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT') return
      e.preventDefault()
      midiState.press(60, 80)
      setTimeout(() => midiState.release(60), 100)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [answer.type])

  useNoteEvents((e) => {
    if (e.type === 'down' && answer.type === 'tap') handleTap()
    if (e.type !== 'down' || result || answer.type !== 'play') return
    collected.current.add(e.note % 12)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const got = [...collected.current].sort((a, b) => a - b)
      const want = [...answer.pcs].sort((a, b) => a - b)
      const ok = got.length === want.length && got.every((n, i) => n === want[i])
      collected.current = new Set()
      if (!ok) setPlayed(`You played ${describe(got)}.`)
      resolve(ok)
    }, CHORD_IDLE_MS)
  })

  const highlights = useMemo(() => {
    const m = new Map<number, string>()
    if (result && answer.type === 'play') {
      for (const n of notesInRange(answer.pcs, KEY_FROM, KEY_TO)) m.set(n, '#bbf7d0')
    }
    return m
  }, [result, answer])

  const color = result ? (result === 'right' ? '#16a34a' : '#dc2626') : 'black'

  return (
    <Panel
      title={
        <span className="flex items-baseline justify-between gap-4">
          <span>{question.prompt}</span>
          <span className="text-sm font-normal text-gray-500">
            {total > 0 ? `${index + 1} of ${total}` : `Question ${index + 1}`} · {score} right
          </span>
        </span>
      }
    >
      {question.visual.kind === 'note' && (
        <div className="mb-4 rounded-lg border border-gray-200 bg-white">
          <Staff
            clef={question.visual.note.clef}
            height={220}
            items={[{ type: 'note', note: question.visual.note, color }]}
          />
        </div>
      )}
      {question.visual.kind === 'rhythm' && (
        <div className="mb-4 rounded-lg border border-gray-200 bg-white">
          <Staff
            clef={null}
            height={150}
            items={[{ type: 'rhythm', symbol: question.visual.symbol, color }]}
          />
        </div>
      )}
      {question.visual.kind === 'clicks' && <Clicks bpm={question.visual.bpm} />}
      {question.visual.kind === 'sound' && <Listen notes={question.visual.notes} />}

      {answer.type === 'choice' ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {answer.choices.map((text, i) => {
            const isCorrect = i === answer.correct
            return (
              <button
                key={text}
                disabled={result !== null}
                onClick={() => {
                  setPicked(i)
                  resolve(isCorrect)
                }}
                className={clsx(
                  'rounded-lg border-2 px-4 py-3 text-left text-lg font-medium transition',
                  result === null && 'border-gray-300 bg-white hover:border-violet-500',
                  result !== null && isCorrect && 'border-green-600 bg-green-100',
                  result !== null && !isCorrect && picked === i && 'border-red-500 bg-red-100',
                  result !== null && !isCorrect && picked !== i && 'border-gray-200 opacity-60',
                )}
              >
                {text}
              </button>
            )
          })}
        </div>
      ) : answer.type === 'tap' ? (
        <>
          <p className="mb-2 text-sm text-gray-600">
            Tap the button, press Space, or play any key.{' '}
            {tapCount > 0 && !result && `Tap ${tapCount} of ${TAPS_NEEDED}.`}
          </p>
          <button
            disabled={result !== null}
            onPointerDown={(e) => {
              e.preventDefault()
              midiState.press(60, 80)
              setTimeout(() => midiState.release(60), 100)
            }}
            className="w-full rounded-xl bg-violet-100 py-10 text-xl font-semibold text-violet-800 select-none hover:bg-violet-200 active:bg-violet-300 disabled:opacity-50"
          >
            Tap here
          </button>
        </>
      ) : (
        <>
          <p className="mb-2 text-sm text-gray-600">
            Play it on your keyboard or click the keys. Any octave works.
          </p>
          <Keyboard from={KEY_FROM} to={KEY_TO} highlights={highlights} />
        </>
      )}

      {result && (
        <div
          className={clsx(
            'mt-4 rounded-lg p-4',
            result === 'right' ? 'bg-green-100 text-green-900' : 'bg-red-50 text-red-900',
          )}
        >
          <b>{result === 'right' ? 'Correct!' : 'Not quite.'}</b> {question.explanation}
          {played && result === 'wrong' && <div className="mt-1 text-sm">{played}</div>}
        </div>
      )}

      <div className="mt-4 flex flex-wrap justify-between gap-3">
        <button className={ghostButtonClass} onClick={props.onEnd}>
          Finish
        </button>
        <div className="flex gap-2">
          {!result && answer.type !== 'choice' && (
            <button className={ghostButtonClass} onClick={() => resolve(false)}>
              Show me
            </button>
          )}
          {result && (
            <button className={buttonClass} onClick={props.onNext} autoFocus>
              {isLast ? 'See results' : 'Next'}
            </button>
          )}
        </div>
      </div>
    </Panel>
  )
}

const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
const describe = (pcs: number[]) => pcs.map((p) => NAMES[p]).join(' ')

/** Eight clicks at the given tempo, with a Hear again button. */
function Clicks({ bpm }: { bpm: number }) {
  const click = useLazyStableRef(() => getSynthStub('woodblock', { metronome: true }))
  const accent = useLazyStableRef(() => getSynthStub('agogo', { metronome: true }))
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const [beat, setBeat] = useState<number | null>(null)

  function play() {
    timers.current.forEach(clearTimeout)
    timers.current = []
    const ms = 60000 / bpm
    for (let i = 0; i < 8; i++) {
      timers.current.push(
        setTimeout(() => {
          setBeat(i)
          ;(i % 4 === 0 ? accent : click).playNote(i % 4 === 0 ? 70 : 55)
          if (i === 7) timers.current.push(setTimeout(() => setBeat(null), ms * 0.6))
        }, i * ms),
      )
    }
  }
  useEffect(() => {
    play()
    return () => timers.current.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="mb-4 flex items-center gap-4 rounded-lg bg-violet-50 p-4">
      <button className={buttonClass} onClick={play}>
        ▶ Hear again
      </button>
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: 8 }, (_, i) => (
          <span
            key={i}
            className={clsx('h-4 w-4 rounded-full', beat === i ? 'bg-violet-600' : 'bg-violet-200')}
          />
        ))}
      </div>
    </div>
  )
}

/** Plays notes through the piano, once on show and again on request. */
function Listen({ notes }: { notes: { midi: number; at: number }[] }) {
  const synth = useLazyStableRef(() => getSynthStub('acoustic_grand_piano'))
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const [playing, setPlaying] = useState(false)

  function play() {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setPlaying(true)
    for (const n of notes) {
      timers.current.push(setTimeout(() => synth.playNote(n.midi, 90), n.at))
    }
    const end = Math.max(...notes.map((n) => n.at)) + 1500
    timers.current.push(
      setTimeout(() => {
        notes.forEach((n) => synth.stopNote(n.midi))
        setPlaying(false)
      }, end),
    )
  }
  useEffect(() => {
    play()
    return () => timers.current.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="mb-4 flex items-center gap-4 rounded-lg bg-violet-50 p-4">
      <button className={buttonClass} onClick={play}>
        ▶ Hear again
      </button>
      <span className="text-sm text-gray-600">
        {playing ? 'Listening…' : 'Listen as often as you like.'}
      </span>
    </div>
  )
}

function Results(props: { rounds: Round[]; onAgain: () => void; onSetup: () => void }) {
  const { rounds } = props
  const right = rounds.filter((r) => r.correct).length
  const pct = rounds.length ? Math.round((100 * right) / rounds.length) : 0
  const byCat = CATEGORIES.map((c) => {
    const mine = rounds.filter((r) => r.question.category === c.id)
    return { ...c, total: mine.length, right: mine.filter((r) => r.correct).length }
  }).filter((c) => c.total > 0)
  const missed = rounds.filter((r) => !r.correct)
  const verdict =
    pct >= 90
      ? 'Excellent!'
      : pct >= 70
        ? 'Good work.'
        : pct >= 40
          ? 'Getting there.'
          : 'Keep practicing.'

  return (
    <>
      <Panel title="Results">
        <div className="mb-4 text-center">
          <div className="text-5xl font-bold text-violet-700">
            {right} / {rounds.length}
          </div>
          <div className="text-gray-600">
            {pct}% · {verdict}
          </div>
        </div>
        <ul className="mb-4 flex flex-col gap-2">
          {byCat.map((c) => (
            <li key={c.id} className="flex items-center gap-3 text-sm">
              <span className="w-32 shrink-0 font-medium">{c.label}</span>
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-gray-200">
                <span
                  className="block h-full bg-violet-500"
                  style={{ width: `${(100 * c.right) / c.total}%` }}
                />
              </span>
              <span className="w-12 text-right text-gray-600">
                {c.right}/{c.total}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <button className={buttonClass} onClick={props.onAgain}>
            Play again
          </button>
          <button className={ghostButtonClass} onClick={props.onSetup}>
            Change topics
          </button>
        </div>
      </Panel>
      {missed.length > 0 && (
        <Panel title="Review what you missed">
          <ul className="flex flex-col gap-3">
            {missed.map((r, i) => (
              <li key={i} className="text-sm">
                <div className="font-medium">{r.question.prompt}</div>
                <div className="text-gray-600">{r.question.explanation}</div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  )
}
