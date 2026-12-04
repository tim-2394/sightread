import { HelpTip, Slider } from '@/components'
import { DrumMachine, MachineState } from '@/features/beats/engine'
import { downloadMidi } from '@/features/beats/midi'
import {
  emptyRows,
  foldToBassRange,
  nextCell,
  noteLabel,
  pad,
  PAD_CHANNEL,
  PAD_NOTES,
  Pattern,
  setCell,
  STEP_COUNTS,
  TrackId,
  TRACKS,
} from '@/features/beats/pattern'
import { getPreset, PRESETS } from '@/features/beats/presets'
import { usePersistedState } from '@/features/persist'
import { useNoteEvents } from '@/features/practice/hooks'
import {
  buttonClass,
  Control,
  Field,
  ghostButtonClass,
  Panel,
  PracticeShell,
  selectClass,
} from '@/features/practice/ui'
import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

const BASS_NOTES = Array.from({ length: 24 }, (_, i) => 24 + i) // C1 to B2
const GENRES = ['Rap', 'House', 'Ambient', 'Experimental', 'Rock'] as const

const DEFAULT = getPreset('boom-bap')!.pattern

/** Older saved data may miss fields. Fill them in so the page never crashes on it. */
function clean(p: Pattern): Pattern {
  const rows = emptyRows()
  for (const t of TRACKS) rows[t.id] = pad(p.rows?.[t.id] ?? '')
  return {
    bpm: p.bpm ?? DEFAULT.bpm,
    swing: p.swing ?? 50,
    steps: STEP_COUNTS.includes(p.steps) ? p.steps : 16,
    bassNote: p.bassNote ?? DEFAULT.bassNote,
    rows,
  }
}

export default function SequencerPage() {
  const [saved, setSaved] = usePersistedState<Pattern>('sequencerPattern', DEFAULT)
  const pattern = clean(saved)
  const [presetId, setPresetId] = useState('')
  const [muted, setMuted] = useState<TrackId[]>([])
  const [grit, setGrit] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [step, setStep] = useState<number | null>(null)
  const [recording, setRecording] = useState(false)
  const [lastPad, setLastPad] = useState<string | null>(null)
  const [params] = useSearchParams()

  const machine = useRef<DrumMachine | null>(null)
  const latest = useRef<MachineState>({ pattern, muted, grit })
  latest.current = { pattern, muted, grit }
  const getMachine = () => (machine.current ??= new DrumMachine())

  // Open a preset from a link, e.g. /sequencer?preset=trap
  useEffect(() => {
    const p = getPreset(params.get('preset'))
    if (p) {
      setSaved(p.pattern)
      setPresetId(p.id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => machine.current?.dispose(), [])

  // Follow the audio clock to light up the current step.
  useEffect(() => {
    if (!playing) return
    let raf = 0
    const loop = () => {
      const s = machine.current?.currentStep()
      if (s !== null && s !== undefined) setStep(s)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [playing])

  // Play it live. Drum pads (MIDI channel 10) hit the drums. Other keys play the 808.
  // While recording, hits are written into the nearest step.
  useNoteEvents((e) => {
    if (e.type !== 'down' || e.channel === undefined) return
    const { pattern: p } = latest.current
    const isPad = e.channel === PAD_CHANNEL
    const track: TrackId | undefined = isPad ? PAD_NOTES[e.note] : 'bass'
    if (!track) return
    const bassNote = track === 'bass' && !isPad ? foldToBassRange(e.note) : p.bassNote
    const vel = e.velocity ?? 100
    getMachine().audition(track, { velocity: vel, bassNote, grit: latest.current.grit })
    setLastPad(
      `${isPad ? `Pad ${e.note}` : `Key ${noteLabel(e.note)}`} → ${TRACKS.find((t) => t.id === track)?.label}`,
    )

    const at = machine.current?.stepNow()
    if (!recording || at === null || at === undefined || at >= p.steps) return
    const next: Pattern = {
      ...p,
      bassNote,
      rows: { ...p.rows, [track]: setCell(p.rows[track], at, vel >= 70 ? 'x' : 'o') },
    }
    latest.current = { ...latest.current, pattern: next }
    setSaved(next)
    setPresetId('')
  })

  function toggle() {
    const m = getMachine()
    if (m.running) {
      m.stop()
      setPlaying(false)
      setStep(null)
    } else {
      m.start(() => latest.current)
      setPlaying(true)
    }
  }

  function update(patch: Partial<Pattern>) {
    setSaved({ ...pattern, ...patch })
    setPresetId('')
  }

  function clickCell(track: TrackId, i: number) {
    const c = nextCell(pattern.rows[track][i])
    update({ rows: { ...pattern.rows, [track]: setCell(pattern.rows[track], i, c) } })
    if (c !== '.' && !playing) {
      getMachine().audition(track, {
        velocity: c === 'x' ? 100 : 50,
        bassNote: pattern.bassNote,
        grit,
      })
    }
  }

  function loadPreset(id: string) {
    const p = getPreset(id)
    if (!p) return
    setSaved(p.pattern)
    setPresetId(id)
  }

  const groupEvery = pattern.steps % 4 === 0 ? 4 : pattern.steps % 3 === 0 ? 3 : pattern.steps

  return (
    <PracticeShell>
      <Panel title="Step sequencer">
        <p className="mb-4 max-w-prose text-gray-700">
          Click a square to add a hit. Click again for a soft hit
          <HelpTip term="soft hit">
            A quieter hit, played softer than a full hit. Click a step once for a full hit, again
            for a soft hit, and once more to clear it.
          </HelpTip>
          , once more to remove it. Change things while it plays. When you like it, download it as a
          MIDI file and drag it into FL Studio or Logic.
        </p>

        <div className="mb-5 flex flex-wrap items-end gap-4">
          <button className={buttonClass} onClick={toggle}>
            {playing ? 'Stop' : 'Play'}
          </button>
          <Field label="Preset">
            <select
              className={selectClass}
              value={presetId}
              onChange={(e) => loadPreset(e.target.value)}
            >
              <option value="">Your pattern</option>
              {GENRES.map((g) => (
                <optgroup key={g} label={g}>
                  {PRESETS.filter((p) => p.genre === g).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Control
            label={`Tempo: ${pattern.bpm} BPM`}
            tip={
              <HelpTip term="tempo">
                Beats per minute: how fast the loop plays. Each step is a sixteenth note, so higher
                is faster.
              </HelpTip>
            }
          >
            <div className="h-9 w-40">
              <Slider
                thumbLabel="Tempo"
                valueText={`${pattern.bpm} BPM`}
                min={50}
                max={200}
                value={[pattern.bpm]}
                onValueChange={([bpm]) => update({ bpm })}
              />
            </div>
          </Control>
          <Control
            label={`Swing: ${pattern.swing}%`}
            tip={
              <HelpTip term="swing">
                Pushes every second sixteenth note later, so the beat swings instead of sitting
                straight. 50% is straight. Around 66% is a triplet feel.
              </HelpTip>
            }
          >
            <div className="h-9 w-40">
              <Slider
                thumbLabel="Swing"
                valueText={`${pattern.swing}%`}
                min={50}
                max={75}
                value={[pattern.swing]}
                onValueChange={([swing]) => update({ swing })}
              />
            </div>
          </Control>
          <Control
            label="Steps"
            htmlFor="sequencer-steps"
            tip={
              <HelpTip term="steps">
                How many of the 16 grid steps play before the loop restarts. Fewer steps make a
                shorter loop.
              </HelpTip>
            }
          >
            <select
              id="sequencer-steps"
              className={selectClass}
              value={pattern.steps}
              onChange={(e) => update({ steps: Number(e.target.value) })}
            >
              {STEP_COUNTS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Control>
          <Control
            label="808 note"
            htmlFor="sequencer-808-note"
            tip={
              <HelpTip term="808 note">
                The pitch the 808 bass plays. Keyboard keys play the 808 at their own pitch. While
                Record pads is on, they also set this note.
              </HelpTip>
            }
          >
            <select
              id="sequencer-808-note"
              className={selectClass}
              value={pattern.bassNote}
              onChange={(e) => update({ bassNote: Number(e.target.value) })}
            >
              {BASS_NOTES.map((n) => (
                <option key={n} value={n}>
                  {noteLabel(n)}
                </option>
              ))}
            </select>
          </Control>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-max flex-col gap-1">
            {TRACKS.map((t) => (
              <div key={t.id} className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setMuted(
                      muted.includes(t.id) ? muted.filter((m) => m !== t.id) : [...muted, t.id],
                    )
                  }
                  title={muted.includes(t.id) ? 'Unmute' : 'Mute'}
                  className={clsx(
                    'w-20 shrink-0 rounded-md px-2 py-1 text-right text-xs font-medium transition',
                    muted.includes(t.id)
                      ? 'bg-gray-200 text-gray-400 line-through'
                      : 'text-gray-700 hover:bg-gray-100',
                  )}
                >
                  {t.label}
                </button>
                <div className="flex gap-3">
                  {Array.from({ length: Math.ceil(pattern.steps / groupEvery) }, (_, g) => (
                    <div key={g} className="flex gap-1">
                      {Array.from({ length: groupEvery }, (_, k) => g * groupEvery + k)
                        .filter((i) => i < pattern.steps)
                        .map((i) => {
                          const c = pattern.rows[t.id][i]
                          return (
                            <button
                              key={i}
                              onClick={() => clickCell(t.id, i)}
                              aria-label={`${t.label} step ${i + 1}`}
                              className={clsx(
                                'h-9 w-9 rounded-md transition',
                                c === 'x'
                                  ? 'bg-violet-600'
                                  : c === 'o'
                                    ? 'bg-violet-300'
                                    : 'bg-gray-200 hover:bg-gray-300',
                                step === i && 'ring-2 ring-amber-400 ring-offset-1',
                              )}
                            />
                          )
                        })}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            className={recording ? buttonClass : ghostButtonClass}
            onClick={() => {
              if (!recording && !playing) toggle()
              setRecording(!recording)
            }}
            title="While it plays, hits from your MIDI pads are written into the grid"
          >
            {recording ? '● Recording' : 'Record pads'}
          </button>
          <HelpTip term="Record pads">
            Writes hits from your MIDI drum pads into the grid while the loop plays. Each hit snaps
            to the nearest step. Harder hits become full hits, softer ones soft hits. If the loop is
            stopped, Record pads starts it.
          </HelpTip>
          <button className={ghostButtonClass} onClick={() => downloadMidi(pattern)}>
            Download MIDI
          </button>
          <button className={ghostButtonClass} onClick={() => update({ rows: emptyRows() })}>
            Clear
          </button>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={grit} onChange={(e) => setGrit(e.target.checked)} />
            Distort the 808
          </label>
          <HelpTip term="Distort the 808">
            Adds grit to the 808 bass with a saturation curve. It changes playback only. The MIDI
            file does not change.
          </HelpTip>
        </div>
        <p className="mt-3 max-w-prose text-sm text-gray-600">
          <b>MIDI pads:</b> with a Launchkey in Drum mode the pads play these sounds. Press Record
          pads and play along with the loop. Each hit lands on the nearest step, and harder hits are
          full, softer ones are soft. Keys on a keyboard play the 808 and set its note.{' '}
          {lastPad ? <span className="text-gray-900">Last: {lastPad}.</span> : null}
        </p>
        <p className="mt-3 max-w-prose text-sm text-gray-600">
          The MIDI file is one loop. Drums are on channel 10 (General MIDI notes), the 808 is on
          channel 1 so you can give it its own sound. Swing is built into the timing. See the{' '}
          <Link to="/daw">DAW tips</Link> for how to import it.
        </p>
      </Panel>
    </PracticeShell>
  )
}
