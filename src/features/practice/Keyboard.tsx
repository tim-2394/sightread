import midiState from '@/features/midi'
import { isBlack } from '@/features/theory'
import { useRef } from 'react'
import { usePressedNotes } from './hooks'

const WHITE_W = 24
const HEIGHT = 130
const BLACK_W = 15
const BLACK_H = 80
const LETTERS: Record<number, string> = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' }

export type KeyboardProps = {
  /** First and last MIDI note. Start on a C and end on a B for a clean look. */
  from: number
  to: number
  /** MIDI note -> fill color for highlighted keys. */
  highlights?: ReadonlyMap<number, string>
  /** Show a letter on every white key. */
  labels?: boolean
  /** MIDI note -> short text (e.g. a finger number) drawn in a circle on the key. */
  badges?: ReadonlyMap<number, string>
  /** Like `highlights`, but also wins over the pressed color. For right/wrong feedback. */
  flash?: ReadonlyMap<number, string>
}

export const PRESSED_COLOR = '#f59e0b'

/**
 * On-screen piano. Clicking or touching keys behaves like a MIDI keyboard:
 * it presses/releases notes on the shared midiState.
 */
export function Keyboard({ from, to, highlights, labels, badges, flash }: KeyboardProps) {
  const pressed = usePressedNotes()
  const held = useRef(new Map<number, number>()) // pointerId -> note

  const whites: number[] = []
  for (let n = from; n <= to; n++) if (!isBlack(n)) whites.push(n)
  const whiteIndex = new Map(whites.map((n, i) => [n, i]))
  const blacks: number[] = []
  for (let n = from; n <= to; n++) if (isBlack(n) && whiteIndex.has(n - 1)) blacks.push(n)

  const fillFor = (note: number, base: string) =>
    flash?.get(note) ?? (pressed.has(note) ? PRESSED_COLOR : (highlights?.get(note) ?? base))

  const handlers = (note: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      try {
        ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
      } catch {
        // Capture is best-effort.
      }
      if (!held.current.has(e.pointerId)) {
        held.current.set(e.pointerId, note)
        midiState.press(note, 80)
      }
    },
    onPointerUp: (e: React.PointerEvent) => release(e.pointerId),
    onPointerCancel: (e: React.PointerEvent) => release(e.pointerId),
  })
  const release = (pointerId: number) => {
    const note = held.current.get(pointerId)
    if (note !== undefined) {
      held.current.delete(pointerId)
      midiState.release(note)
    }
  }

  const width = whites.length * WHITE_W
  return (
    <svg
      viewBox={`0 0 ${width} ${HEIGHT}`}
      className="w-full touch-none select-none"
      role="group"
      aria-label="Piano keyboard"
    >
      {whites.map((note, i) => (
        <g key={note} {...handlers(note)} style={{ cursor: 'pointer' }}>
          <rect
            x={i * WHITE_W}
            y={0}
            width={WHITE_W}
            height={HEIGHT}
            fill={fillFor(note, '#fffdf5')}
            stroke="#44403c"
            strokeWidth={1}
            rx={2}
          />
          {(labels || note % 12 === 0) && (
            <text
              x={i * WHITE_W + WHITE_W / 2}
              y={HEIGHT - 8}
              textAnchor="middle"
              fontSize={note % 12 === 0 && !labels ? 8 : 10}
              fontWeight={600}
              fill="#57534e"
              pointerEvents="none"
            >
              {LETTERS[note % 12]}
              {note % 12 === 0 ? Math.floor(note / 12) - 1 : ''}
            </text>
          )}
        </g>
      ))}
      {badges &&
        whites
          .filter((n) => badges.has(n))
          .map((n) => (
            <g key={`b${n}`} pointerEvents="none">
              <circle
                cx={whiteIndex.get(n)! * WHITE_W + WHITE_W / 2}
                cy={HEIGHT - 30}
                r={9}
                fill="#1d4ed8"
              />
              <text
                x={whiteIndex.get(n)! * WHITE_W + WHITE_W / 2}
                y={HEIGHT - 26}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="white"
              >
                {badges.get(n)}
              </text>
            </g>
          ))}
      {blacks.map((note) => (
        <rect
          key={note}
          x={(whiteIndex.get(note - 1)! + 1) * WHITE_W - BLACK_W / 2}
          y={0}
          width={BLACK_W}
          height={BLACK_H}
          fill={fillFor(note, '#1c1917')}
          stroke="#0c0a09"
          rx={2}
          style={{ cursor: 'pointer' }}
          {...handlers(note)}
        />
      ))}
    </svg>
  )
}
