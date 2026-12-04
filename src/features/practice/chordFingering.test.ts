import { describe, expect, test } from 'bun:test'
import { chordMidi, CHORDS, chordSize, ROOTS, type ChordQuality } from '../theory/chords'
import { CHORD_KEYBOARD_FROM, CHORD_KEYBOARD_TO, chordFingering } from './chordFingering'
import { getHandShape, getKeyboardGeometry, type PianoHand } from './handPlacementGeometry'

const HANDS: PianoHand[] = ['left', 'right']
const QUALITIES = Object.keys(CHORDS) as ChordQuality[]

describe('chordFingering', () => {
  test('uses the expected triad fingering in every position for either hand', () => {
    expect([0, 1, 2].map((i) => chordFingering(3, i, 'right'))).toEqual([
      [1, 3, 5],
      [1, 2, 5],
      [1, 3, 5],
    ])
    expect([0, 1, 2].map((i) => chordFingering(3, i, 'left'))).toEqual([
      [5, 3, 1],
      [5, 3, 1],
      [5, 2, 1],
    ])
  })

  test('uses four fingers for all seventh-chord inversions in either hand', () => {
    expect([0, 1, 2, 3].map((i) => chordFingering(4, i, 'right'))).toEqual([
      [1, 2, 3, 5],
      [1, 2, 4, 5],
      [1, 2, 3, 5],
      [1, 2, 3, 4],
    ])
    expect([0, 1, 2, 3].map((i) => chordFingering(4, i, 'left'))).toEqual([
      [5, 3, 2, 1],
      [5, 3, 2, 1],
      [5, 4, 2, 1],
      [5, 4, 2, 1],
    ])
  })

  test('keeps every question note in range and gives it a finger badge', () => {
    const keyboard = getKeyboardGeometry(CHORD_KEYBOARD_FROM, CHORD_KEYBOARD_TO)

    for (const root of ROOTS) {
      for (const quality of QUALITIES) {
        for (let inversion = 0; inversion < chordSize(quality); inversion++) {
          const notes = chordMidi(root, quality, inversion)

          for (const hand of HANDS) {
            const fingers = chordFingering(notes.length as 3 | 4, inversion, hand)
            const placements = notes.map((note, index) => ({
              note,
              finger: fingers[index],
              hand,
            }))
            const shape = getHandShape(hand, placements, keyboard)

            expect(notes.every((note) => keyboard.keys.has(note))).toBe(true)
            expect(shape?.fingertips.map((tip) => tip.note)).toEqual(notes)
            for (const placement of placements) {
              const badge = shape?.fingertips.find((tip) => tip.note === placement.note)
              expect(badge?.finger).toBe(placement.finger)
              expect(badge?.centerX).toBe(keyboard.keys.get(placement.note)?.centerX)
              expect(badge!.centerX - 7.2).toBeGreaterThanOrEqual(0)
              expect(badge!.centerX + 7.2).toBeLessThanOrEqual(keyboard.width)
              expect(badge?.badgeY).toBeGreaterThan(0)
            }
          }
        }
      }
    }
  })

  test('rejects an inversion outside the chord size', () => {
    expect(() => chordFingering(3, 3, 'right')).toThrow(RangeError)
    expect(() => chordFingering(4, 4, 'left')).toThrow(RangeError)
  })
})
