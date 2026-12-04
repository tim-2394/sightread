import type { PianoHand } from './handPlacementGeometry'

export type ChordFingerCount = 3 | 4

export const CHORD_KEYBOARD_FROM = 48 // C3
export const CHORD_KEYBOARD_TO = 96 // C7, with room beyond the highest chord note for its badge

const TRIAD_FINGERINGS: Record<PianoHand, readonly (readonly number[])[]> = {
  right: [
    [1, 3, 5],
    [1, 2, 5],
    [1, 3, 5],
  ],
  left: [
    [5, 3, 1],
    [5, 3, 1],
    [5, 2, 1],
  ],
}

// Closed-position seventh chords: common note-order fingerings for each inversion.
const SEVENTH_FINGERINGS: Record<PianoHand, readonly (readonly number[])[]> = {
  right: [
    [1, 2, 3, 5],
    [1, 2, 4, 5],
    [1, 2, 3, 5],
    [1, 2, 3, 4],
  ],
  left: [
    [5, 3, 2, 1],
    [5, 3, 2, 1],
    [5, 4, 2, 1],
    [5, 4, 2, 1],
  ],
}

/** Finger numbers for ascending chord notes in a closed-position inversion. */
export function chordFingering(
  fingerCount: ChordFingerCount,
  inversion: number,
  hand: PianoHand,
): readonly number[] {
  const chart = fingerCount === 3 ? TRIAD_FINGERINGS : SEVENTH_FINGERINGS
  const pattern = chart[hand][inversion]
  if (!pattern)
    throw new RangeError(`No ${fingerCount}-note chord fingering for inversion ${inversion}`)
  return pattern
}
