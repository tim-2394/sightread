import { describe, expect, test } from 'bun:test'
import { isAcceptedPress, isGood, isPass, scoreNotes } from './scoring'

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
    ).toEqual({
      notes: [
        { expectedMs: 100, expectedDurationMs: 400, offsetMs: 20, durationErrorMs: -10 },
        { expectedMs: 600, expectedDurationMs: 200, offsetMs: -20, durationErrorMs: 30 },
      ],
      extras: 0,
    })
  })

  test('marks an onset missed outside the timing window', () => {
    expect(
      scoreNotes([{ onsetMs: 100, durationMs: 200 }], [{ startMs: 400, endMs: 600 }], 180).notes[0],
    ).toMatchObject({ offsetMs: null, durationErrorMs: null })
  })

  test('counts unmatched presses as extras and includes them in pass rate', () => {
    const expected = [{ onsetMs: 100, durationMs: 200 }]
    const played = [
      { startMs: 100, endMs: 300 },
      { startMs: 500, endMs: 700 },
    ]
    const results = scoreNotes(expected, played, 180)

    expect(results.extras).toBe(1)
    expect(isPass(results)).toBe(false)
  })

  test('allows a short early release within the duration tolerance', () => {
    expect(
      isGood({ expectedMs: 0, expectedDurationMs: 800, offsetMs: 0, durationErrorMs: -190 }),
    ).toBe(true)
    expect(
      isGood({ expectedMs: 0, expectedDurationMs: 800, offsetMs: 0, durationErrorMs: -220 }),
    ).toBe(false)
  })

  test('accepts early presses inside the first onset window but ignores earlier count-in taps', () => {
    expect(isAcceptedPress(950, 1000, 180)).toBe(true)
    expect(isAcceptedPress(820, 1000, 180)).toBe(true)
    expect(isAcceptedPress(819, 1000, 180)).toBe(false)
  })
})
