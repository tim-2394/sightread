import { describe, expect, test } from 'bun:test'
import { chordFingering } from './chordFingering'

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
      [5, 4, 3, 2],
    ])
  })

  test('rejects an inversion outside the chord size', () => {
    expect(() => chordFingering(3, 3, 'right')).toThrow(RangeError)
    expect(() => chordFingering(4, 4, 'left')).toThrow(RangeError)
  })
})
