export type TimedNote = { onsetMs: number; durationMs: number }
export type PlayedNote = { startMs: number; endMs: number }
export type NoteResult = {
  expectedMs: number
  expectedDurationMs: number
  offsetMs: number | null
  durationErrorMs: number | null
}
export type ScoredNotes = { notes: NoteResult[]; extras: number }

export function isAcceptedPress(timeMs: number, firstOnsetMs: number, windowMs = 180): boolean {
  return timeMs >= firstOnsetMs - windowMs
}

export function isGood(note: NoteResult, windowMs = 180): boolean {
  const durationWindow = Math.max(windowMs, note.expectedDurationMs * 0.25)
  return (
    note.offsetMs !== null &&
    note.durationErrorMs !== null &&
    Math.abs(note.offsetMs) <= windowMs &&
    Math.abs(note.durationErrorMs) <= durationWindow
  )
}

export function isPass(results: ScoredNotes, passRate = 0.8): boolean {
  return (
    results.notes.length > 0 &&
    results.notes.filter((note) => isGood(note)).length / (results.notes.length + results.extras) >=
      passRate
  )
}

export function scoreNotes(
  expected: TimedNote[],
  played: PlayedNote[],
  windowMs: number,
): ScoredNotes {
  const used = new Set<number>()
  const notes = expected.map((note) => {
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
  return { notes, extras: played.length - used.size }
}
