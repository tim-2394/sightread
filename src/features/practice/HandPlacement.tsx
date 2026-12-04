import type { PropsWithChildren } from 'react'
import {
  getHandShape,
  getKeyboardGeometry,
  HAND_VIEW_EXTENSION,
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
  const postureHands: readonly PianoHand[] = hands.length ? hands : ['right']

  return (
    <div className="space-y-3">
      <div
        className="relative"
        style={{ paddingBottom: `${(HAND_VIEW_EXTENSION / Math.max(keyboard.width, 1)) * 100}%` }}
      >
        {children}
        <KeyboardHandOverlay keyboard={keyboard} hands={hands} placements={placements} />
      </div>
      <figure className="overflow-hidden rounded-lg bg-amber-50">
        <div className={postureHands.length > 1 ? 'grid grid-cols-1 md:grid-cols-2' : undefined}>
          {postureHands.map((hand) => (
            <PostureView key={hand} hand={hand} />
          ))}
        </div>
        <figcaption className="px-3 pb-3 text-center text-sm text-gray-700">
          Finger numbers mark the assigned keys. Keep your wrist relaxed and fingers gently curved.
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
      viewBox={`0 0 ${keyboard.width} ${keyboard.height + HAND_VIEW_EXTENSION}`}
      width={keyboard.width}
      height={keyboard.height + HAND_VIEW_EXTENSION}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {hands.map((hand) => {
        const shape = getHandShape(hand, placements, keyboard)
        if (!shape) return null
        const mirror =
          hand === 'left' ? `translate(${shape.mirrorCenter * 2} 0) scale(-1 1)` : undefined

        return (
          <g key={hand}>
            <g transform={mirror}>
              <path
                d={shape.outlinePath}
                fill="#e7aa89"
                fillOpacity={0.43}
                stroke="#7c4b37"
                strokeOpacity={0.82}
                strokeWidth={1.6}
                strokeLinejoin="round"
              />
              <g
                fill="none"
                stroke="#9a6a54"
                strokeOpacity={0.68}
                strokeWidth={1.3}
                strokeLinecap="round"
              >
                {shape.palmCreases.map((path) => (
                  <path key={path} d={path} />
                ))}
              </g>
            </g>
            {shape.fingertips.map((tip) => (
              <g key={tip.note}>
                <circle cx={tip.centerX} cy={tip.badgeY} r={7.2} fill="#1d4ed8" />
                <text
                  x={tip.centerX}
                  y={tip.badgeY + 3.6}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  fill="white"
                >
                  {tip.finger}
                </text>
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}

export function PostureView({ hand = 'right' }: { hand?: PianoHand }) {
  const labelX = hand === 'left' ? 265 : 18

  return (
    <svg
      viewBox="0 0 360 150"
      className="mx-auto block w-full max-w-xl"
      role="img"
      aria-label={`Side profile of the ${hand} hand with a level wrist, curved finger, and thumb at the key`}
    >
      <g transform={hand === 'left' ? 'translate(360 0) scale(-1 1)' : undefined}>
        <rect x={214} y={98} width={100} height={35} fill="#fffdf5" stroke="#57534e" />
        <rect x={202} y={133} width={124} height={9} rx={1} fill="#a8a29e" />
        <path
          d="M 18 55 H 150 C 171 55 184 46 197 31 C 209 18 228 17 244 26 C 260 35 272 54 282 69 L 303 91 Q 311 98 310 102 Q 308 107 302 104 L 279 83 C 265 70 251 61 237 61 C 224 61 216 70 208 84 C 201 97 193 103 181 101 C 170 99 166 90 165 78 C 164 68 160 61 150 61 H 18 Z"
          fill="#e7aa89"
          fillOpacity={0.55}
          stroke="#7c4b37"
          strokeWidth={1.7}
          strokeLinejoin="round"
        />
        <path
          d="M 18 58 H 150"
          fill="none"
          stroke="#a16207"
          strokeDasharray="4 4"
          strokeWidth={1.2}
        />
        <path
          d="M 266 57 Q 273 62 278 70"
          fill="none"
          stroke="#9a6a54"
          strokeOpacity={0.72}
          strokeWidth={1.1}
          strokeLinecap="round"
        />
        <path
          d="M 177 72 C 189 72 198 79 205 88 L 213 97 Q 217 102 212 105 Q 207 107 203 102 L 188 88 Q 182 82 175 83 Z"
          fill="#d99a76"
          stroke="#7c4b37"
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      </g>
      <text x={labelX} y={40} fontSize={10} fontWeight={600} fill="#92400e">
        {hand === 'left' ? 'Left hand' : 'Right hand'}
      </text>
      <text x={labelX} y={51} fontSize={8} fontWeight={600} fill="#92400e">
        level wrist
      </text>
    </svg>
  )
}
