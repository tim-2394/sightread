import { HelpTip, Slider } from '@/components'
import { usePersistedState } from '@/features/persist'
import { useNoteEvents, usePianoSound, useReleaseOnUnmount } from '@/features/practice/hooks'
import { Keyboard } from '@/features/practice/Keyboard'
import {
  buttonClass,
  Control,
  Field,
  ghostButtonClass,
  Panel,
  PracticeShell,
  selectClass,
} from '@/features/practice/ui'
import {
  chordName,
  chordSymbol,
  chordTones,
  notesInRange,
  progressionInKey,
  PROGRESSIONS,
  ROOTS,
  SCALES,
  scaleTones,
} from '@/features/theory/chords'
import { useLazyStableRef } from '@/hooks'
import clsx from 'clsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { JamEngine } from './engine'

type Settings = {
  keyPc: number
  progressionId: string
  bpm: number
  click: boolean
  labels: boolean
}

const FROM = 48 // C3
const TO = 83 // B5
const ROOT_COLOR = '#5b21b6'
const CHORD_COLOR = '#8b5cf6'
const SCALE_COLOR = '#ddd6fe'

export default function JamPage() {
  const [settings, setSettings] = usePersistedState<Settings>('jamSettings', {
    keyPc: 0,
    progressionId: 'pop',
    bpm: 80,
    click: true,
    labels: false,
  })
  const [jamPracticeSeconds, setJamPracticeSeconds] = usePersistedState<number>(
    'jamPracticeSeconds',
    0,
  )
  usePianoSound()
  useReleaseOnUnmount()
  const engine = useLazyStableRef(() => new JamEngine())

  const key = ROOTS.find((r) => r.pc === settings.keyPc) ?? ROOTS[0]
  const progression = PROGRESSIONS.find((p) => p.id === settings.progressionId) ?? PROGRESSIONS[0]
  const chords = useMemo(() => progressionInKey(progression, key), [progression, key])

  const [running, setRunning] = useState(false)
  const [pos, setPos] = useState<{
    chordIndex: number
    beat: number
    bar: number
    barsTotal: number
  } | null>(null)
  const startedAt = useRef<number | null>(null)
  const playedNotes = useRef(0)
  const jamPracticeSecondsRef = useRef(jamPracticeSeconds)
  jamPracticeSecondsRef.current = jamPracticeSeconds

  useNoteEvents((event) => {
    if (event.type === 'down' && startedAt.current !== null) playedNotes.current++
  })

  const saveJamPractice = useCallback(() => {
    if (startedAt.current === null) return
    const seconds = Math.floor((Date.now() - startedAt.current) / 1000)
    startedAt.current = null
    if (playedNotes.current > 0 && seconds > 0) {
      const total = jamPracticeSecondsRef.current + seconds
      jamPracticeSecondsRef.current = total
      setJamPracticeSeconds(total)
    }
    playedNotes.current = 0
  }, [setJamPracticeSeconds])

  const start = () => {
    startedAt.current = Date.now()
    playedNotes.current = 0
    engine.clickEnabled = settings.click
    engine.start({ chords, bpm: settings.bpm, onBeat: setPos })
    setRunning(true)
  }
  const stop = () => {
    saveJamPractice()
    engine.stop()
    setRunning(false)
    setPos(null)
  }

  // Keep the running band in sync with the settings.
  useEffect(() => {
    engine.setBpm(settings.bpm)
  }, [engine, settings.bpm])
  useEffect(() => {
    engine.clickEnabled = settings.click
  }, [engine, settings.click])
  useEffect(() => {
    if (engine.running) {
      engine.start({ chords, bpm: settings.bpm, onBeat: setPos })
    }
    // Restart only when the music itself changes, not on every bpm tweak.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chords])
  useEffect(() => {
    const saveOnPageHide = () => {
      saveJamPractice()
      engine.stop()
    }
    window.addEventListener('pagehide', saveOnPageHide)
    return () => {
      window.removeEventListener('pagehide', saveOnPageHide)
      saveJamPractice()
      engine.stop()
    }
  }, [engine, saveJamPractice])

  const current = running && pos ? chords[pos.chordIndex] : chords[0]
  const scalePcs = scaleTones(key, progression.scale).map((t) => t.pc)
  const chordPcs = chordTones(current.root, current.quality).map((t) => t.pc)

  const highlights = new Map<number, string>()
  for (const n of notesInRange(scalePcs, FROM, TO)) highlights.set(n, SCALE_COLOR)
  for (const n of notesInRange(chordPcs, FROM, TO)) highlights.set(n, CHORD_COLOR)
  for (const n of notesInRange([current.root.pc], FROM, TO)) highlights.set(n, ROOT_COLOR)

  return (
    <PracticeShell>
      <Panel title="Jam">
        <div className="flex flex-col gap-2 text-gray-700">
          <p>
            Pick a key and a chord progression, press Start, and a backing band plays along. Then
            improvise on top using only the lit notes. They all fit the music, so you can't play a
            wrong note.
          </p>
          <ol className="list-decimal pl-5">
            <li>
              Start by holding or tapping just the dark purple note (the chord root) as it changes.
            </li>
            <li>Add the other purple notes: those are the chord's own notes.</li>
            <li>
              Then use the light notes for passing tones. Repeat short rhythms, then leave gaps.
            </li>
          </ol>
        </div>
      </Panel>

      <Panel>
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <Field label="Key">
            <select
              className={selectClass}
              value={settings.keyPc}
              onChange={(e) => setSettings({ ...settings, keyPc: Number(e.target.value) })}
            >
              {ROOTS.map((r) => (
                <option key={r.pc} value={r.pc}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Progression">
            <select
              className={selectClass}
              value={settings.progressionId}
              onChange={(e) => setSettings({ ...settings, progressionId: e.target.value })}
            >
              {PROGRESSIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          <Control
            label={`Tempo: ${settings.bpm} BPM`}
            tip={
              <HelpTip term="tempo">
                Beats per minute: how fast the backing plays. Higher is faster.
              </HelpTip>
            }
          >
            <div className="h-9 w-44">
              <Slider
                thumbLabel="Tempo"
                valueText={`${settings.bpm} BPM`}
                min={50}
                max={160}
                step={5}
                value={[settings.bpm]}
                onValueChange={([bpm]) => setSettings({ ...settings, bpm })}
              />
            </div>
          </Control>
          <label className="flex items-center gap-2 pb-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={settings.click}
              onChange={(e) => setSettings({ ...settings, click: e.target.checked })}
            />
            Click
          </label>
          <label className="flex items-center gap-2 pb-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={settings.labels}
              onChange={(e) => setSettings({ ...settings, labels: e.target.checked })}
            />
            Letters on keys
          </label>
        </div>

        <p className="text-sm text-gray-600">
          {progression.blurb} Improvise with the <b>{SCALES[progression.scale].label}</b> scale in{' '}
          {key.name}:{' '}
          {scaleTones(key, progression.scale)
            .map((t) => t.name)
            .join(' ')}
          .
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {chords.map((c, i) => (
            <div
              key={i}
              className={clsx(
                'min-w-24 rounded-lg border px-4 py-2 text-center transition',
                running && pos?.chordIndex === i
                  ? 'border-violet-600 bg-violet-600 text-white'
                  : 'border-gray-200 bg-gray-50 text-gray-800',
              )}
              style={{ flexGrow: c.bars }}
            >
              <div className="text-2xl font-semibold">{chordSymbol(c.root, c.quality)}</div>
              <div
                className={clsx(
                  'text-xs',
                  running && pos?.chordIndex === i ? 'text-white/80' : 'text-gray-500',
                )}
              >
                {c.roman} · {c.bars} bar{c.bars > 1 ? 's' : ''}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 text-center">
          <div className="text-sm text-gray-500">{running ? 'Now playing' : 'First chord'}</div>
          <div className="text-4xl font-semibold">{chordName(current.root, current.quality)}</div>
          <div className="mt-2 flex justify-center gap-2" aria-hidden>
            {[0, 1, 2, 3].map((b) => (
              <span
                key={b}
                className={clsx(
                  'h-3 w-3 rounded-full transition',
                  running && pos?.beat === b ? 'bg-violet-600' : 'bg-gray-300',
                )}
              />
            ))}
          </div>
        </div>

        <div className="mx-auto mt-3 max-w-3xl">
          <Keyboard from={FROM} to={TO} highlights={highlights} labels={settings.labels} />
          <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs text-gray-600">
            <Legend color={ROOT_COLOR} label="Chord root" />
            <Legend color={CHORD_COLOR} label="Chord notes" />
            <Legend color={SCALE_COLOR} label="Scale notes" />
            <Legend color="#f59e0b" label="What you play" />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {running ? (
            <button className={buttonClass} onClick={stop}>
              ■ Stop
            </button>
          ) : (
            <button className={buttonClass} onClick={start}>
              ▶ Start
            </button>
          )}
          <button
            className={ghostButtonClass}
            onClick={() =>
              setSettings({
                ...settings,
                keyPc: ROOTS[Math.floor(Math.random() * ROOTS.length)].pc,
              })
            }
          >
            Random key
          </button>
        </div>
        <p className="mt-4 rounded-lg bg-violet-50 p-3 text-sm text-violet-900">
          💡 {progression.tip}
        </p>
      </Panel>
    </PracticeShell>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="inline-block h-3 w-3 rounded-sm border border-gray-400"
        style={{ background: color }}
      />
      {label}
    </span>
  )
}
