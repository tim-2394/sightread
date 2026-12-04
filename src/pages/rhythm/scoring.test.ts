import { describe, expect, test } from 'bun:test'
import { scoreNotes } from './scoring'

describe('scoreNotes', () => {
  test('matches each onset once and reports duration error', () => {
    expect(
      scoreNotes(
        [
          { onsetMs: 100, durationMs: 400 },
          { onsetMs: 600, durationMs: 200 },
        ],
        [
          { startMs: 120, endMs: 510 },
          { startMs: 580, endMs: 810 },
        ],
        180,
      ),
    ).toEqual([
      { expectedMs: 100, expectedDurationMs: 400, offsetMs: 20, durationErrorMs: -10 },
      { expectedMs: 600, expectedDurationMs: 200, offsetMs: -20, durationErrorMs: 30 },
    ])
  })

  test('marks an onset missed outside the timing window', () => {
    expect(
      scoreNotes([{ onsetMs: 100, durationMs: 200 }], [{ startMs: 400, endMs: 600 }], 180)[0],
    ).toMatchObject({ offsetMs: null, durationErrorMs: null })
  })
})
