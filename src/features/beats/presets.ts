import { emptyRows, pad, Pattern, TrackId } from './pattern'

export type Preset = {
  id: string
  name: string
  genre: 'Rap' | 'House' | 'Ambient' | 'Experimental' | 'Rock'
  pattern: Pattern
}

const F1 = 29

function preset(
  id: string,
  name: string,
  genre: Preset['genre'],
  opts: { bpm: number; swing?: number; steps?: number; bassNote?: number },
  rows: Partial<Record<TrackId, string>>,
): Preset {
  const all = emptyRows()
  for (const [k, v] of Object.entries(rows)) all[k as TrackId] = pad(v)
  return {
    id,
    name,
    genre,
    pattern: {
      bpm: opts.bpm,
      swing: opts.swing ?? 50,
      steps: opts.steps ?? 16,
      bassNote: opts.bassNote ?? F1,
      rows: all,
    },
  }
}

export const PRESETS: Preset[] = [
  preset(
    'basic',
    'Basic: kick and snare',
    'Rap',
    { bpm: 90 },
    {
      hat: 'x.x.x.x.x.x.x.x.',
      snare: '....x.......x...',
      kick: 'x.......x.......',
    },
  ),
  preset(
    'boom-bap',
    'Boom bap',
    'Rap',
    { bpm: 90, swing: 56 },
    {
      hat: 'x.x.x.x.x.x.x.x.',
      snare: '....x.......x...',
      kick: 'x.......x.x.....',
    },
  ),
  preset(
    'boom-bap-loose',
    'Boom bap with ghost notes',
    'Rap',
    { bpm: 88, swing: 60 },
    {
      hat: 'x.o.x.o.x.o.x.ox',
      snare: '....x..o...ox...',
      kick: 'x.......x.o.....',
    },
  ),
  preset(
    'trap',
    'Trap half-time',
    'Rap',
    { bpm: 140 },
    {
      hat: 'x.x.x.x.x.x.xxxx',
      snare: '........x.......',
      clap: '........x.......',
      bass: 'x.....x...x.....',
    },
  ),
  preset(
    'sparse-bounce',
    'Sparse bounce',
    'Rap',
    { bpm: 150, bassNote: 31 },
    {
      hat: 'x...x...x.o.x...',
      clap: '........x.......',
      bass: 'x.....x.....x...',
    },
  ),
  preset(
    'house',
    'Four on the floor',
    'House',
    { bpm: 124 },
    {
      open: '..x...x...x...x.',
      clap: '....x.......x...',
      kick: 'x...x...x...x...',
    },
  ),
  preset(
    'slow-pulse',
    'Slow pulse',
    'Ambient',
    { bpm: 60 },
    {
      rim: '........o.......',
      open: '..............o.',
      kick: 'o...............',
    },
  ),
  preset(
    'drift',
    'Drift',
    'Ambient',
    { bpm: 72, swing: 58 },
    {
      hat: 'o...o.o...o...o.',
      rim: '.....o..........',
      kick: 'x.........o.....',
    },
  ),
  preset(
    'stumble',
    'Stumble: 3+3+4+3+3',
    'Experimental',
    { bpm: 100 },
    {
      hat: 'x.o.x.o.x.o.x.o.',
      snare: '....x.......x...',
      kick: 'x..x..x...x..x..',
    },
  ),
  preset(
    'five',
    'Five steps',
    'Experimental',
    { bpm: 110, steps: 5 },
    {
      hat: 'xxxxx',
      rim: '..x..',
      kick: 'x..x.',
    },
  ),
  preset(
    'seven',
    'Seven steps',
    'Experimental',
    { bpm: 120, steps: 7 },
    {
      hat: 'x.x.x.x',
      snare: '...x...',
      kick: 'x..x...',
    },
  ),
  preset(
    'heavy-rock',
    'Heavy rock',
    'Rock',
    { bpm: 76 },
    {
      hat: 'x.x.x.x.x.x.x.x.',
      snare: '....x.......x...',
      kick: 'x.....x.x.......',
    },
  ),
]

export function getPreset(id: string | null): Preset | undefined {
  return PRESETS.find((p) => p.id === id)
}
