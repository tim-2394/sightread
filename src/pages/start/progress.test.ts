import { describe, expect, it } from 'bun:test'
import { isStepComplete, isStepDone } from './progress'

describe('Start here completion rules', () => {
  it('requires practiced hand and rhythm levels', () => {
    expect(isStepComplete('fingers', { handsPassed: ['both-help'] }, 9)).toBe(false)
    expect(isStepComplete('fingers', { handsPassed: ['both-help', 'find-help'] }, 9)).toBe(true)
    expect(isStepComplete('rhythm', { rhythmPassed: [] }, 9)).toBe(false)
    expect(isStepComplete('rhythm', { rhythmPassed: ['quarters'] }, 9)).toBe(true)
    expect(
      isStepComplete('fingers', { handsPassed: ['right-help', 'left-help', 'find-help'] }, 9),
    ).toBe(true)
  })

  it('requires finishing the specific song and all reading lessons', () => {
    expect(isStepComplete('twinkle', { songCompletions: ['ode'] }, 9)).toBe(false)
    expect(isStepComplete('ode', { songCompletions: ['ode'] }, 9)).toBe(true)
    expect(isStepComplete('read', { learnCompleted: ['lesson-1'] }, 9)).toBe(false)
    expect(isStepComplete('read', { learnCompleted: Array(9).fill('lesson') }, 9)).toBe(true)
  })

  it('requires practiced chord, scale, jam, and quiz progress', () => {
    expect(isStepComplete('chords', { chordsCorrect: 4 }, 9)).toBe(false)
    expect(isStepComplete('chords', { chordsCorrect: 5 }, 9)).toBe(true)
    expect(isStepComplete('scales', { scalesCompleted: ['0:major:up'] }, 9)).toBe(true)
    expect(isStepComplete('jam', { jamPracticeSeconds: 29 }, 9)).toBe(false)
    expect(isStepComplete('jam', { jamPracticeSeconds: 30 }, 9)).toBe(true)
    expect(isStepComplete('quiz', { quizStats: { notes: { right: 5, total: 9 } } }, 9)).toBe(false)
    expect(isStepComplete('quiz', { quizStats: { notes: { right: 5, total: 10 } } }, 9)).toBe(true)
  })

  it('lets manual completion and opt-out override automatic progress', () => {
    const progress = { scalesCompleted: ['0:major:up'] }
    expect(isStepDone('scales', progress, 9, [], [])).toBe(true)
    expect(isStepDone('scales', progress, 9, [], ['scales'])).toBe(false)
    expect(isStepDone('jam', {}, 9, ['jam'], [])).toBe(true)
  })
})
