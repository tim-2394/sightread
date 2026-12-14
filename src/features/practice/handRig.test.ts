import { describe, expect, test } from 'bun:test'
import { getHandShape, getKeyboardGeometry, type FingerPlacement } from './handPlacementGeometry'
import { computeRig } from './handRig'

const keyboard = getKeyboardGeometry(55, 76)

describe('computeRig', () => {
  test('poses all five finger pieces and badges the assigned keys', () => {
    const placements: FingerPlacement[] = [
      { note: 66, finger: 1, hand: 'right' },
      { note: 70, finger: 3, hand: 'right' },
      { note: 73, finger: 5, hand: 'right' },
    ]
    const shape = getHandShape('right', placements, keyboard)!
    const rig = computeRig('right', shape.fingertips)!
    expect(rig.pieces.map((p) => p.finger).sort()).toEqual([1, 2, 3, 4, 5])
    expect(rig.badges.map((b) => b.finger)).toEqual([1, 3, 5])
    for (const piece of rig.pieces) expect(piece.transform).not.toContain('NaN')
  })

  test('mirrors the placement for the left hand', () => {
    const placements: FingerPlacement[] = [0, 2, 4, 5, 7].map((s, i) => ({
      note: 55 + s,
      finger: 5 - i,
      hand: 'left',
    }))
    const shape = getHandShape('left', placements, keyboard)!
    expect(computeRig('left', shape.fingertips)!.placement).toContain('scale(-')
  })

  test('returns nothing without fingers', () => {
    expect(computeRig('right', [])).toBeNull()
  })
})
