import { describe, expect, test } from 'bun:test'
import { PRESETS } from '../../features/beats/presets'
import { LEARN_TABS } from '../../features/practice/tabs'
import { WORKFLOW_STEPS } from './steps'

describe('WORKFLOW_STEPS', () => {
  test('lists the eight steps in order', () => {
    expect(WORKFLOW_STEPS.map((s) => s.title)).toEqual([
      'Reference, tempo and key',
      'Chords',
      'Drums',
      'Bass and 808',
      'Lead melody',
      'Arrangement',
      'Mix',
      'Export',
    ])
  })

  test('gives every step a unique id', () => {
    const ids = WORKFLOW_STEPS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('gives every step a goal, practical tips and a stuck list', () => {
    for (const step of WORKFLOW_STEPS) {
      expect(step.goal.length).toBeGreaterThan(0)
      expect(step.tips.length).toBeGreaterThanOrEqual(3)
      expect(step.stuck.length).toBeGreaterThanOrEqual(3)
    }
  })

  test('only links to pages in the practice tab bar, and to presets that exist', () => {
    const paths = new Set(LEARN_TABS.map((tab) => tab.to))
    const presetIds = new Set(PRESETS.map((p) => p.id))
    for (const step of WORKFLOW_STEPS) {
      for (const link of step.links) {
        const [path, query] = link.to.split('?')
        expect(paths.has(path)).toBe(true)
        if (query) {
          const preset = new URLSearchParams(query).get('preset')
          expect(preset !== null && presetIds.has(preset)).toBe(true)
        }
      }
    }
  })
})
