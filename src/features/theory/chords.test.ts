import {
  chordMidi,
  chordSymbol,
  chordTones,
  notesInRange,
  progressionInKey,
  PROGRESSIONS,
  ROOTS,
  scaleMidi,
  scaleTones,
} from './chords'

const root = (name: string) => ROOTS.find((r) => r.name === name)!
const names = (notes: { name: string }[]) => notes.map((n) => n.name).join(' ')

describe('chords', () => {
  it('spells triads', () => {
    expect(names(chordTones(root('C'), 'maj'))).toBe('C E G')
    expect(names(chordTones(root('C'), 'min'))).toBe('C E♭ G')
    expect(names(chordTones(root('F♯'), 'maj'))).toBe('F♯ A♯ C♯')
    expect(names(chordTones(root('B♭'), 'min'))).toBe('B♭ D♭ F')
    expect(names(chordTones(root('B'), 'dim'))).toBe('B D F')
  })
  it('spells seventh chords', () => {
    expect(names(chordTones(root('G'), 'dom7'))).toBe('G B D F')
    expect(names(chordTones(root('C'), 'maj7'))).toBe('C E G B')
    expect(names(chordTones(root('D'), 'min7'))).toBe('D F A C')
  })
  it('builds inversions as ascending midi', () => {
    expect(chordMidi(root('C'), 'maj')).toEqual([60, 64, 67])
    expect(chordMidi(root('C'), 'maj', 1)).toEqual([64, 67, 72])
    expect(chordMidi(root('C'), 'maj', 2)).toEqual([67, 72, 76])
  })
  it('writes chord symbols', () => {
    expect(chordSymbol(root('A'), 'min7')).toBe('Am7')
    expect(chordSymbol(root('E♭'), 'maj')).toBe('E♭')
  })
})

describe('scales', () => {
  it('spells scales', () => {
    expect(names(scaleTones(root('C'), 'major'))).toBe('C D E F G A B')
    expect(names(scaleTones(root('F'), 'major'))).toBe('F G A B♭ C D E')
    expect(names(scaleTones(root('A'), 'naturalMinor'))).toBe('A B C D E F G')
    expect(names(scaleTones(root('C'), 'blues'))).toBe('C E♭ F F♯ G B♭')
    expect(names(scaleTones(root('G'), 'majorPent'))).toBe('G A B D E')
  })
  it('builds one octave of midi ending on the upper root', () => {
    expect(scaleMidi(root('C'), 'major')).toEqual([60, 62, 64, 65, 67, 69, 71, 72])
  })
  it('finds notes in range by pitch class', () => {
    expect(notesInRange([0, 4, 7], 60, 72)).toEqual([60, 64, 67, 72])
  })
})

describe('progressions', () => {
  it('resolves the pop progression in G', () => {
    const chords = progressionInKey(PROGRESSIONS.find((p) => p.id === 'pop')!, root('G'))
    expect(chords.map((c) => chordSymbol(c.root, c.quality))).toEqual(['G', 'D', 'Em', 'C'])
  })
  it('resolves the blues in E', () => {
    const chords = progressionInKey(PROGRESSIONS.find((p) => p.id === 'blues')!, root('E'))
    expect(chords.map((c) => chordSymbol(c.root, c.quality))).toEqual([
      'E7',
      'A7',
      'E7',
      'B7',
      'A7',
      'E7',
    ])
    expect(chords.reduce((s, c) => s + c.bars, 0)).toBe(12)
  })
})
