import type { PropsWithChildren } from 'react'
import {
  getHandShape,
  getKeyboardGeometry,
  HAND_VIEW_EXTENSION,
  type FingerPlacement,
  type PianoHand,
} from './handPlacementGeometry'
import { fitPose } from './handPose'
import { computeRig, FINGER_ORDER, FINGER_RIGS, HAND_IMAGE, PALM_CLIP } from './handRig'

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
        const id = `hand-${hand}`
        const pose = fitPose(hand, shape.fingertips)
        if (pose) {
          return (
            <g key={hand}>
              <g opacity={0.88} transform={pose.placement}>
                <image href={pose.src} width={pose.width} height={pose.height} />
              </g>
              <FingerBadges badges={pose.badges} />
            </g>
          )
        }
        const rig = computeRig(hand, shape.fingertips)
        if (!rig) return null

        return (
          <g key={hand}>
            <defs>
              {FINGER_RIGS.map(({ finger, clip }) => (
                <clipPath key={finger} id={`${id}-clip-${finger}`}>
                  <polygon points={clip.map((p) => p.join(',')).join(' ')} />
                </clipPath>
              ))}
              <linearGradient
                id={`${id}-fade`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="560"
                x2="0"
                y2="770"
              >
                <stop offset="0" stopColor="white" />
                <stop offset="1" stopColor="black" />
              </linearGradient>
              <mask
                id={`${id}-mask`}
                maskUnits="userSpaceOnUse"
                x="0"
                y="0"
                width="600"
                height="770"
              >
                <rect width="600" height="770" fill={`url(#${id}-fade)`} />
              </mask>
              <clipPath id={`${id}-clip-palm`}>
                <polygon points={PALM_CLIP.map((p) => p.join(',')).join(' ')} />
              </clipPath>
            </defs>
            <g opacity={0.88} transform={rig.placement} mask={`url(#${id}-mask)`}>
              {FINGER_ORDER.map((finger) => {
                const piece = rig.pieces.find((p) => p.finger === finger)!
                return (
                  <image
                    key={finger}
                    href={HAND_IMAGE.src}
                    width={HAND_IMAGE.width}
                    height={HAND_IMAGE.height}
                    transform={piece.transform}
                    clipPath={`url(#${id}-clip-${finger})`}
                  />
                )
              })}
              <g clipPath={`url(#${id}-clip-palm)`}>
                <image href={HAND_IMAGE.src} width={HAND_IMAGE.width} height={HAND_IMAGE.height} />
              </g>
            </g>
            <FingerBadges badges={rig.badges} />
          </g>
        )
      })}
    </svg>
  )
}

function FingerBadges({
  badges,
}: {
  badges: readonly { note: number; finger: number; x: number; y: number }[]
}) {
  return (
    <>
      {badges.map((badge) => (
        <g key={badge.note}>
          <circle cx={badge.x} cy={badge.y} r={7.2} fill="#1d4ed8" stroke="white" strokeWidth={1} />
          <text
            x={badge.x}
            y={badge.y + 3.6}
            textAnchor="middle"
            fontSize={10}
            fontWeight={700}
            fill="white"
          >
            {badge.finger}
          </text>
        </g>
      ))}
    </>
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
        <rect
          x={214}
          y={98}
          width={100}
          height={35}
          fill="var(--theme-posture-key)"
          stroke="var(--theme-posture-key-stroke)"
        />
        <rect x={202} y={133} width={124} height={9} rx={1} fill="var(--theme-posture-key-base)" />
        <path
          className="theme-posture-skin"
          d="M 18 36 H 128 C 144 36 156 32 169 27 C 180 23 189 19 197 18 C 209 14 228 15 244 24 C 260 33 272 52 282 67 L 303 89 Q 311 96 310 100 Q 308 105 302 102 L 279 81 C 265 68 251 59 237 59 C 224 59 216 68 208 82 C 201 95 193 101 181 99 C 170 97 166 88 165 76 C 164 69 160 63 150 62 C 141 61 137 75 124 78 H 18 Z"
          fill="var(--theme-posture-skin)"
          fillOpacity={0.55}
          stroke="var(--theme-posture-outline)"
          strokeWidth={1.7}
          strokeLinejoin="round"
        />
        <path
          d="M 18 58 H 143"
          fill="none"
          stroke="var(--theme-posture-guide)"
          strokeDasharray="4 4"
          strokeWidth={1.2}
        />
        <path
          d="M 266 57 Q 273 62 278 70"
          fill="none"
          stroke="var(--theme-posture-crease)"
          strokeOpacity={0.72}
          strokeWidth={1.1}
          strokeLinecap="round"
        />
        <path
          className="theme-posture-skin"
          d="M 177 72 C 189 72 198 79 205 88 L 213 97 Q 217 102 212 105 Q 207 107 203 102 L 188 88 Q 182 82 175 83 Z"
          fill="var(--theme-posture-skin)"
          fillOpacity={0.55}
          stroke="var(--theme-posture-outline)"
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      </g>
      <text x={labelX} y={17} fontSize={10} fontWeight={600} fill="var(--theme-posture-label)">
        {hand === 'left' ? 'Left hand' : 'Right hand'}
      </text>
      <text x={labelX} y={30} fontSize={8} fontWeight={600} fill="var(--theme-posture-label)">
        level wrist
      </text>
    </svg>
  )
}
