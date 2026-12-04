import type { PropsWithChildren } from 'react'
import {
  getHandShape,
  getKeyboardGeometry,
  type FingerPlacement,
  type PianoHand,
} from './handPlacementGeometry'

type HandPlacementProps = PropsWithChildren<{
  from: number
  to: number
  placements: readonly FingerPlacement[]
}>

export function HandPlacement({ from, to, placements, children }: HandPlacementProps) {
  const keyboard = getKeyboardGeometry(from, to)
  const hands: PianoHand[] = [...new Set(placements.map((placement) => placement.hand))]

  return (
    <div className="space-y-3">
      <div className="relative">
        {children}
        <KeyboardHandOverlay keyboard={keyboard} hands={hands} placements={placements} />
      </div>
      <figure className="overflow-hidden rounded-lg bg-amber-50">
        <PostureView hand={hands.length === 1 ? hands[0] : 'right'} />
        <figcaption className="px-3 pb-3 text-center text-sm text-gray-700">
          Finger numbers mark each key. Side view: keep your wrist relaxed and level, with gently
          curved fingers.
        </figcaption>
      </figure>
    </div>
  )
}

export function KeyboardHandOverlay({
  keyboard,
  hands,
  placements,
}: {
  keyboard: ReturnType<typeof getKeyboardGeometry>
  hands: readonly PianoHand[]
  placements: readonly FingerPlacement[]
}) {
  return (
    <svg
      viewBox={`0 0 ${keyboard.width} ${keyboard.height}`}
      width={keyboard.width}
      height={keyboard.height}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {hands.map((hand) => {
        const shape = getHandShape(hand, placements, keyboard)
        if (!shape) return null
        return (
          <g key={hand}>
            <g
              fill="#e7aa89"
              fillOpacity={0.46}
              stroke="#7c4b37"
              strokeOpacity={0.78}
              strokeWidth={1.4}
              strokeLinejoin="round"
            >
              <path d={shape.palmPath} />
              {shape.fingers.map((finger) => (
                <path key={finger.note} d={finger.path} />
              ))}
            </g>
            <g
              fill="none"
              stroke="#8e5d49"
              strokeOpacity={0.75}
              strokeWidth={1}
              strokeLinecap="round"
            >
              {shape.fingers.map((finger) => (
                <path key={finger.note} d={finger.jointPath} />
              ))}
            </g>
            <g fill="#fff7ed" fillOpacity={0.9} stroke="#8e5d49" strokeWidth={0.8}>
              {shape.fingers.map((finger) => (
                <ellipse
                  key={finger.note}
                  cx={finger.centerX}
                  cy={keyboard.keys.get(finger.note)!.fingertipY + 3}
                  rx={3.6}
                  ry={2.1}
                />
              ))}
            </g>
            <g>
              {shape.fingers.map((finger) => (
                <g key={finger.note}>
                  <circle cx={finger.centerX} cy={finger.badgeY} r={7.3} fill="#1d4ed8" />
                  <text
                    x={finger.centerX}
                    y={finger.badgeY + 3.7}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={700}
                    fill="white"
                  >
                    {finger.finger}
                  </text>
                </g>
              ))}
            </g>
          </g>
        )
      })}
    </svg>
  )
}

export function PostureView({ hand = 'right' }: { hand?: PianoHand }) {
  return (
    <svg
      viewBox="0 0 360 145"
      className="mx-auto block w-full max-w-xl"
      role="img"
      aria-label="Side view of a relaxed wrist and curved fingers above the piano keys"
    >
      <g transform={hand === 'left' ? 'translate(360 0) scale(-1 1)' : undefined}>
        <path
          d="M 18 78 H 86 Q 98 78 107 69"
          fill="none"
          stroke="#d99a76"
          strokeWidth={23}
          strokeLinecap="round"
        />
        <line x1={18} y1={78} x2={87} y2={78} stroke="#a16207" strokeDasharray="4 4" />
        <path
          d="M 88 77 Q 101 76 110 63 Q 120 51 135 56 L 184 69 Q 194 72 190 80 Q 188 84 181 82 L 145 72 Q 133 69 126 78 Q 119 87 112 91 L 96 91 Z"
          fill="#e7aa89"
          stroke="#7c4b37"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <path
          d="M 110 68 Q 116 62 122 67 Q 128 71 132 84 L 134 91 Q 134 96 129 97 Q 124 97 123 92 L 120 82"
          fill="#e7aa89"
          stroke="#7c4b37"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <path
          d="M 128 58 Q 137 54 142 61 Q 146 66 145 77 L 143 91 Q 142 96 137 96 Q 132 96 132 91 L 134 75"
          fill="#e7aa89"
          stroke="#7c4b37"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <path
          d="M 146 61 Q 154 58 159 65 Q 163 70 161 80 L 159 92 Q 158 97 153 97 Q 148 97 148 92 L 150 77"
          fill="#e7aa89"
          stroke="#7c4b37"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <path
          d="M 164 66 Q 172 63 177 69 Q 181 73 180 82 L 178 92 Q 177 97 172 97 Q 168 97 168 92 L 169 81"
          fill="#e7aa89"
          stroke="#7c4b37"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <rect x={20} y={96} width={320} height={34} rx={2} fill="#a8a29e" />
        {Array.from({ length: 14 }, (_, i) => (
          <rect
            key={i}
            x={24 + i * 22.2}
            y={96}
            width={21.5}
            height={31}
            fill="#fffdf5"
            stroke="#57534e"
            strokeWidth={0.7}
          />
        ))}
        {[0, 1, 3, 4, 5, 7, 8, 10, 11, 12].map((i) => (
          <rect key={i} x={38 + i * 22.2} y={96} width={10} height={18} rx={1} fill="#292524" />
        ))}
      </g>
      <text x={hand === 'left' ? 266 : 18} y={64} fontSize={8} fontWeight={600} fill="#92400e">
        wrist height
      </text>
    </svg>
  )
}
