export type PianoHand = 'left' | 'right'

export type FingerPlacement = {
  note: number
  finger: number
  hand: PianoHand
}

export const WHITE_KEY_WIDTH = 24
export const KEYBOARD_HEIGHT = 130
export const BLACK_KEY_WIDTH = 15
export const BLACK_KEY_HEIGHT = 80
export const HAND_VIEW_EXTENSION = 76

const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10])

export type PianoKeyGeometry = {
  note: number
  x: number
  y: number
  width: number
  height: number
  centerX: number
  fingertipY: number
  badgeY: number
  isBlack: boolean
}

export type KeyboardGeometry = {
  width: number
  height: number
  whiteKeys: PianoKeyGeometry[]
  blackKeys: PianoKeyGeometry[]
  keys: ReadonlyMap<number, PianoKeyGeometry>
}

/** Match the drawing geometry used by the practice keyboard. */
export function getKeyboardGeometry(from: number, to: number): KeyboardGeometry {
  const whiteNotes: number[] = []
  for (let note = from; note <= to; note++) {
    if (!BLACK_PITCH_CLASSES.has(note % 12)) whiteNotes.push(note)
  }

  const whiteIndex = new Map(whiteNotes.map((note, index) => [note, index]))
  const whiteKeys = whiteNotes.map((note, index): PianoKeyGeometry => {
    const x = index * WHITE_KEY_WIDTH
    return {
      note,
      x,
      y: 0,
      width: WHITE_KEY_WIDTH,
      height: KEYBOARD_HEIGHT,
      centerX: x + WHITE_KEY_WIDTH / 2,
      fingertipY: 76,
      badgeY: KEYBOARD_HEIGHT - 27,
      isBlack: false,
    }
  })

  const blackKeys: PianoKeyGeometry[] = []
  for (let note = from; note <= to; note++) {
    if (!BLACK_PITCH_CLASSES.has(note % 12)) continue
    const leftIndex = whiteIndex.get(note - 1)
    if (leftIndex === undefined) continue
    const x = (leftIndex + 1) * WHITE_KEY_WIDTH - BLACK_KEY_WIDTH / 2
    blackKeys.push({
      note,
      x,
      y: 0,
      width: BLACK_KEY_WIDTH,
      height: BLACK_KEY_HEIGHT,
      centerX: x + BLACK_KEY_WIDTH / 2,
      fingertipY: 43,
      badgeY: BLACK_KEY_HEIGHT - 14,
      isBlack: true,
    })
  }

  return {
    width: whiteKeys.length * WHITE_KEY_WIDTH,
    height: KEYBOARD_HEIGHT,
    whiteKeys,
    blackKeys,
    keys: new Map([...whiteKeys, ...blackKeys].map((key) => [key.note, key])),
  }
}

export type FingerTip = {
  note: number
  finger: number
  centerX: number
  tipY: number
  badgeY: number
}

export type HandShape = {
  outlinePath: string
  palmCreases: string[]
  fingertips: FingerTip[]
  mirrorCenter: number
}

const WHITE_TIP_Y = [90, 80, 67, 77, 86]
const BLACK_TIP_Y = [64, 57, 44, 54, 63]

function fingerTipY(finger: number, isBlack: boolean) {
  return (isBlack ? BLACK_TIP_Y : WHITE_TIP_Y)[finger - 1]
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/** Make one continuous, articulated hand outline with fingertips on the assigned keys. */
export function getHandShape(
  hand: PianoHand,
  placements: readonly FingerPlacement[],
  keyboard: KeyboardGeometry,
): HandShape | null {
  const points = placements
    .filter((placement) => placement.hand === hand)
    .map((placement) => ({ placement, key: keyboard.keys.get(placement.note) }))
    .filter((point): point is { placement: FingerPlacement; key: PianoKeyGeometry } => !!point.key)
    .sort((a, b) => a.key.centerX - b.key.centerX)

  if (points.length === 0) return null

  const actualMin = Math.min(...points.map(({ key }) => key.centerX))
  const actualMax = Math.max(...points.map(({ key }) => key.centerX))
  const mirrorCenter = (actualMin + actualMax) / 2
  const toHandX = (x: number) => (hand === 'right' ? x : 2 * mirrorCenter - x)
  const assigned = new Map(
    points.map(({ placement, key }) => [
      placement.finger,
      { x: toHandX(key.centerX), key, placement },
    ]),
  )

  const handTips = Array.from({ length: 5 }, (_, index) => {
    const finger = index + 1
    const direct = assigned.get(finger)
    if (direct) {
      return {
        finger,
        x: direct.x,
        y: fingerTipY(finger, direct.key.isBlack),
        assigned: true,
        note: direct.placement.note,
        actualX: direct.key.centerX,
        badgeY: Math.min(
          direct.key.isBlack ? 70 : 114,
          fingerTipY(finger, direct.key.isBlack) + 12,
        ),
      }
    }

    let lower = finger - 1
    while (lower > 0 && !assigned.has(lower)) lower--
    let upper = finger + 1
    while (upper <= 5 && !assigned.has(upper)) upper++
    let x: number
    if (lower > 0 && upper <= 5) {
      const lowX = assigned.get(lower)!.x
      const highX = assigned.get(upper)!.x
      x = lowX + ((highX - lowX) * (finger - lower)) / (upper - lower)
    } else if (lower > 0) {
      x = assigned.get(lower)!.x + WHITE_KEY_WIDTH * (finger - lower)
    } else {
      x = assigned.get(upper)!.x - WHITE_KEY_WIDTH * (upper - finger)
    }
    return {
      finger,
      x,
      y: fingerTipY(finger, false) - 7,
      assigned: false,
      note: undefined,
      actualX: hand === 'right' ? x : 2 * mirrorCenter - x,
      badgeY: undefined,
    }
  })

  const firstX = handTips[0].x
  const lastX = handTips[4].x
  const center = (firstX + lastX) / 2
  const span = lastX - firstX
  const palmWidth = clamp(span * 0.72, 76, 132)
  const palmLeft = center - palmWidth / 2
  const palmRight = center + palmWidth / 2
  const rootXs = handTips.map((_, index) => palmLeft + 12 + (index * (palmWidth - 24)) / 4)
  const wristWidth = clamp(palmWidth * 0.43, 38, 58)
  const wristLeft = center - wristWidth / 2
  const wristRight = center + wristWidth / 2
  const tipWidths = [14, 13, 14, 12, 10]
  const rootWidths = [18, 17, 17, 16, 14]
  const rootY = 128
  const thumbRootY = 148
  const wristBottom = KEYBOARD_HEIGHT + HAND_VIEW_EXTENSION - 7
  const valleyY = rootY + 17
  const contour = [
    `M ${wristLeft} ${wristBottom}`,
    `C ${wristLeft - 2} 184 ${palmLeft - 4} 169 ${palmLeft} 153`,
    `C ${palmLeft + 1} 145 ${palmLeft + 1} 137 ${rootXs[0] - 7} ${thumbRootY}`,
    `C ${rootXs[0] - 13} ${thumbRootY - 5} ${handTips[0].x - 17} ${handTips[0].y + 23} ${handTips[0].x - tipWidths[0] / 2} ${handTips[0].y + 5}`,
    `Q ${handTips[0].x} ${handTips[0].y - 5} ${handTips[0].x + tipWidths[0] / 2} ${handTips[0].y + 5}`,
    `C ${handTips[0].x + 17} ${handTips[0].y + 23} ${rootXs[0] + 25} ${thumbRootY - 7} ${rootXs[0] + 14} ${thumbRootY + 5}`,
    `C ${rootXs[0] + 8} ${rootY + 12} ${rootXs[1] - 11} ${rootY + 10} ${rootXs[1] - rootWidths[1] / 2} ${rootY + 3}`,
  ]

  for (let index = 1; index < handTips.length; index++) {
    const tip = handTips[index]
    const width = tipWidths[index]
    const rootX = rootXs[index]
    const rootWidth = rootWidths[index]
    contour.push(
      `C ${rootX - 9} ${rootY - 9} ${tip.x - width} ${tip.y + 22} ${tip.x - width / 2} ${tip.y + 5}`,
      `Q ${tip.x} ${tip.y - 5} ${tip.x + width / 2} ${tip.y + 5}`,
      `C ${tip.x + width} ${tip.y + 22} ${rootX + 9} ${rootY - 9} ${rootX + rootWidth / 2} ${rootY + 3}`,
    )
    if (index < handTips.length - 1) {
      const nextRoot = rootXs[index + 1]
      contour.push(
        `Q ${(rootX + nextRoot) / 2} ${valleyY} ${nextRoot - rootWidths[index + 1] / 2} ${rootY + 3}`,
      )
    }
  }

  contour.push(
    `C ${palmRight - 2} 139 ${palmRight - 2} 146 ${palmRight} 153`,
    `C ${palmRight + 4} 169 ${wristRight + 2} 184 ${wristRight} ${wristBottom}`,
    `Q ${center} ${wristBottom + 10} ${wristLeft} ${wristBottom} Z`,
  )

  const palmCreases = [
    `M ${palmLeft + 19} 151 Q ${center - 12} 162 ${center + 9} 154`,
    `M ${center - 12} 166 Q ${center + 3} 173 ${center + 23} 163`,
  ]

  const fingertips: FingerTip[] = points.map(({ placement, key }) => ({
    note: placement.note,
    finger: placement.finger,
    centerX: key.centerX,
    tipY: handTips[placement.finger - 1].y,
    badgeY: handTips[placement.finger - 1].badgeY!,
  }))

  return {
    outlinePath: contour.join(' '),
    palmCreases,
    fingertips,
    mirrorCenter,
  }
}
