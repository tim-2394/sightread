import { describe, expect, test } from 'bun:test'
import { getHandShape, getKeyboardGeometry } from './handPlacementGeometry'

describe('getKeyboardGeometry', () => {
  test('matches the practice keyboard dimensions and white-key centers', () => {
    const geometry = getKeyboardGeometry(60, 71)
    expect(geometry.width).toBe(168)
    expect(geometry.height).toBe(130)
    expect(geometry.keys.get(60)?.centerX).toBe(12)
    expect(geometry.keys.get(62)?.centerX).toBe(36)
  })

  test('places black keys at their rendered centers and uses their shorter geometry', () => {
    const geometry = getKeyboardGeometry(60, 71)
    const cSharp = geometry.keys.get(61)!
    const fSharp = geometry.keys.get(66)!
    expect([cSharp.x, cSharp.centerX, cSharp.width, cSharp.height, cSharp.fingertipY]).toEqual([
      16.5, 24, 15, 80, 43,
    ])
    expect(fSharp.centerX).toBe(96)
  })

  test('does not create a black key when its lower white key is outside the range', () => {
    const geometry = getKeyboardGeometry(61, 65)
    expect(geometry.keys.has(61)).toBe(false)
    expect(geometry.blackKeys.map((key) => key.note)).toEqual([63])
  })
})

describe('getHandShape', () => {
  test('returns a fingertip anchored at a black key center', () => {
    const keyboard = getKeyboardGeometry(60, 71)
    const shape = getHandShape('right', [{ note: 61, finger: 1, hand: 'right' }], keyboard)!
    expect(shape.fingers[0].centerX).toBe(keyboard.keys.get(61)!.centerX)
    expect(shape.fingers[0].badgeY).toBe(66)
  })

  test('places the right thumb toward low notes and the left thumb toward high notes', () => {
    const keyboard = getKeyboardGeometry(48, 71)
    const right = getHandShape(
      'right',
      [
        { note: 60, finger: 1, hand: 'right' },
        { note: 62, finger: 2, hand: 'right' },
      ],
      keyboard,
    )!
    const left = getHandShape(
      'left',
      [
        { note: 60, finger: 2, hand: 'left' },
        { note: 62, finger: 1, hand: 'left' },
      ],
      keyboard,
    )!
    expect(right.fingers[0].baseX).toBeGreaterThan(right.fingers[0].centerX)
    expect(left.fingers[1].baseX).toBeLessThan(left.fingers[1].centerX)
  })
})
