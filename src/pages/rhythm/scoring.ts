export type TimedNote = { onsetMs: number; durationMs: number }
export type PlayedNote = { startMs: number; endMs: number }
export type NoteResult = {
  expectedMs: number
  expectedDurationMs: number
  offsetMs: number | null
  durationErrorMs: number | null
}

export function scoreNotes(
  expected: TimedNote[],
  played: PlayedNote[],
  windowMs: number,
): NoteResult[] {
  const used = new Set<number>()
  return expected.map((note) => {
    let best = -1
    let bestDiff = Infinity
    played.forEach((hit, index) => {
      if (used.has(index)) return
      const diff = hit.startMs - note.onsetMs
      if (Math.abs(diff) < Math.abs(bestDiff)) {
        bestDiff = diff
        best = index
      }
    })
    if (best < 0 || Math.abs(bestDiff) > windowMs) {
      return {
        expectedMs: note.onsetMs,
        expectedDurationMs: note.durationMs,
        offsetMs: null,
        durationErrorMs: null,
      }
    }
    used.add(best)
    return {
      expectedMs: note.onsetMs,
      expectedDurationMs: note.durationMs,
      offsetMs: bestDiff,
      durationErrorMs: played[best].endMs - played[best].startMs - note.durationMs,
    }
  })
}
