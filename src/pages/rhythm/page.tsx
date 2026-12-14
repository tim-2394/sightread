import { HelpTip, Slider } from '@/components'
import midiState from '@/features/midi'
import { usePersistedState } from '@/features/persist'
import { useNoteEvents, usePianoSound, useReleaseOnUnmount } from '@/features/practice/hooks'
import { LevelOverview } from '@/features/practice/LevelOverview'
import {
  buttonClass,
  Control,
  ghostButtonClass,
  Panel,
  PracticeShell,
} from '@/features/practice/ui'
import { getSynthStub } from '@/features/synth'
import { useLazyStableRef } from '@/hooks'
import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { isAcceptedPress, isGood, isPass, scoreNotes, TimedNote } from './scoring'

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
type Result = ReturnType<typeof scoreNotes>

export default function RhythmPage() {
  const piano = usePianoSound()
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
  const held = useRef(new Map<string, number>())
  const virtualSources = useRef(new Set<string>())
  const raf = useRef<number | null>(null)
  const lastBeat = useRef(-1)
  function finish() {
    if (!runRef.current.active) return
    if (raf.current !== null) cancelAnimationFrame(raf.current)
    raf.current = null
    const endMs = performance.now() - runRef.current.startAt
    for (const startMs of held.current.values()) {
      played.current.push({ startMs, endMs })
    }
    held.current.clear()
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
    if (isPass(scored) && !passed.includes(activePattern.id)) {
      setPassed([...passed, activePattern.id])
    }
  }

  function stop() {
    runRef.current.active = false
    if (raf.current !== null) cancelAnimationFrame(raf.current)
    raf.current = null
    for (const note of midiState.getPressedNotes().keys()) midiState.release(note)
    held.current.clear()
    virtualSources.current.clear()
    piano.stopNote(60)
    setRunning(false)
    setBeat(null)
  }

  function start() {
    if (raf.current !== null) cancelAnimationFrame(raf.current)
    played.current = []
    held.current.clear()
    virtualSources.current.clear()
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
      for (const note of midiState.getPressedNotes().keys()) midiState.release(note)
      piano.stopNote(60)
    },
    [],
  )

  useNoteEvents((event) => {
    if (!runRef.current.active) return
    const time = performance.now() - runRef.current.startAt
    if (event.type === 'down') {
      const beatMs = 60000 / runRef.current.bpm
      if (
        isAcceptedPress(time, COUNT_IN * beatMs, WINDOW_MS) &&
        !held.current.has(`midi:${event.note}`)
      ) {
        held.current.set(`midi:${event.note}`, time)
      }
    } else {
      const key = `midi:${event.note}`
      const startMs = held.current.get(key)
      if (startMs !== undefined) {
        played.current.push({ startMs, endMs: time })
        held.current.delete(key)
      }
    }
  })

  function pressVirtual(source: string) {
    if (virtualSources.current.has(source)) return
    const wasDown = virtualSources.current.size > 0
    virtualSources.current.add(source)
    if (wasDown) return
    piano.playNote(60, 80)
    const time = performance.now() - runRef.current.startAt
    if (
      runRef.current.active &&
      isAcceptedPress(time, COUNT_IN * (60000 / runRef.current.bpm), WINDOW_MS)
    ) {
      held.current.set('virtual', time)
    }
  }

  function releaseVirtual(source: string) {
    if (!virtualSources.current.delete(source) || virtualSources.current.size > 0) return
    piano.stopNote(60)
    const startMs = held.current.get('virtual')
    if (runRef.current.active && startMs !== undefined) {
      played.current.push({ startMs, endMs: performance.now() - runRef.current.startAt })
    }
    held.current.delete('virtual')
  }

  function releaseAllVirtual() {
    for (const source of virtualSources.current) releaseVirtual(source)
  }

  useEffect(() => {
    const releaseAll = () => {
      releaseAllVirtual()
      for (const note of midiState.getPressedNotes().keys()) midiState.release(note)
      held.current.clear()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return
      const el = event.target as HTMLElement
      if (el?.tagName === 'SELECT' || el?.tagName === 'INPUT' || el?.tagName === 'BUTTON') return
      event.preventDefault()
      pressVirtual('space')
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') releaseVirtual('space')
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releaseAll)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', releaseAll)
    }
  }, [])

  const hits = results?.notes.filter((r) => r.offsetMs !== null) ?? []
  const passedRun = results ? isPass(results) : false
  const countingIn = beat !== null && beat < COUNT_IN
  const currentBar = beat !== null && beat >= COUNT_IN ? Math.floor((beat - COUNT_IN) / BEATS) : -1
  const next = PATTERNS[PATTERNS.indexOf(pattern) + 1]

  return (
    <PracticeShell>
      <div className="flex flex-col gap-6 md:flex-row">
        <aside className="shrink-0 md:w-64">
          <h1 className="mb-1 text-2xl font-semibold">Rhythm: play in time</h1>
          <LevelOverview
            ariaLabel="Rhythm patterns"
            itemLabel="patterns"
            items={PATTERNS.map((p) => ({ id: p.id, title: p.name }))}
            activeId={pattern.id}
            passedIds={passed}
            disabled={running}
            onSelect={(id) => {
              if (id === pattern.id) return
              setSettings({ ...settings, patternId: id })
              setResults(null)
            }}
          />
        </aside>

        <main className="flex min-w-0 grow flex-col gap-6">
          <Panel>
            <p className="mb-4 max-w-prose text-gray-700">
              Listen to the click, count <b>1 2 3 4</b>, and play each note on time. Hold it for the
              shown length, then let go during each rest. Use <b>Space</b>, the big button, or any
              piano key. You get 4 beats of count-in, then {BARS} bars.
            </p>
            <div className="mb-4 flex flex-wrap items-end gap-4">
              <Control
                label={`Tempo: ${settings.bpm} BPM`}
                tip={
                  <HelpTip term="tempo">
                    Beats per minute: how fast the click and the notes run. It is locked while a run
                    is going.
                  </HelpTip>
                }
              >
                <div className="h-9 w-40">
                  <Slider
                    thumbLabel="Tempo"
                    valueText={`${settings.bpm} BPM`}
                    min={40}
                    max={120}
                    disabled={running}
                    value={[settings.bpm]}
                    onValueChange={([bpm]) => setSettings({ ...settings, bpm })}
                  />
                </div>
              </Control>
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
              Goal: get at least 80% of notes within ±180 ms for timing and within the larger of 180
              ms or 25% of the note length for holds. Extra presses count against your score.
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
                pressVirtual(`pointer:${e.pointerId}`)
              }}
              onPointerUp={(e) => releaseVirtual(`pointer:${e.pointerId}`)}
              onPointerCancel={(e) => releaseVirtual(`pointer:${e.pointerId}`)}
              onPointerLeave={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  releaseVirtual(`pointer:${e.pointerId}`)
                }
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
                — {hits.length} of {results.notes.length} notes on time; {results.extras} extra
                {results.extras === 1 ? ' press' : ' presses'}.
              </p>
              <div className="flex flex-wrap gap-1.5" aria-label="Per-note timing and hold results">
                {results.notes.map((r, i) => (
                  <span
                    key={i}
                    title={`Note ${i + 1}: ${r.offsetMs === null ? 'missed' : `${Math.round(r.offsetMs)} ms timing`}; ${r.durationErrorMs === null ? 'no hold recorded' : `${Math.round(r.durationErrorMs)} ms hold error`}; target ${Math.round(r.expectedDurationMs)} ms`}
                    className={clsx(
                      'rounded px-2 py-1 text-xs font-medium',
                      r.offsetMs === null
                        ? 'bg-red-100 text-red-700'
                        : isGood(r)
                          ? 'bg-green-100 text-green-700'
                          : 'bg-amber-100 text-amber-800',
                    )}
                  >
                    {r.offsetMs === null
                      ? `${i + 1}: miss`
                      : `${i + 1}: ${r.offsetMs > 0 ? '+' : ''}${Math.round(r.offsetMs)} / ${r.durationErrorMs === null ? '—' : `${r.durationErrorMs > 0 ? '+' : ''}${Math.round(r.durationErrorMs)}`}`}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-sm text-gray-600">
                Green = on target, amber = timing or hold needs work, red = missed. Minus means
                early or short; plus means late or long. Each chip shows timing / hold error in ms.
              </p>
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
                <Link className={clsx(buttonClass, 'mt-4 no-underline')} to="/learn">
                  Continue to Read music
                </Link>
              )}
            </Panel>
          )}
        </main>
      </div>
    </PracticeShell>
  )
}
