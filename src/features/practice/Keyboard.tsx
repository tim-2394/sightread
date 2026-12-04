import midiState from '@/features/midi'
import { useRef } from 'react'
import {
  BLACK_KEY_HEIGHT,
  BLACK_KEY_WIDTH,
  getKeyboardGeometry,
  KEYBOARD_HEIGHT,
  WHITE_KEY_WIDTH,
} from './handPlacementGeometry'
import { usePressedNotes } from './hooks'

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
  const geometry = getKeyboardGeometry(from, to)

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

  return (
    <svg
      viewBox={`0 0 ${geometry.width} ${KEYBOARD_HEIGHT}`}
      className="block w-full touch-none select-none"
      role="group"
      aria-label="Piano keyboard"
    >
      {geometry.whiteKeys.map(({ note, x }) => (
        <g key={note} {...handlers(note)} style={{ cursor: 'pointer' }}>
          <rect
            x={x}
            y={0}
            width={WHITE_KEY_WIDTH}
            height={KEYBOARD_HEIGHT}
            fill={fillFor(note, 'var(--canvas-key-white)')}
            stroke="var(--canvas-key-white-stroke)"
            strokeWidth={1}
            rx={2}
          />
          {(labels || note % 12 === 0) && (
            <text
              x={x + WHITE_KEY_WIDTH / 2}
              y={KEYBOARD_HEIGHT - 8}
              textAnchor="middle"
              fontSize={note % 12 === 0 && !labels ? 8 : 10}
              fontWeight={600}
              fill="var(--canvas-key-white-label)"
              pointerEvents="none"
            >
              {LETTERS[note % 12]}
              {note % 12 === 0 ? Math.floor(note / 12) - 1 : ''}
            </text>
          )}
        </g>
      ))}
      {badges &&
        geometry.whiteKeys
          .filter(({ note }) => badges.has(note))
          .map(({ note, centerX }) => (
            <g key={`b${note}`} pointerEvents="none">
              <circle cx={centerX} cy={KEYBOARD_HEIGHT - 30} r={9} fill="#1d4ed8" />
              <text
                x={centerX}
                y={KEYBOARD_HEIGHT - 26}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="white"
              >
                {badges.get(note)}
              </text>
            </g>
          ))}
      {geometry.blackKeys.map(({ note, x }) => (
        <rect
          key={note}
          x={x}
          y={0}
          width={BLACK_KEY_WIDTH}
          height={BLACK_KEY_HEIGHT}
          fill={fillFor(note, 'var(--canvas-key-black)')}
          stroke="var(--canvas-key-black-stroke)"
          rx={2}
          style={{ cursor: 'pointer' }}
          {...handlers(note)}
        />
      ))}
    </svg>
  )
}
