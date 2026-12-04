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
import { useEffect, useMemo, useState } from 'react'

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const FINGER_NAMES = ['', 'thumb', 'index finger', 'middle finger', 'ring finger', 'pinky']
const FROM = 48 // C3
const TO = 71 // B4
const GOAL = 10

type Hand = 'right' | 'left'
type Mode = 'fingers' | 'find'

/** Five-finger position: right thumb on C4, left pinky on C3. */
function position(hand: Hand, startC: number): { note: number; finger: number }[] {
  return [0, 2, 4, 5, 7].map((semi, i) => ({
    note: startC + semi,
    finger: hand === 'right' ? i + 1 : 5 - i,
  }))
}

const noteName = (n: number) => NAMES[n % 12] + (Math.floor(n / 12) - 1)

export default function HandsPage() {
  usePianoSound()
  useReleaseOnUnmount()
  const [mode, setMode] = useState<Mode>('fingers')
  const [hand, setHand] = useState<Hand>('right')
  const [showHelp, setShowHelp] = useState(true)

  const startC = hand === 'right' ? 60 : 48
  const pos = useMemo(() => position(hand, startC), [hand, startC])

  const pick = (): number =>
    mode === 'fingers'
      ? pos[Math.floor(Math.random() * pos.length)].note
      : // Any white key between C3 and B4.
        (() => {
          const whites = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i).filter(
            (n) => ![1, 3, 6, 8, 10].includes(n % 12),
          )
          return whites[Math.floor(Math.random() * whites.length)]
        })()

  const [target, setTarget] = useState<number>(() => 60)
  const [streak, setStreak] = useState(0)
  const [best, setBest] = useState(0)
  const [message, setMessage] = useState<string | null>(null)

  // A new practice mode or hand needs a fresh target inside its range.
  useEffect(() => {
    setTarget(pick())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, hand])

  function next() {
    setTarget(pick())
    setMessage(null)
  }

  useNoteEvents((e) => {
    if (e.type !== 'down') return
    if (e.note === target) {
      setStreak((s) => {
        const n = s + 1
        setBest((b) => Math.max(b, n))
        return n
      })
      setMessage('Correct!')
      setTarget(pick())
    } else {
      setStreak(0)
      setMessage(`That was ${noteName(e.note)}. Look for ${noteName(target)}.`)
    }
  })

  const finger = pos.find((p) => p.note === target)?.finger
  const badges = useMemo(
    () =>
      mode === 'fingers' && showHelp
        ? new Map(pos.map((p) => [p.note, String(p.finger)]))
        : undefined,
    [mode, showHelp, pos],
  )
  const highlights = useMemo(() => {
    const m = new Map<number, string>()
    if (mode === 'fingers') pos.forEach((p) => m.set(p.note, '#bfdbfe'))
    if (mode === 'find' && showHelp) m.set(target, '#bbf7d0')
    return m
  }, [mode, pos, showHelp, target])

  return (
    <PracticeShell>
      <Panel title="Keys and fingers">
        <p className="mb-4 max-w-prose text-gray-700">
          Fingers are numbered <b>1 to 5</b>, starting from the thumb. Rest your hand on five keys
          in a row: one finger per key, with no jumping around. This is the{' '}
          <b>five-finger position</b>, and almost every beginner song starts here.
        </p>
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <Field label="Practice">
            <select
              className={selectClass}
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as Mode)
                setStreak(0)
                setMessage(null)
              }}
            >
              <option value="fingers">Five-finger position</option>
              <option value="find">Find the key</option>
            </select>
          </Field>
          {mode === 'fingers' && (
            <Field label="Hand">
              <select
                className={selectClass}
                value={hand}
                onChange={(e) => {
                  setHand(e.target.value as Hand)
                  setStreak(0)
                  setMessage(null)
                }}
              >
                <option value="right">Right hand (C4 to G4)</option>
                <option value="left">Left hand (C3 to G3)</option>
              </select>
            </Field>
          )}
          <label className="flex items-center gap-2 pb-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={showHelp}
              onChange={(e) => setShowHelp(e.target.checked)}
            />
            {mode === 'fingers' ? 'Show finger numbers' : 'Show the key'}
          </label>
        </div>

        <div className="mb-4 rounded-lg bg-violet-50 p-4 text-center">
          <div className="text-sm text-gray-600">Press</div>
          <div className="text-4xl font-bold text-violet-800">{noteName(target)}</div>
          {mode === 'fingers' && finger && (
            <div className="text-gray-700">
              with finger <b>{finger}</b> ({FINGER_NAMES[finger]},{' '}
              {hand === 'right' ? 'right' : 'left'} hand)
            </div>
          )}
          <div className="mt-1 h-6 text-sm font-medium text-gray-700">{message}</div>
        </div>

        <Keyboard from={FROM} to={TO} highlights={highlights} badges={badges} labels />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Stats
            items={[
              ['Streak', `${streak}`],
              ['Best', `${best}`],
              ['Goal', `${GOAL} in a row`],
            ]}
          />
          <div className="flex gap-2">
            <button className={ghostButtonClass} onClick={next}>
              Skip
            </button>
            <button
              className={buttonClass}
              onClick={() => {
                setStreak(0)
                setBest(0)
                next()
              }}
            >
              Restart
            </button>
          </div>
        </div>
        {streak >= GOAL && (
          <p className="mt-3 rounded-lg bg-green-100 p-3 font-medium text-green-800">
            {GOAL} in a row. Try it with the help turned off.
          </p>
        )}
      </Panel>
      <Panel title="Hand shape">
        <ul className="list-disc space-y-1 pl-5 text-gray-700">
          <li>Curve your fingers like you hold a ball. Don't lay them flat.</li>
          <li>Play with the fingertips. Keep your wrist level and relaxed.</li>
          <li>Sit so your forearms are level with the keys, and keep your shoulders loose.</li>
          <li>Go slowly. Accuracy first, speed comes later.</li>
        </ul>
      </Panel>
    </PracticeShell>
  )
}
