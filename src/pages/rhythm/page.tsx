import midiState from '@/features/midi'
import { usePersistedState } from '@/features/persist'
import { useNoteEvents, usePianoSound, useReleaseOnUnmount } from '@/features/practice/hooks'
import {
  buttonClass,
  Field,
  ghostButtonClass,
  Panel,
  PracticeShell,
  selectClass,
} from '@/features/practice/ui'
import { getSynthStub } from '@/features/synth'
import { useLazyStableRef } from '@/hooks'
import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { scoreNotes, TimedNote } from './scoring'

type Pattern = {
  id: string
  name: string
  hint: string
  notes: { onset: number; duration: number }[]
}
const PATTERNS: Pattern[] = [
  {
    id: 'quarters',
    name: 'Four steady beats',
    hint: '1  2  3  4 (each note: 1 beat)',
    notes: [0, 1, 2, 3].map((onset) => ({ onset, duration: 1 })),
  },
  {
    id: 'half',
    name: 'Long note, then two short',
    hint: '1 — (hold 2 beats)  3  4',
    notes: [
      { onset: 0, duration: 2 },
      { onset: 2, duration: 1 },
      { onset: 3, duration: 1 },
    ],
  },
  {
    id: 'rest',
    name: 'With a rest',
    hint: '1  2  3  (rest on 4)',
    notes: [0, 1, 2].map((onset) => ({ onset, duration: 1 })),
  },
  {
    id: 'eighths',
    name: 'Fast notes (eighths)',
    hint: '1 and 2 and 3 and 4 and (each: ½ beat)',
    notes: Array.from({ length: 8 }, (_, i) => ({ onset: i / 2, duration: 0.5 })),
  },
  {
    id: 'sync',
    name: 'Off the beat',
    hint: '1  2 and  3  4 (hold each ½ beat)',
    notes: [0, 1, 1.5, 3].map((onset) => ({ onset, duration: 0.5 })),
  },
]

const BARS = 4
const BEATS = 4
const COUNT_IN = 4
const WINDOW_MS = 180
const PASS_RATE = 0.8
type Result = ReturnType<typeof scoreNotes>

export default function RhythmPage() {
  usePianoSound()
  useReleaseOnUnmount()
  const [settings, setSettings] = usePersistedState('rhythmSettings', {
    patternId: 'quarters',
    bpm: 70,
  })
  const pattern = PATTERNS.find((p) => p.id === settings.patternId) ?? PATTERNS[0]
  const [passed, setPassed] = usePersistedState<string[]>('rhythmPassed', [])
  const [running, setRunning] = useState(false)
  const [beat, setBeat] = useState<number | null>(null)
  const [results, setResults] = useState<Result | null>(null)
  const click = useLazyStableRef(() => getSynthStub('woodblock', { metronome: true }))
  const accent = useLazyStableRef(() => getSynthStub('agogo', { metronome: true }))
  const runRef = useRef({ active: false, startAt: 0, bpm: 70, pattern: PATTERNS[0] })
  const played = useRef<{ startMs: number; endMs: number }[]>([])
  const held = useRef(new Map<number, number>())
  const raf = useRef<number | null>(null)
  const lastBeat = useRef(-1)
  const msPerBeat = 60000 / settings.bpm

  function finish() {
    if (!runRef.current.active) return
    if (raf.current !== null) cancelAnimationFrame(raf.current)
    raf.current = null
    const endMs = performance.now() - runRef.current.startAt
    for (const [note, startMs] of held.current) {
      played.current.push({ startMs, endMs })
      held.current.delete(note)
    }
    runRef.current.active = false
    setRunning(false)
    setBeat(null)
    const { bpm, pattern: activePattern } = runRef.current
    const beatMs = 60000 / bpm
    const expected: TimedNote[] = Array.from({ length: BARS }, (_, bar) =>
      activePattern.notes.map((note) => ({
        onsetMs: (COUNT_IN + bar * BEATS + note.onset) * beatMs,
        durationMs: note.duration * beatMs,
      })),
    ).flat()
    const scored = scoreNotes(expected, played.current, WINDOW_MS)
    setResults(scored)
    const good = scored.filter(
      (r) =>
        r.offsetMs !== null &&
        r.durationErrorMs !== null &&
        Math.abs(r.durationErrorMs) <= WINDOW_MS,
    ).length
    if (scored.length && good / scored.length >= PASS_RATE && !passed.includes(activePattern.id)) {
      setPassed([...passed, activePattern.id])
    }
  }

  function stop() {
    runRef.current.active = false
    if (raf.current !== null) cancelAnimationFrame(raf.current)
    raf.current = null
    for (const note of held.current.keys()) midiState.release(note)
    held.current.clear()
    setRunning(false)
    setBeat(null)
  }

  function start() {
    if (raf.current !== null) cancelAnimationFrame(raf.current)
    played.current = []
    held.current.clear()
    lastBeat.current = -1
    runRef.current = { active: true, startAt: performance.now() + 400, bpm: settings.bpm, pattern }
    setResults(null)
    setRunning(true)
    const totalBeats = COUNT_IN + BARS * BEATS
    const tick = (now: number) => {
      const run = runRef.current
      if (!run.active) return
      const elapsed = now - run.startAt
      const current = Math.floor(elapsed / (60000 / run.bpm))
      if (current !== lastBeat.current && current >= 0 && current < totalBeats) {
        lastBeat.current = current
        setBeat(current)
        ;(current % BEATS === 0 ? accent : click).playNote(current % BEATS === 0 ? 70 : 55)
      }
      if (elapsed >= totalBeats * (60000 / run.bpm) + 300) {
        finish()
        return
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }

  useEffect(
    () => () => {
      runRef.current.active = false
      if (raf.current !== null) cancelAnimationFrame(raf.current)
      for (const note of held.current.keys()) midiState.release(note)
    },
    [],
  )

  useNoteEvents((event) => {
    if (!runRef.current.active) return
    const time = performance.now() - runRef.current.startAt
    if (event.type === 'down') {
      if (!held.current.has(event.note)) held.current.set(event.note, time)
    } else {
      const startMs = held.current.get(event.note)
      if (startMs !== undefined) {
        played.current.push({ startMs, endMs: time })
        held.current.delete(event.note)
      }
    }
  })

  useEffect(() => {
    const releaseSpace = () => midiState.release(60)
    const releaseAll = () => {
      for (const note of midiState.getPressedNotes().keys()) midiState.release(note)
      held.current.clear()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return
      const el = event.target as HTMLElement
      if (el?.tagName === 'SELECT' || el?.tagName === 'INPUT' || el?.tagName === 'BUTTON') return
      event.preventDefault()
      midiState.press(60, 80)
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') releaseSpace()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releaseAll)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', releaseAll)
      releaseSpace()
    }
  }, [])

  const hits = results?.filter((r) => r.offsetMs !== null) ?? []
  const passedRun =
    !!results?.length &&
    results.filter(
      (r) =>
        r.offsetMs !== null &&
        r.durationErrorMs !== null &&
        Math.abs(r.durationErrorMs) <= WINDOW_MS,
    ).length /
      results.length >=
      PASS_RATE
  const countingIn = beat !== null && beat < COUNT_IN
  const currentBar = beat !== null && beat >= COUNT_IN ? Math.floor((beat - COUNT_IN) / BEATS) : -1
  const next = PATTERNS[PATTERNS.indexOf(pattern) + 1]

  const releaseTap = () => midiState.release(60)
  return (
    <PracticeShell>
      <Panel title="Rhythm: play in time">
        <p className="mb-4 max-w-prose text-gray-700">
          Listen to the click, count <b>1 2 3 4</b>, and tap with it. Use <b>Space</b>, the big
          button, or any piano key. You get 4 beats of count-in, then {BARS} bars.
        </p>
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <Field label="Pattern">
            <select
              className={selectClass}
              value={pattern.id}
              disabled={running}
              onChange={(e) => {
                setSettings({ ...settings, patternId: e.target.value })
                setResults(null)
              }}
            >
              {PATTERNS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Tempo: ${settings.bpm} BPM`}>
            <input
              type="range"
              min={40}
              max={120}
              value={settings.bpm}
              disabled={running}
              onChange={(e) => setSettings({ ...settings, bpm: Number(e.target.value) })}
            />
          </Field>
          {running ? (
            <button className={ghostButtonClass} onClick={stop}>
              Stop
            </button>
          ) : (
            <button className={buttonClass} onClick={start}>
              Start
            </button>
          )}
        </div>
        <div className="mb-2 text-center font-mono text-lg text-gray-700">{pattern.hint}</div>
        <p className="mb-4 text-center text-sm text-gray-600">
          Goal: at least 80% of notes within ±180 ms for both timing and hold length.
        </p>
        <div className="mb-4 grid grid-cols-4 gap-2">
          {Array.from({ length: BEATS }, (_, i) => (
            <div
              key={i}
              className={clsx(
                'rounded-lg py-4 text-center text-2xl font-bold transition',
                beat !== null && beat % BEATS === i
                  ? countingIn
                    ? 'bg-amber-400 text-white'
                    : 'bg-violet-600 text-white'
                  : 'bg-gray-100 text-gray-400',
              )}
            >
              {i + 1}
            </div>
          ))}
        </div>
        <div className="mb-4 h-5 text-center text-sm text-gray-600">
          {running && (countingIn ? 'Count-in. Listen…' : `Bar ${currentBar + 1} of ${BARS}`)}
        </div>
        <button
          onPointerDown={(e) => {
            e.preventDefault()
            e.currentTarget.setPointerCapture(e.pointerId)
            midiState.press(60, 80)
          }}
          onPointerUp={releaseTap}
          onPointerCancel={releaseTap}
          onPointerLeave={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) releaseTap()
          }}
          className="w-full rounded-xl bg-violet-100 py-10 text-xl font-semibold text-violet-800 select-none hover:bg-violet-200 active:bg-violet-300"
        >
          Tap here
        </button>
      </Panel>
      {results && (
        <Panel title="How did you do?">
          <p className="mb-3 text-lg">
            <b className={passedRun ? 'text-green-700' : 'text-red-700'}>
              {passedRun ? 'Passed' : 'Try again'}
            </b>{' '}
            — {hits.length} of {results.length} notes on time.
          </p>
          <ol className="flex flex-col gap-1">
            {results.map((r, i) => (
              <li key={i} className="rounded bg-gray-50 px-3 py-2 text-sm">
                Note {i + 1}:{' '}
                {r.offsetMs === null
                  ? 'missed'
                  : `${r.offsetMs > 0 ? '+' : ''}${Math.round(r.offsetMs)} ms timing`}
                ;{' '}
                {r.durationErrorMs === null
                  ? 'no hold recorded'
                  : `${r.durationErrorMs > 0 ? '+' : ''}${Math.round(r.durationErrorMs)} ms hold length`}{' '}
                (target {Math.round(r.expectedDurationMs)} ms)
              </li>
            ))}
          </ol>
          {passedRun && next && (
            <button
              className={`${buttonClass} mt-4`}
              onClick={() => {
                setSettings({ ...settings, patternId: next.id })
                setResults(null)
              }}
            >
              Next pattern: {next.name}
            </button>
          )}
          {passedRun && !next && (
            <Link className={clsx(buttonClass, 'mt-4 no-underline')} to="/beats">
              Continue to Beat making
            </Link>
          )}
        </Panel>
      )}
    </PracticeShell>
  )
}
