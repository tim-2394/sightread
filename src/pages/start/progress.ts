import { getPersistedSongSettings, setPersistedSongSettings } from '@/features/persist'
import type { SongConfig } from '@/types'
import type { NavigateFunction } from 'react-router'
import { readProgress } from '../hands/levels'

export type StartStep = {
  id: string
  title: string
  text: string
  to?: string
  song?: string
  action: string
  completionRule: string
}

export const START_STEPS: readonly StartStep[] = [
  {
    id: 'fingers',
    title: 'Hands and fingers',
    text: 'Learn the finger numbers and the five-finger position. Find any key by name.',
    to: '/hands',
    action: 'Open Keys and fingers',
    completionRule: 'Pass the both-hands level and one Find the key level.',
  },
  {
    id: 'rhythm',
    title: 'Keep a steady beat',
    text: 'Tap along with a click so your notes land on time.',
    to: '/rhythm',
    action: 'Open Rhythm',
    completionRule: 'Pass one rhythm pattern.',
  },
  {
    id: 'twinkle',
    title: 'Your first song: Twinkle Twinkle',
    text: 'Note names are shown, and the song waits for you to press the right key. No rush.',
    song: 'twinkle-twinkle-little-star.mid',
    action: 'Play with wait mode',
    completionRule: 'Play the song through to the end.',
  },
  {
    id: 'ode',
    title: 'Second song: Ode to Joy',
    text: 'Same setup: letters on the notes, waits for you. Try the right hand first.',
    song: 'ode-to-joy.mid',
    action: 'Play with wait mode',
    completionRule: 'Play the song through to the end.',
  },
  {
    id: 'read',
    title: 'Learn to read sheet music',
    text: 'Nine short lessons: treble clef, bass clef, accidentals and rhythm.',
    to: '/learn',
    action: 'Open Read music',
    completionRule: 'Complete all reading lessons.',
  },
  {
    id: 'chords',
    title: 'Chords',
    text: 'Three notes together. The start of playing without sheet music.',
    to: '/chords',
    action: 'Open Chords',
    completionRule: 'Play five chord answers correctly.',
  },
  {
    id: 'scales',
    title: 'Scales',
    text: 'Know which notes belong to a key.',
    to: '/scales',
    action: 'Open Scales',
    completionRule: 'Play one scale from start to finish.',
  },
  {
    id: 'jam',
    title: 'Jam with a backing band',
    text: 'Play chords and scale notes over a band in any key.',
    to: '/jam',
    action: 'Open Jam',
    completionRule: 'Play notes with the band for at least 30 seconds.',
  },
  {
    id: 'quiz',
    title: 'Test yourself',
    text: 'Random questions from everything above. Do a round whenever you want to check what stuck.',
    to: '/quiz',
    action: 'Open Quiz',
    completionRule: 'Answer ten quiz questions.',
  },
]

export type QuizProgress = Partial<Record<string, { right: number; total: number }>>

export type StartProgress = {
  handsPassed?: string[]
  handsPassedVersion?: number
  rhythmPassed?: string[]
  songCompletions?: string[]
  learnCompleted?: string[]
  chordsCorrect?: number
  scalesCompleted?: string[]
  jamPracticeSeconds?: number
  quizStats?: QuizProgress
}

export const HANDS_REQUIRED = ['both-help', 'find-help'] as const
export const CHORDS_REQUIRED = 5
export const QUIZ_QUESTIONS_REQUIRED = 10
export const JAM_SECONDS_REQUIRED = 30

export function isStepComplete(id: string, progress: StartProgress, lessonCount: number) {
  switch (id) {
    case 'fingers':
      return HANDS_REQUIRED.every((required) =>
        readProgress(progress.handsPassed, progress.handsPassedVersion).passed.includes(required),
      )
    case 'rhythm':
      return (progress.rhythmPassed?.length ?? 0) > 0
    case 'twinkle':
    case 'ode':
      return progress.songCompletions?.includes(id) ?? false
    case 'read':
      return lessonCount > 0 && (progress.learnCompleted?.length ?? 0) >= lessonCount
    case 'chords':
      return (progress.chordsCorrect ?? 0) >= CHORDS_REQUIRED
    case 'scales':
      return (progress.scalesCompleted?.length ?? 0) > 0
    case 'jam':
      return (progress.jamPracticeSeconds ?? 0) >= JAM_SECONDS_REQUIRED
    case 'quiz':
      return (
        Object.values(progress.quizStats ?? {}).reduce(
          (sum, category) => sum + (category?.total ?? 0),
          0,
        ) >= QUIZ_QUESTIONS_REQUIRED
      )
    default:
      return false
  }
}

export function isStepDone(
  id: string,
  progress: StartProgress,
  lessonCount: number,
  manuallyDone: readonly string[] = [],
  manuallyUndone: readonly string[] = [],
) {
  if (manuallyUndone.includes(id)) return false
  return manuallyDone.includes(id) || isStepComplete(id, progress, lessonCount)
}

export function openStartSong(file: string, navigate: NavigateFunction) {
  const existing = getPersistedSongSettings(file) ?? {}
  setPersistedSongSettings(file, {
    ...existing,
    waiting: true,
    noteLabels: 'alphabetical',
  } as SongConfig)
  navigate({ pathname: '/play', search: `?source=builtin&id=${encodeURIComponent(file)}` })
}
