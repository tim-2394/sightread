import { usePersistedState } from '@/features/persist'
import {
  CHORD_KEYBOARD_FROM,
  CHORD_KEYBOARD_TO,
  chordFingering,
} from '@/features/practice/chordFingering'
import { HandPlacement } from '@/features/practice/HandPlacement'
import type { FingerPlacement, PianoHand } from '@/features/practice/handPlacementGeometry'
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
  chordMidi,
  chordName,
  ChordQuality,
  CHORDS,
  chordSize,
  chordSymbol,
  chordTones,
  INVERSION_LABELS,
  Root,
  ROOTS,
} from '@/features/theory/chords'
import clsx from 'clsx'
import { useCallback, useEffect, useRef, useState } from 'react'

type ChordSet = 'triads' | 'allTriads' | 'sevenths'
type Settings = { set: ChordSet; inversions: boolean; showNotes: boolean; labels: boolean }

const CHORD_SETS: Record<ChordSet, { label: string; qualities: ChordQuality[] }> = {
  triads: { label: 'Major & minor triads', qualities: ['maj', 'min'] },
  allTriads: { label: 'All triads (adds dim, aug)', qualities: ['maj', 'min', 'dim', 'aug'] },
  sevenths: { label: 'Seventh chords', qualities: ['maj7', 'min7', 'dom7'] },
}

type Question = { root: Root; quality: ChordQuality; inversion: number }
type Feedback =
  | { kind: 'correct' }
  | { kind: 'wrong'; message: string }
  | { kind: 'revealed' }
  | null

const FROM = CHORD_KEYBOARD_FROM
const TO = CHORD_KEYBOARD_TO
const TARGET_COLOR = '#8b5cf6'
const GOAL = 8

function randomQuestion(settings: Settings, previous?: Question): Question {
  const { qualities } = CHORD_SETS[settings.set]
  for (;;) {
    const quality = qualities[Math.floor(Math.random() * qualities.length)]
    const root = ROOTS[Math.floor(Math.random() * ROOTS.length)]
    const inversion = settings.inversions ? Math.floor(Math.random() * chordSize(quality)) : 0
    const q = { root, quality, inversion }
    if (
      !previous ||
      q.root !== previous.root ||
      q.quality !== previous.quality ||
      q.inversion !== previous.inversion
    ) {
      return q
    }
  }
}

const noteNameForPc = (pc: number) => ROOTS.find((r) => r.pc === pc)!.name

export default function ChordsPage() {
  const [settings, setSettings] = usePersistedState<Settings>('chordsSettings', {
    set: 'triads',
    inversions: false,
    showNotes: true,
    labels: false,
  })
  const [savedCorrect, setSavedCorrect] = usePersistedState<number>('chordsCorrect', 0)
  const [showHandPlacement, setShowHandPlacement] = useState(false)
  const [hand, setHand] = useState<PianoHand>('right')
  const synth = usePianoSound()
  useReleaseOnUnmount()

  const [question, setQuestion] = useState<Question>(() => randomQuestion(settings))
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [attempts, setAttempts] = useState(0)
  const [streak, setStreak] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [total, setTotal] = useState(0)

  const questionRef = useRef(question)
  questionRef.current = question
  const lockedRef = useRef(false)
  const recent = useRef<{ note: number; t: number }[]>([])
  const checkTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const nextTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(
    () => () => {
      clearTimeout(checkTimer.current)
      clearTimeout(nextTimer.current)
    },
    [],
  )

  const nextQuestion = useCallback(
    (s: Settings = settings) => {
      lockedRef.current = false
      recent.current = []
      setFeedback(null)
      setAttempts(0)
      setQuestion((prev) => randomQuestion(s, prev))
    },
    [settings],
  )

  // Changing settings starts a fresh question from the new set.
  const updateSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch }
    setSettings(next)
    if (patch.set !== undefined || patch.inversions !== undefined) {
      clearTimeout(nextTimer.current)
      nextQuestion(next)
    }
  }

  const check = useCallback(() => {
    const q = questionRef.current
    const size = chordSize(q.quality)
    const now = Date.now()
    const notes = [...new Set(recent.current.filter((r) => now - r.t < 2500).map((r) => r.note))]
    if (notes.length < size) return // still playing the chord

    const target = chordMidi(q.root, q.quality, q.inversion)
    const targetPcs = new Set(target.map((n) => n % 12))
    const playedPcs = new Set(notes.map((n) => n % 12))
    const samePcs =
      targetPcs.size === playedPcs.size && [...targetPcs].every((pc) => playedPcs.has(pc))
    const bassOk = Math.min(...notes) % 12 === target[0] % 12
    recent.current = []

    setTotal((t) => t + 1)
    if (samePcs && bassOk) {
      setSavedCorrect(savedCorrect + 1)
      lockedRef.current = true
      setCorrect((c) => c + 1)
      setStreak((s) => s + 1)
      setFeedback({ kind: 'correct' })
      nextTimer.current = setTimeout(() => nextQuestion(), 1200)
    } else {
      setStreak(0)
      setAttempts((a) => a + 1)
      if (samePcs) {
        setFeedback({
          kind: 'wrong',
          message: `Right chord, wrong position. Put ${noteNameForPc(target[0] % 12)} at the bottom (${INVERSION_LABELS[q.inversion]}).`,
        })
      } else {
        const played = [...notes].sort((a, b) => a - b).map((n) => noteNameForPc(n % 12))
        setFeedback({ kind: 'wrong', message: `You played ${played.join(' ')}. Try again.` })
      }
    }
  }, [nextQuestion, savedCorrect, setSavedCorrect])

  useNoteEvents((e) => {
    if (e.type !== 'down' || lockedRef.current) return
    const now = Date.now()
    recent.current = [...recent.current.filter((r) => now - r.t < 2500), { note: e.note, t: now }]
    setFeedback((f) => (f?.kind === 'wrong' ? null : f))
    clearTimeout(checkTimer.current)
    checkTimer.current = setTimeout(check, 350)
  })

  const target = chordMidi(question.root, question.quality, question.inversion)
  const tones = chordTones(question.root, question.quality)
  const revealed = settings.showNotes || attempts >= 2 || feedback?.kind === 'revealed'
  const showHandPlacementNow = showHandPlacement && (revealed || feedback?.kind === 'correct')
  const chordFingerNumbers = chordFingering(
    chordSize(question.quality) as 3 | 4,
    question.inversion,
    hand,
  )
  const chordPlacement: FingerPlacement[] = target.map((note, index) => ({
    note,
    finger: chordFingerNumbers[index],
    hand,
  }))
  const highlights = new Map<number, string>()
  if (revealed || feedback?.kind === 'correct') {
    target.forEach((n) => highlights.set(n, TARGET_COLOR))
  }

  const hear = () => {
    target.forEach((n) => {
      synth.playNote(n, 70)
      setTimeout(() => synth.stopNote(n), 1400)
    })
  }
  const reveal = () => {
    setFeedback({ kind: 'revealed' })
    setStreak(0)
  }
  const def = CHORDS[question.quality]

  return (
    <PracticeShell>
      <Panel title="Chords">
        <div className="flex flex-col gap-2 text-gray-700">
          <p>
            A chord is three or more notes played together. Chords are built from the same recipe in
            every key, so once you know the recipe you know all twelve versions.
          </p>
          <ul className="list-disc pl-5">
            <li>
              <b>Major</b>: {CHORDS.maj.recipe}. Sounds happy.
            </li>
            <li>
              <b>Minor</b>: {CHORDS.min.recipe}. Sounds sad.
            </li>
            <li>
              <b>7th chords</b> add one more note on top and are what makes jazz and blues sound
              like jazz and blues.
            </li>
          </ul>
          <p>
            A <b>chord inversion</b> plays the same notes but with a different one at the bottom.
            Inversions make chords easier to move between.
          </p>
        </div>
      </Panel>

      <Panel>
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <Field label="Chords">
            <select
              className={selectClass}
              value={settings.set}
              onChange={(e) => updateSettings({ set: e.target.value as ChordSet })}
            >
              {Object.entries(CHORD_SETS).map(([id, s]) => (
                <option key={id} value={id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Positions">
            <select
              className={selectClass}
              value={settings.inversions ? 'inv' : 'root'}
              onChange={(e) => updateSettings({ inversions: e.target.value === 'inv' })}
            >
              <option value="root">Root position only</option>
              <option value="inv">Include inversions</option>
            </select>
          </Field>
          <Field label="Hints">
            <select
              className={selectClass}
              value={settings.showNotes ? 'show' : 'hide'}
              onChange={(e) => updateSettings({ showNotes: e.target.value === 'show' })}
            >
              <option value="show">Show the notes</option>
              <option value="hide">Test myself</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 pb-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={showHandPlacement}
              onChange={(e) => setShowHandPlacement(e.target.checked)}
            />
            Show hand placement
          </label>
          {showHandPlacement && (
            <Field label="Hand">
              <select
                className={selectClass}
                value={hand}
                onChange={(e) => setHand(e.target.value as PianoHand)}
              >
                <option value="right">Right hand</option>
                <option value="left">Left hand</option>
              </select>
            </Field>
          )}
          {showHandPlacement && !revealed && feedback?.kind !== 'correct' && (
            <span className="pb-2 text-sm text-gray-500">
              Hand placement appears after the chord is revealed.
            </span>
          )}
          <label className="flex items-center gap-2 pb-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={settings.labels}
              onChange={(e) => updateSettings({ labels: e.target.checked })}
            />
            Letters on keys
          </label>
        </div>

        <Stats
          items={[
            ['Streak', streak],
            ['Correct', `${correct}/${total}`],
          ]}
        />

        <div className="mt-4 text-center">
          <div className="text-5xl font-semibold">
            {chordSymbol(question.root, question.quality)}
          </div>
          <div className="mt-1 text-lg text-gray-600">
            {chordName(question.root, question.quality)}
            {question.inversion > 0 && ` · ${INVERSION_LABELS[question.inversion]}`}
          </div>
          <div className="mt-2 h-7 text-lg font-medium text-violet-700">
            {revealed && tones.map((t) => t.name).join(' – ')}
          </div>
        </div>

        <div className="mx-auto mt-2 max-w-3xl">
          {showHandPlacementNow ? (
            <HandPlacement from={FROM} to={TO} placements={chordPlacement}>
              <Keyboard from={FROM} to={TO} highlights={highlights} labels={settings.labels} />
            </HandPlacement>
          ) : (
            <Keyboard from={FROM} to={TO} highlights={highlights} labels={settings.labels} />
          )}
        </div>

        <div className="mt-3 flex min-h-12 flex-wrap items-center gap-3">
          {feedback?.kind === 'correct' && (
            <span className="font-medium text-green-600">
              Yes! {chordSymbol(question.root, question.quality)} ✓
            </span>
          )}
          {feedback?.kind === 'wrong' && (
            <span className="font-medium text-red-600">{feedback.message}</span>
          )}
          {feedback?.kind === 'revealed' && (
            <span className="text-gray-600">Here it is. Play it to continue.</span>
          )}
          {!feedback && (
            <span className="text-gray-500">
              Play {chordSymbol(question.root, question.quality)} on your keyboard or the keys
              above.
            </span>
          )}
          {streak >= GOAL && (
            <span className="font-medium text-green-600">🔥 {streak} in a row</span>
          )}
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          <button className={ghostButtonClass} onClick={hear}>
            🔊 Hear it
          </button>
          {!revealed && (
            <button className={ghostButtonClass} onClick={reveal}>
              Show me
            </button>
          )}
          <button className={clsx(buttonClass)} onClick={() => nextQuestion()}>
            Skip
          </button>
        </div>
        <p className="mt-4 text-sm text-gray-500">
          {def.label} chord = {def.recipe}.
        </p>
      </Panel>
    </PracticeShell>
  )
}
