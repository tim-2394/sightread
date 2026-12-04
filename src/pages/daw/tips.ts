export type DawTip = {
  id: string
  title: string
  /** FL Studio (Mac: Ctrl is Cmd, Alt is Option). */
  fl: string
  /** Logic Pro for Mac. */
  logic: string
}

/** Checked against the Image-Line and Apple manuals. Where a key is not confirmed, it is left out. */
export const DAW_TIPS: DawTip[] = [
  {
    id: 'import',
    title: 'Bring a beat from the sequencer into your DAW',
    fl: 'Drag the .mid file onto the Channel rack, or use File > Import > MIDI file. A dialog asks which tracks to load. Hold Shift while dropping to skip the dialog, or Alt to force it. The Playlist does not take MIDI drops, so load the notes into a pattern, then place the pattern in the Playlist.',
    logic:
      'Drag the .mid file from Finder onto the Tracks area, or use File > Import > MIDI File. It lands where you release the mouse (or at the playhead for the menu), rounded to the nearest bar. Tempo from the file comes with it.',
  },
  {
    id: 'gm',
    title: 'Where the drums land',
    fl: 'The notes arrive as General MIDI drum notes (see the table below). Load a drum sampler or plugin that follows that layout, or move the notes in the Piano roll until each hits the right sound.',
    logic:
      "Same notes. Many drum kits, including Logic's own, follow General MIDI. If a sound plays on the wrong key, select the notes in the Piano Roll and transpose them.",
  },
  {
    id: 'windows',
    title: 'Open the main windows',
    fl: 'F5 Playlist, F6 Channel rack (step sequencer), F7 Piano roll, F9 Mixer, F10 MIDI settings.',
    logic:
      'Use the Mixer, Smart Controls and Editors buttons in the toolbar. The Editors area has tabs for Piano Roll and Step Sequencer. Every key command is listed in Logic Pro > Key Commands > Edit (Option-K).',
  },
  {
    id: 'steps',
    title: 'Program drums on a grid',
    fl: "Channel rack: click a channel's step buttons. Right-click for more. Drag samples from the Browser onto the Channel rack to change sounds.",
    logic:
      'Step Sequencer works with a Drum Machine Designer track: each row is a kit piece and each box is a step. Drummer is a quick way to get a starting groove.',
  },
  {
    id: 'swing',
    title: 'Swing',
    fl: 'The Swing knob at the top of the Channel rack is global swing. Each channel also has its own swing in its channel settings, and both must be above 0 for swing to work.',
    logic:
      'Step Sequencer: set the Swing slider, then choose 8th or 16th notes as the swing division. For recorded regions, use Q-Swing in the region inspector (under the Quantize menu). Values between 50 and 75 percent are the useful range.',
  },
  {
    id: 'velocity',
    title: 'Velocity (hit strength)',
    fl: "Piano roll: the lane at the bottom shows each note's velocity. Draw it with the mouse. The graph editor (Ctrl+K) shows velocity per step for Channel rack patterns.",
    logic:
      'Step Sequencer: set the Edit Mode selector to Velocity/Value, then drag up or down on a step. Or select a step and type a value from 1 to 127 in the Step inspector. In the Piano Roll, use the velocity lane.',
  },
  {
    id: 'quantize',
    title: 'Quantize, but not too much',
    fl: 'Quick quantize snaps selected notes (all, if none selected) to the snap grid: Ctrl+Q, which is Cmd+Option+Q on Mac. Alt+Q opens the full Quantizer with more options. Holding Alt while dragging temporarily ignores snap.',
    logic:
      'Region inspector > Quantize menu. Click "More" for Q-Strength: 100 percent is fully on the grid, lower leaves notes closer to where you played them. Q-Range leaves notes that are already close alone.',
  },
  {
    id: 'chords',
    title: 'Chords and scales',
    fl: 'Piano roll scale highlighting shades the notes of a key (look under Helpers, or View in some versions). The Chord Stamp tool places a full chord with one click. It was improved in 26.2 and can also build chords from a selection.',
    logic:
      'The Chord Trigger and Scale Quantizer MIDI plug-ins (MIDI FX slot) turn single notes into chords or keep you in a key.',
  },
  {
    id: 'automation',
    title: 'Automate a knob',
    fl: 'Right-click the knob and choose "Create automation clip". The clip appears in the Playlist. Draw the curve there.',
    logic:
      "Choose Mix > Show Automation, pick the parameter in the track's automation menu, then draw the curve.",
  },
  {
    id: 'sidechain',
    title: 'Sidechain the bass or pads to the kick',
    fl: 'In the Mixer, route the kick\'s track to the track you want to duck, using "Sidechain to this track" in the routing menu. Then use a compressor on that track and pick the sidechain input.',
    logic:
      'Open a compressor on the bass or pad track. Use the Side Chain menu at the top of the plug-in window and choose the kick track.',
  },
  {
    id: 'export',
    title: 'Export your beat',
    fl: 'File > Export > Wave file, or Cmd+R on Mac.',
    logic: 'File > Bounce > Project, or Cmd+B.',
  },
]

export const GM_NOTES: { drum: string; note: number }[] = [
  { drum: 'Kick', note: 36 },
  { drum: 'Rim', note: 37 },
  { drum: 'Snare', note: 38 },
  { drum: 'Clap', note: 39 },
  { drum: 'Closed hat', note: 42 },
  { drum: 'Open hat', note: 46 },
]

export const FL_KEYS: [string, string][] = [
  ['F5', 'Playlist'],
  ['F6', 'Channel rack'],
  ['F7', 'Piano roll'],
  ['F9', 'Mixer'],
  ['Cmd+B', 'Duplicate selection to the right (Playlist, Piano roll)'],
  ['Cmd+L', 'Quick legato in the Piano roll'],
  ['Cmd+Option+Q', 'Quick quantize'],
  ['Option+Q', 'Quantizer options'],
  ['Cmd+R', 'Export audio'],
]

export const LOGIC_KEYS: [string, string][] = [
  ['Option-K', 'Open the Key Commands window (all shortcuts, editable)'],
  ['Cmd-B', 'Bounce project'],
]
