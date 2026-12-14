import type { FingerTip, PianoHand } from './handPlacementGeometry'

/**
 * A real right-hand photo (fingers up) split into palm + five finger pieces. Each finger piece is
 * rotated around its knuckle and shortened along its axis so its pad lands on the target key.
 * Everything below is in image pixels of `HAND_IMAGE`.
 */
export const HAND_IMAGE = { src: '/hands/right-hand-overlay.webp', width: 600, height: 770 }

type Pt = readonly [number, number]

type FingerRig = {
  finger: number
  tip: Pt
  pivot: Pt
  /** Polygon of the finger piece. Extends a little below the palm cut so rotation shows no gap. */
  clip: readonly Pt[]
}

export const FINGER_RIGS: readonly FingerRig[] = [
  {
    finger: 1,
    tip: [62, 325],
    pivot: [160, 505],
    clip: [
      [0, 270],
      [150, 300],
      [170, 432],
      [190, 535],
      [95, 555],
      [0, 440],
    ],
  },
  {
    finger: 2,
    tip: [198, 92],
    pivot: [214, 330],
    clip: [
      [150, 0],
      [260, 0],
      [260, 345],
      [160, 345],
    ],
  },
  {
    finger: 3,
    tip: [302, 45],
    pivot: [310, 334],
    clip: [
      [260, 0],
      [358, 0],
      [358, 348],
      [260, 345],
    ],
  },
  {
    finger: 4,
    tip: [400, 90],
    pivot: [395, 340],
    clip: [
      [358, 0],
      [440, 0],
      [440, 350],
      [358, 348],
    ],
  },
  {
    finger: 5,
    tip: [497, 170],
    pivot: [470, 395],
    clip: [
      [440, 100],
      [600, 100],
      [600, 435],
      [500, 430],
      [440, 358],
    ],
  },
]

/** Everything not covered by a finger piece. Drawn last so the finger seams hide under it. */
export const PALM_CLIP: readonly Pt[] = [
  [163, 332],
  [268, 332],
  [352, 336],
  [440, 350],
  [500, 418],
  [600, 418],
  [600, 770],
  [0, 770],
  [0, 540],
  [95, 540],
  [175, 520],
  [163, 432],
]

/** Draw order, back to front. */
export const FINGER_ORDER = [1, 5, 4, 2, 3] as const

/** Image pixels to keyboard units. A five-finger C position spans about four white keys. */
const SCALE = 0.22
const WHITE_KEY_WIDTH = 24
const RELAXED_TIP_Y = 80
const MIN_RATIO = 0.5
const MAX_RATIO = 1.08
/** How curled a finger is on its key: the pivot sits this fraction of a finger length back. */
const CURL = 0.85

export type RigPiece = { finger: number; transform: string }
export type Rig = {
  /** Places the whole image: apply to the group holding every piece. */
  placement: string
  pieces: RigPiece[]
  badges: { note: number; finger: number; x: number; y: number }[]
}

function dist(a: Pt, b: Pt) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function round(n: number) {
  return Math.round(n * 100) / 100
}

/** Target pad positions for all five fingers; unassigned fingers are interpolated and relaxed. */
function fingerTargets(fingertips: readonly FingerTip[], dir: 1 | -1) {
  const assigned = new Map(fingertips.map((tip) => [tip.finger, tip]))
  // Fingers run in key order on the keyboard, with finger 1 first for the right hand.
  const slot = (finger: number) => (dir === 1 ? finger : 6 - finger)
  const xOf = (finger: number): number => {
    const direct = assigned.get(finger)
    if (direct) return direct.centerX
    const fingers = [1, 2, 3, 4, 5]
    const lower = fingers.filter((f) => assigned.has(f) && slot(f) < slot(finger)).at(-1)
    const upper = fingers.find((f) => assigned.has(f) && slot(f) > slot(finger))
    if (lower && upper) {
      const lowX = assigned.get(lower)!.centerX
      const highX = assigned.get(upper)!.centerX
      return lowX + ((highX - lowX) * (slot(finger) - slot(lower))) / (slot(upper) - slot(lower))
    }
    if (lower) return assigned.get(lower)!.centerX + WHITE_KEY_WIDTH * (slot(finger) - slot(lower))
    return assigned.get(upper!)!.centerX - WHITE_KEY_WIDTH * (slot(upper!) - slot(finger))
  }
  return FINGER_RIGS.map((rig) => {
    const tip = assigned.get(rig.finger)
    return { rig, x: xOf(rig.finger), y: tip ? tip.tipY : RELAXED_TIP_Y, assigned: !!tip }
  })
}

/** Pose the hand photo so every assigned finger pad lands on its key. */
export function computeRig(hand: PianoHand, fingertips: readonly FingerTip[]): Rig | null {
  if (fingertips.length === 0) return null
  const dir = hand === 'right' ? 1 : -1
  const targets = fingerTargets(fingertips, dir)
  const used = targets.filter((t) => t.assigned)

  const naturalTip = (rig: FingerRig) => rig.tip
  const length = (rig: FingerRig) => dist(naturalTip(rig), rig.pivot) * SCALE
  const meanTargetX = used.reduce((sum, t) => sum + t.x, 0) / used.length
  const meanPivotU = used.reduce((sum, t) => sum + t.rig.pivot[0], 0) / used.length
  const meanPivotV = used.reduce((sum, t) => sum + t.rig.pivot[1], 0) / used.length
  const pivotY = used.reduce((sum, t) => sum + t.y + CURL * length(t.rig), 0) / used.length

  const ox = meanTargetX - dir * SCALE * meanPivotU
  const oy = pivotY - SCALE * meanPivotV
  // Image space (u, v) of a keyboard point, undoing the placement below.
  const toU = (x: number) => (dir * (x - ox)) / SCALE
  const toV = (y: number) => (y - oy) / SCALE

  type Pose = { angle: number; ratio: number }
  const poses = new Map<number, Pose>()
  const naturalAngle = (rig: FingerRig) =>
    Math.atan2(naturalTip(rig)[1] - rig.pivot[1], naturalTip(rig)[0] - rig.pivot[0])
  for (const { rig, x, y, assigned } of targets) {
    if (!assigned) continue
    const [px, py] = rig.pivot
    const du = toU(x) - px
    const dv = toV(y) - py
    poses.set(rig.finger, {
      angle: Math.atan2(dv, du) - naturalAngle(rig),
      ratio: clamp(Math.hypot(du, dv) / dist(naturalTip(rig), rig.pivot), MIN_RATIO, MAX_RATIO),
    })
  }
  // Fingers without a key relax: they follow their neighbours' lean and are slightly curled.
  const slotOrder = [1, 2, 3, 4, 5]
  for (const rig of FINGER_RIGS) {
    if (poses.has(rig.finger)) continue
    const slot = (f: number) => (dir === 1 ? f : 6 - f)
    const below = slotOrder.filter((f) => poses.has(f) && slot(f) < slot(rig.finger)).at(-1)
    const above = slotOrder.find((f) => poses.has(f) && slot(f) > slot(rig.finger))
    const lo = below ? poses.get(below)! : undefined
    const hi = above ? poses.get(above)! : undefined
    let t = 0.5
    if (below && above) t = (slot(rig.finger) - slot(below)) / (slot(above) - slot(below))
    const a = lo ?? hi!
    const b = hi ?? lo!
    poses.set(rig.finger, {
      angle: a.angle + (b.angle - a.angle) * t,
      ratio: clamp((a.ratio + (b.ratio - a.ratio) * t) * 0.9, MIN_RATIO, MAX_RATIO),
    })
  }

  const toDeg = (rad: number) => round((rad * 180) / Math.PI)
  const pieces: RigPiece[] = FINGER_RIGS.map((rig) => {
    const [px, py] = rig.pivot
    const pose = poses.get(rig.finger)!
    const natural = naturalAngle(rig)
    return {
      finger: rig.finger,
      transform: `translate(${px} ${py}) rotate(${toDeg(natural + pose.angle)}) scale(${round(pose.ratio)} 1) rotate(${-toDeg(natural)}) translate(${-px} ${-py})`,
    }
  })
  const badges: Rig['badges'] = fingertips.map((tip) => ({
    note: tip.note,
    finger: tip.finger,
    x: tip.centerX,
    y: tip.tipY + 12,
  }))

  return {
    placement: `translate(${round(ox)} ${round(oy)}) scale(${dir * SCALE} ${SCALE})`,
    pieces,
    badges,
  }
}
