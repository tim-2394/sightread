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

export type FingerShape = {
  note: number
  finger: number
  centerX: number
  baseX: number
  badgeY: number
  path: string
  jointPath: string
}

export type HandShape = {
  palmPath: string
  fingers: FingerShape[]
}

/** Make an articulated hand silhouette whose fingertips land on the assigned keys. */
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

  const left = points[0].key.centerX - 13
  const right = points[points.length - 1].key.centerX + 13
  const middle = (left + right) / 2
  const palmPath = [
    `M ${middle - 18} 127`,
    `C ${middle - 25} 121 ${middle - 26} 116 ${middle - 24} 112`,
    `C ${left - 7} 108 ${left - 3} 98 ${left + 4} 91`,
    `Q ${left + 13} 84 ${left + 20} 96`,
    `Q ${middle - 12} 88 ${middle} 95`,
    `Q ${middle + 12} 88 ${right - 20} 96`,
    `Q ${right - 13} 84 ${right - 4} 91`,
    `C ${right + 3} 98 ${right + 7} 108 ${middle + 24} 112`,
    `C ${middle + 26} 116 ${middle + 25} 121 ${middle + 18} 127`,
    `Q ${middle} 133 ${middle - 18} 127 Z`,
  ].join(' ')

  const side = hand === 'right' ? 1 : -1
  const fingers = points.map(({ placement, key }): FingerShape => {
    const tipX = key.centerX
    const tipY = key.fingertipY
    const isThumb = placement.finger === 1
    const baseX = tipX + (isThumb ? side * 19 : side * (10 - (placement.finger - 2) * 5))
    const baseY = 100
    const halfWidth = isThumb ? 7.4 : 6.8
    const jointY = tipY + (baseY - tipY) * 0.56
    const path = [
      `M ${tipX - halfWidth * 0.62} ${tipY + 3}`,
      `C ${tipX - halfWidth - 2} ${tipY + 13} ${baseX - halfWidth - 2} ${baseY - 18} ${baseX - halfWidth} ${baseY - 4}`,
      `Q ${baseX - halfWidth} ${baseY + 2} ${baseX} ${baseY + 2}`,
      `Q ${baseX + halfWidth} ${baseY + 2} ${baseX + halfWidth} ${baseY - 4}`,
      `C ${baseX + halfWidth + 2} ${baseY - 18} ${tipX + halfWidth + 2} ${tipY + 13} ${tipX + halfWidth * 0.62} ${tipY + 3}`,
      `Q ${tipX} ${tipY - 1} ${tipX - halfWidth * 0.62} ${tipY + 3} Z`,
    ].join(' ')
    const jointPath = `M ${baseX - halfWidth + 1} ${jointY} Q ${baseX} ${jointY + 3} ${baseX + halfWidth - 1} ${jointY}`

    return {
      note: placement.note,
      finger: placement.finger,
      centerX: tipX,
      baseX,
      badgeY: key.badgeY,
      path,
      jointPath,
    }
  })

  return { palmPath, fingers }
}
