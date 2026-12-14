import { describe, expect, test } from 'bun:test'
import { chordMidi, CHORDS, chordSize, ROOTS, type ChordQuality } from '../theory/chords'
import { chordFingering } from './chordFingering'
import type { FingerTip } from './handPlacementGeometry'
import { fitPose, poseId } from './handPose'

const tip = (note: number, finger: number): FingerTip => ({
  note,
  finger,
  centerX: note * 10,
  tipY: 80,
  badgeY: 100,
})

describe('poseId', () => {
  test('matches the key colour of each pressing finger', () => {
    expect(poseId([tip(66, 1), tip(70, 3), tip(73, 5)])).toBe('tri-1b3b5b')
    expect(poseId([tip(60, 1), tip(64, 3), tip(67, 5)])).toBe('tri-1w3w5w')
  })

  test('uses the five-finger pose for white-key lessons with fewer fingers', () => {
    expect(poseId([tip(60, 1), tip(62, 2), tip(64, 3)])).toBe('five-1w2w3w4w5w')
  })

  test('has a photo for every major, minor, diminished and augmented triad', () => {
    const qualities = ['maj', 'min', 'dim', 'aug'] as ChordQuality[]
    for (const root of ROOTS) {
      for (const quality of qualities) {
        for (let inversion = 0; inversion < chordSize(quality); inversion++) {
          for (const hand of ['left', 'right'] as const) {
            const notes = chordMidi(root, quality, inversion, 4)
            const fingers = chordFingering(3, inversion, hand)
            const tips = notes.map((note, i) => tip(note, fingers[i]))
            expect(poseId(tips)).not.toBeNull()
          }
        }
      }
    }
    expect(Object.keys(CHORDS)).toContain('maj')
  })
})

describe('fitPose', () => {
  test('mirrors the photo for the left hand', () => {
    const tips = [tip(48, 5), tip(52, 3), tip(55, 1)]
    expect(fitPose('left', tips)!.placement).toContain('scale(-')
    expect(fitPose('right', [tip(60, 1), tip(64, 3), tip(67, 5)])!.placement).not.toContain(
      'scale(-',
    )
  })

  test('has a photo for every seventh-chord fingering', () => {
    const qualities = ['maj7', 'min7', 'dom7'] as ChordQuality[]
    for (const root of ROOTS) {
      for (const quality of qualities) {
        for (let inversion = 0; inversion < chordSize(quality); inversion++) {
          for (const hand of ['left', 'right'] as const) {
            const notes = chordMidi(root, quality, inversion, 4)
            const fingers = chordFingering(4, inversion, hand)
            const id = poseId(notes.map((note, i) => tip(note, fingers[i])))
            expect(id).toMatch(/^sev-/)
          }
        }
      }
    }
  })

  test('returns nothing for shapes without a photo', () => {
    expect(
      fitPose('right', [tip(66, 1), tip(67, 2), tip(69, 3), tip(70, 4), tip(72, 5)]),
    ).toBeNull()
  })
})
