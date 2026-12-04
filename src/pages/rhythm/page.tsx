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

type Pattern = { id: string; name: string; hint: string; onsets: number[] }

// Onset positions inside one 4-beat bar, in beats.
const PATTERNS: Pattern[] = [
  { id: 'quarters', name: 'Four steady beats', hint: '1  2  3  4', onsets: [0, 1, 2, 3] },
  { id: 'half', name: 'Long note, then two short', hint: '1 - 2 -  3  4', onsets: [0, 2, 3] },
  { id: 'rest', name: 'With a rest', hint: '1  2  3  (rest)', onsets: [0, 1, 2] },
  {
    id: 'eighths',
    name: 'Fast notes (eighths)',
    hint: '1 and 2 and 3 and 4 and',
    onsets: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
  },
  { id: 'sync', name: 'Off the beat', hint: '1  2 and  3  4', onsets: [0, 1, 1.5, 3] },
]

const BARS = 4
const BEATS = 4
const COUNT_IN = 4
const WINDOW_MS = 180

type Result = { expectedMs: number; offsetMs: number | null }

export default function RhythmPage() {
  usePianoSound()
  useReleaseOnUnmount()
  const [settings, setSettings] = usePersistedState('rhythmSettings', {
    patternId: 'quarters',
    bpm: 70,
  })
  const pattern = PATTERNS.find((p) => p.id === settings.patternId) ?? PATTERNS[0]
  const click = useLazyStableRef(() => getSynthStub('woodblock', { metronome: true }))
  const accent = useLazyStableRef(() => getSynthStub('agogo', { metronome: true }))

  const [running, setRunning] = useState(false)
  const [beat, setBeat] = useState<number | null>(null) // absolute beat index incl. count-in
  const [results, setResults] = useState<Result[] | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const startAt = useRef(0)
  const taps = useRef<number[]>([])
  const msPerBeat = 60000 / settings.bpm

  function clearTimers() {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  useEffect(() => clearTimers, [])

  const expected = () => {
    const out: number[] = []
    for (let bar = 0; bar < BARS; bar++)
      for (const o of pattern.onsets) out.push((COUNT_IN + bar * BEATS + o) * msPerBeat)
    return out
  }

  function finish() {
    const exp = expected()
    const used = new Set<number>()
    const res: Result[] = exp.map((e) => {
      let bestIdx = -1
      let bestDiff = Infinity
      taps.current.forEach((t, i) => {
        if (used.has(i)) return
        const d = t - e
        if (Math.abs(d) < Math.abs(bestDiff)) {
          bestDiff = d
          bestIdx = i
        }
      })
      if (bestIdx >= 0 && Math.abs(bestDiff) <= WINDOW_MS) {
        used.add(bestIdx)
        return { expectedMs: e, offsetMs: bestDiff }
      }
      return { expectedMs: e, offsetMs: null }
    })
    setResults(res)
    setRunning(false)
    setBeat(null)
  }

  function start() {
    clearTimers()
    taps.current = []
    setResults(null)
    setRunning(true)
    const t0 = performance.now() + 400
    startAt.current = t0
    const totalBeats = (COUNT_IN + BARS * BEATS) as number
    for (let b = 0; b < totalBeats; b++) {
      const at = Math.max(0, t0 + b * msPerBeat - performance.now())
      timers.current.push(
        setTimeout(() => {
          setBeat(b)
          ;(b % BEATS === 0 ? accent : click).playNote(b % BEATS === 0 ? 70 : 55)
        }, at),
      )
    }
    timers.current.push(setTimeout(finish, t0 + totalBeats * msPerBeat + 300 - performance.now()))
  }

  function stop() {
    clearTimers()
    setRunning(false)
    setBeat(null)
  }

  // Any key, MIDI note, on-screen tap, or space bar counts as a tap.
  useNoteEvents((e) => {
    if (e.type === 'down' && running) taps.current.push(performance.now() - startAt.current)
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      const el = e.target as HTMLElement
      if (el?.tagName === 'SELECT' || el?.tagName === 'INPUT' || el?.tagName === 'BUTTON') return
      e.preventDefault()
      midiState.press(60, 80)
      setTimeout(() => midiState.release(60), 120)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const tap = () => {
    midiState.press(60, 80)
    setTimeout(() => midiState.release(60), 120)
  }

  const hits = results?.filter((r) => r.offsetMs !== null) ?? []
  const avg = hits.length
    ? Math.round(hits.reduce((s, r) => s + (r.offsetMs as number), 0) / hits.length)
    : 0
  const countingIn = beat !== null && beat < COUNT_IN
  const currentBar = beat !== null && beat >= COUNT_IN ? Math.floor((beat - COUNT_IN) / BEATS) : -1

  return (
    <PracticeShell>
      <Panel title="Rhythm: play in time">
        <p className="mb-4 max-w-prose text-gray-700">
          Right notes at the wrong time sound wrong. Listen to the click, count <b>1 2 3 4</b>, and
          tap with it. Use <b>Space</b>, the big button, or any piano key. You get 4 beats of
          count-in, then {BARS} bars.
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
        <div className="mb-4 grid grid-cols-4 gap-2">
          {Array.from({ length: BEATS }, (_, i) => {
            const active = beat !== null && beat % BEATS === i
            return (
              <div
                key={i}
                className={clsx(
                  'rounded-lg py-4 text-center text-2xl font-bold transition',
                  active
                    ? countingIn
                      ? 'bg-amber-400 text-white'
                      : 'bg-violet-600 text-white'
                    : 'bg-gray-100 text-gray-400',
                )}
              >
                {i + 1}
              </div>
            )
          })}
        </div>
        <div className="mb-4 h-5 text-center text-sm text-gray-600">
          {running && (countingIn ? 'Count-in. Listen…' : `Bar ${currentBar + 1} of ${BARS}`)}
        </div>

        <button
          onPointerDown={(e) => {
            e.preventDefault()
            tap()
          }}
          className="w-full rounded-xl bg-violet-100 py-10 text-xl font-semibold text-violet-800 select-none hover:bg-violet-200 active:bg-violet-300"
        >
          Tap here
        </button>
      </Panel>

      {results && (
        <Panel title="How did you do?">
          <p className="mb-3 text-lg">
            <b>
              {hits.length} of {results.length}
            </b>{' '}
            notes on time.
            {hits.length > 0 && (
              <span className="text-gray-600">
                {' '}
                On average you were {Math.abs(avg)} ms {avg > 0 ? 'late' : 'early'}.
              </span>
            )}
          </p>
          <div className="flex flex-wrap gap-1">
            {results.map((r, i) => (
              <span
                key={i}
                title={r.offsetMs === null ? 'Missed' : `${Math.round(r.offsetMs)} ms`}
                className={clsx(
                  'rounded px-2 py-1 text-xs font-medium',
                  r.offsetMs === null
                    ? 'bg-red-100 text-red-700'
                    : Math.abs(r.offsetMs) < 80
                      ? 'bg-green-100 text-green-700'
                      : 'bg-amber-100 text-amber-700',
                )}
              >
                {r.offsetMs === null
                  ? 'miss'
                  : r.offsetMs > 0
                    ? `+${Math.round(r.offsetMs)}`
                    : Math.round(r.offsetMs)}
              </span>
            ))}
          </div>
          <p className="mt-3 text-sm text-gray-600">
            Green is on the beat, orange is a bit off, red is missed. Minus means early, plus means
            late.
          </p>
        </Panel>
      )}
    </PracticeShell>
  )
}
