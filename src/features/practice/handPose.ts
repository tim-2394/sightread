import type { FingerTip, PianoHand } from './handPlacementGeometry'
import { HAND_POSES } from './handPoseData'

const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10])
const FIVE_FINGER_POSE = 'five-1w2w3w4w5w'
/** Image pixels to keyboard units: a five-finger C position spans about four white keys. */
const MIN_SCALE = 0.17
const MAX_SCALE = 0.27
const DEFAULT_SCALE = 0.22

export type PoseFit = {
  src: string
  width: number
  height: number
  /** SVG transform placing the pose image on the keyboard (mirrored for the left hand). */
  placement: string
  badges: { note: number; finger: number; x: number; y: number }[]
}

/** Pose id for the white/black pattern of the pressed keys, e.g. `tri-1w3b5w`. */
export function poseId(fingertips: readonly FingerTip[]): string | null {
  const parts = [...fingertips]
    .sort((a, b) => a.finger - b.finger)
    .map((tip) => `${tip.finger}${BLACK_PITCH_CLASSES.has(tip.note % 12) ? 'b' : 'w'}`)
  const key = parts.join('')
  if (fingertips.length === 3 && HAND_POSES[`tri-${key}`]) return `tri-${key}`
  if (fingertips.length === 4 && HAND_POSES[`sev-${key}`]) return `sev-${key}`
  if (fingertips.length === 5 && HAND_POSES[`five-${key}`]) return `five-${key}`
  // Fewer fingers on white keys (early lessons): use the five-finger position.
  if (parts.every((part) => part.endsWith('w'))) return FIVE_FINGER_POSE
  return null
}

/** Fit a photo pose so each pressing fingertip lands on its key. Left hand mirrors the photo. */
export function fitPose(hand: PianoHand, fingertips: readonly FingerTip[]): PoseFit | null {
  const id = poseId(fingertips)
  if (!id) return null
  const pose = HAND_POSES[id]
  const dir = hand === 'right' ? 1 : -1
  const pts = fingertips.map((tip) => {
    const [u, v] = pose.tips[tip.finger - 1]
    return { tip, u, v }
  })
  const n = pts.length
  const mean = (f: (p: (typeof pts)[number]) => number) => pts.reduce((sum, p) => sum + f(p), 0) / n
  const meanU = mean((p) => p.u)
  const meanV = mean((p) => p.v)
  const meanX = mean((p) => p.tip.centerX)
  const meanY = mean((p) => p.tip.tipY)
  let cov = 0
  let variance = 0
  for (const p of pts) {
    cov += (p.u - meanU) * dir * (p.tip.centerX - meanX)
    variance += (p.u - meanU) ** 2
  }
  const raw = variance > 0 ? cov / variance : DEFAULT_SCALE
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, raw))
  const ox = meanX - dir * scale * meanU
  const oy = meanY - scale * meanV
  const round = (value: number) => Math.round(value * 100) / 100
  return {
    src: `/hands/poses/${id}.webp`,
    width: pose.width,
    height: pose.height,
    placement: `translate(${round(ox)} ${round(oy)}) scale(${dir * scale} ${scale})`,
    badges: pts.map((p) => ({
      note: p.tip.note,
      finger: p.tip.finger,
      x: p.tip.centerX,
      y: round(oy + scale * p.v + 14),
    })),
  }
}
