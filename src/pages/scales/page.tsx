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
  Stats,
} from '@/features/practice/ui'
import {
  notesInRange,
  ROOTS,
  SCALE_TYPES,
  scaleMidi,
  SCALES,
  scaleTones,
  ScaleType,
} from '@/features/theory/chords'
import { useEffect, useMemo, useRef, useState } from 'react'

type Settings = { scale: ScaleType; rootPc: number; direction: 'up' | 'updown'; labels: boolean }

const FROM = 48 // C3
const TO = 83 // B5
const NEXT_COLOR = '#16a34a'
const SCALE_COLOR = '#c4b5fd'

export default function ScalesPage() {
  const [settings, setSettings] = usePersistedState<Settings>('scalesSettings', {
    scale: 'major',
    rootPc: 0,
    direction: 'up',
    labels: false,
  })
  const [completedScales, setCompletedScales] = usePersistedState<string[]>('scalesCompleted', [])
  usePianoSound()
  useReleaseOnUnmount()

  const root = ROOTS.find((r) => r.pc === settings.rootPc) ?? ROOTS[0]
  const tones = scaleTones(root, settings.scale)
  const sequencePcs = useMemo(() => {
    const up = scaleMidi(root, settings.scale).map((n) => n % 12)
    return settings.direction === 'up' ? up : [...up, ...up.slice(0, -1).reverse()]
  }, [root, settings.scale, settings.direction])

  const [step, setStep] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [finishedMs, setFinishedMs] = useState<number | null>(null)
  const [runs, setRuns] = useState(0)

  const completionId = `${settings.rootPc}:${settings.scale}:${settings.direction}`
  const stateRef = useRef({ step, sequencePcs, finishedMs, completionId, completedScales })
  stateRef.current = { step, sequencePcs, finishedMs, completionId, completedScales }

  const restart = () => {
    setStep(0)
    setMessage(null)
    setStartedAt(null)
    setFinishedMs(null)
  }
  // New scale, key or direction: start over.
  useEffect(restart, [settings.scale, settings.rootPc, settings.direction])

  useNoteEvents((e) => {
    if (e.type !== 'down') return
    const { step, sequencePcs, finishedMs, completionId, completedScales } = stateRef.current
    if (finishedMs !== null) return
    const expected = sequencePcs[step]
    if (e.note % 12 === expected) {
      const now = Date.now()
      const started = startedAt ?? now
      if (startedAt === null) setStartedAt(now)
      setMessage(null)
      if (step + 1 >= sequencePcs.length) {
        setStep(step + 1)
        setFinishedMs(now - started)
        setRuns((r) => r + 1)
        if (!completedScales.includes(completionId)) {
          setCompletedScales([...completedScales, completionId])
        }
      } else {
        setStep(step + 1)
      }
    } else {
      const wanted = noteName(expected)
      setMessage(`Next note is ${wanted}.`)
    }
  })

  const noteName = (pc: number) => {
    const t = tones.find((n) => n.pc === pc)
    return t ? t.name : (ROOTS.find((r) => r.pc === pc)?.name ?? '?')
  }

  const highlights = new Map<number, string>()
  if (finishedMs === null) {
    for (const n of notesInRange(sequencePcs, FROM, TO)) highlights.set(n, SCALE_COLOR)
    // Strongest highlight: the next note, in the octave closest to the middle of the keyboard.
    const nextPc = sequencePcs[step]
    const candidates = notesInRange([nextPc], 60, 83)
    if (candidates.length) highlights.set(candidates[0], NEXT_COLOR)
  } else {
    for (const n of notesInRange(sequencePcs, FROM, TO)) highlights.set(n, NEXT_COLOR)
  }

  const nextKey = (delta: number) => {
    // Move around the circle of fifths: the natural order for practising keys.
    const pos = (7 * settings.rootPc) % 12 // pc -> position on circle
    const newPos = (pos + delta + 12) % 12
    const rootPc = (7 * newPos) % 12 // 7 is its own inverse mod 12
    setSettings({ ...settings, rootPc })
  }

  const def = SCALES[settings.scale]
  return (
    <PracticeShell>
      <Panel title="Scales">
        <div className="flex flex-col gap-2 text-gray-700">
          <p>
            A scale is a set of notes that sound good together. Improvising is mostly choosing notes
            from the right scale, so scales are the raw material for jamming.
          </p>
          <p>
            Play the highlighted notes in order, one at a time. Light purple shows every note of the
            scale, green shows the one to play next. You can play in any octave.
          </p>
        </div>
      </Panel>

      <Panel>
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <Field label="Scale">
            <select
              className={selectClass}
              value={settings.scale}
              onChange={(e) => setSettings({ ...settings, scale: e.target.value as ScaleType })}
            >
              {SCALE_TYPES.map((id) => (
                <option key={id} value={id}>
                  {SCALES[id].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Key">
            <select
              className={selectClass}
              value={settings.rootPc}
              onChange={(e) => setSettings({ ...settings, rootPc: Number(e.target.value) })}
            >
              {ROOTS.map((r) => (
                <option key={r.pc} value={r.pc}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Direction">
            <select
              className={selectClass}
              value={settings.direction}
              onChange={(e) =>
                setSettings({ ...settings, direction: e.target.value as Settings['direction'] })
              }
            >
              <option value="up">Up</option>
              <option value="updown">Up and down</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 pb-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={settings.labels}
              onChange={(e) => setSettings({ ...settings, labels: e.target.checked })}
            />
            Letters on keys
          </label>
        </div>

        <div className="text-center">
          <div className="text-4xl font-semibold">
            {root.name} {def.label}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            {tones.map((t, i) => (
              <span
                key={t.name + i}
                className={
                  'rounded-md px-3 py-1 text-lg font-medium ' +
                  (finishedMs === null && sequencePcs[step] === t.pc
                    ? 'bg-green-100 text-green-800'
                    : 'bg-violet-100 text-violet-800')
                }
              >
                {t.name}
              </span>
            ))}
          </div>
          <p className="mt-2 text-sm text-gray-600">
            Steps: <b>{def.formula}</b> · {def.blurb}
          </p>
        </div>

        <div className="mx-auto mt-4 max-w-3xl">
          <Keyboard from={FROM} to={TO} highlights={highlights} labels={settings.labels} />
        </div>

        <div className="mt-3 flex min-h-12 flex-wrap items-center gap-3">
          {finishedMs !== null ? (
            <span className="font-medium text-green-600">
              Done in {(finishedMs / 1000).toFixed(1)}s ✓ ({runs} run{runs === 1 ? '' : 's'} this
              session)
            </span>
          ) : message ? (
            <span className="font-medium text-red-600">{message}</span>
          ) : (
            <span className="text-gray-500">
              {step === 0
                ? `Start on ${noteName(sequencePcs[0])}.`
                : `${step} of ${sequencePcs.length} notes.`}
            </span>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button className={ghostButtonClass} onClick={restart}>
            Restart
          </button>
          <button className={ghostButtonClass} onClick={() => nextKey(-1)}>
            ← Previous key
          </button>
          <button className={buttonClass} onClick={() => nextKey(1)}>
            Next key →
          </button>
          <span className="text-sm text-gray-500">Keys follow the circle of fifths.</span>
        </div>
        <div className="mt-4">
          <Stats
            items={[
              ['Notes played', `${Math.min(step, sequencePcs.length)}/${sequencePcs.length}`],
            ]}
          />
        </div>
      </Panel>
    </PracticeShell>
  )
}
