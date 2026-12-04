/** A link to another part of the app. `to` may include a query string, e.g. /sequencer?preset=trap. */
export type WorkflowLink = { to: string; label: string }

export type WorkflowStep = {
  /** Stored in `beatWorkflowStep`. Never change an id, or saved progress is lost. */
  id: string
  title: string
  /** One sentence: what this step is for. */
  goal: string
  /** Practical things to do in this step. */
  tips: string[]
  /** Concrete things to try when stuck on this step. */
  stuck: string[]
  links: WorkflowLink[]
}

/** The order of a beat-making session. Steps are done in order, but users may jump around. */
export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: 'reference',
    title: 'Reference, tempo and key',
    goal: 'Pick the sound you are aiming at, then set the tempo and key before writing any notes.',
    tips: [
      'Choose one reference track in the style you want. Keep it open next to your session so you can switch between the two later.',
      'Tempo sets the mood. Boom bap and lo-fi usually sit around 70 to 95 BPM. Trap is often 130 to 160 BPM with the snare on beat 3 (half-time). The Sequencer tempo goes from 50 to 200 BPM.',
      'Major keys sound brighter and minor keys darker. Pick a key, then stay in its notes.',
      'Write the BPM and key down. Changing the tempo later is easy in a DAW. Changing the key means transposing, so pick one you can live with.',
    ],
    stuck: [
      'Loop 8 bars of the reference and tap your foot. If the beat feels twice as fast or half as fast, double or halve the tempo and listen again.',
      'Load a Sequencer preset such as Boom bap or Trap half-time and change its tempo. Listen to how much the BPM changes the feel.',
      'Pick C major or A minor. Both use only white keys on the piano, so no note can clash with the others.',
      'Describe the track in one word, like dark, dreamy or bouncy. Minor leans dark, major leans bright.',
    ],
    links: [
      { to: '/sequencer', label: 'Sequencer: tempo' },
      { to: '/scales', label: 'Scales: notes in a key' },
      { to: '/daw', label: 'DAW tips' },
    ],
  },
  {
    id: 'chords',
    title: 'Chords',
    goal: 'Write a short chord loop of 2 to 4 chords. It sets the mood, and everything else follows it.',
    tips: [
      'Use 2 or 4 chords and loop them over 4 or 8 bars. Change chords on a bar line, not in the middle of a bar.',
      'Common loops to start from: I, V, vi, IV (pop); ii, V, I (jazz); i, VI, III, VII (minor); and the 12-bar blues. The Jam page plays these with a backing band.',
      'A major chord is a root, a major third and a fifth. A minor chord lowers the third. The Chords page quizzes you on these by ear.',
      "Keep every chord in one key, using notes from that key's scale. Chords that fit the key sound settled together.",
      'Move each chord as little as possible when it changes. Inversions, where a different note sits at the bottom, make that easier.',
    ],
    stuck: [
      'Open a Jam progression and play only the root of each chord as it changes. Hear how the chords move, then add the other notes.',
      'Swap one chord for another from the same key. In a pop loop, try ii in place of IV.',
      'Play only the root and fifth of each chord. Two notes sound clean and leave room for the rest of the beat.',
      'Start the loop on the home chord, I or i. If it feels unfinished, check that the last chord leads back to the first.',
      'Add a seventh to one chord. The Chords page has a seventh chord set so you can hear what it does.',
    ],
    links: [
      { to: '/chords', label: 'Chords: ear training' },
      { to: '/jam', label: 'Jam: play over progressions' },
      { to: '/scales', label: 'Scales: which notes fit' },
    ],
  },
  {
    id: 'drums',
    title: 'Drums',
    goal: 'Lock a groove. Get the kick and snare right first, then add hats and percussion.',
    tips: [
      'Start with a kick and a snare or clap. If they feel good alone, the hats will be easy. If they feel stiff, more hats will not fix it.',
      'In a standard 4/4 beat the snare or clap lands on beats 2 and 4. In half-time (trap) it lands on beat 3 of the bar.',
      'Hi-hats keep the time. Use steady 8ths or 16ths, and make some hits softer than others. In the Sequencer, a soft hit is one click past a full hit.',
      'Leave space. A few hits that all matter beat a busy grid where nothing stands out.',
      'Use the Sequencer presets as a starting point: Basic: kick and snare, Boom bap, and Four on the floor for house.',
    ],
    stuck: [
      'Load Basic: kick and snare. Change one hit at a time and listen after each change.',
      'Remove the hats on a few random steps. Notice which hits the groove depends on, and keep those.',
      'Move the snare one step earlier or later. A small shift can change the whole feel.',
      'Record the drums live: press Record pads in the Sequencer with MIDI pads, and tap along with the loop. Then delete the hits you do not like.',
      'Mute the hats and listen to the kick and snare alone. If the groove falls apart, the problem is in those two.',
    ],
    links: [
      { to: '/sequencer?preset=basic', label: 'Basic: kick and snare' },
      { to: '/sequencer?preset=boom-bap', label: 'Boom bap preset' },
      { to: '/sequencer?preset=house', label: 'Four on the floor preset' },
    ],
  },
  {
    id: 'bass',
    title: 'Bass and 808',
    goal: 'Make the low end follow the chords, and sit with the kick instead of fighting it.',
    tips: [
      'The 808 usually plays the root of the current chord. In the Sequencer, the 808 plays one note for the whole loop, set by the 808 note selector. For a bass line that moves between chords, use your DAW or the keyboard.',
      'Kick and 808 should not both hit at full strength on the same step. Let one answer the other, or shorten one of them.',
      'Keep the 808 in the key of the chords. A bass note outside the key sounds wrong, even when the drums are right.',
      'In trap the 808 often doubles as the kick. Its long, tuned tail carries the low end.',
      'Distortion adds harmonics, so the bass can be heard on laptop and phone speakers, which cannot reproduce the deepest notes. The Sequencer has a Distort the 808 option.',
    ],
    stuck: [
      'Put the 808 on the root of each chord. Then move one hit to the fifth of the chord.',
      'Turn on Distort the 808 in the Sequencer. Listen on laptop speakers or earbuds.',
      'Mute the 808 and play the chords alone. Does the bass line follow them? If not, check the root of each chord.',
      'Remove the kick on the steps where the 808 hits. If the low end gets clearer, the two were competing for the same space.',
      'Load Trap half-time or Sparse bounce and change one 808 hit at a time.',
    ],
    links: [
      { to: '/sequencer?preset=trap', label: 'Trap half-time preset' },
      { to: '/sequencer?preset=sparse-bounce', label: 'Sparse bounce preset' },
      { to: '/sequencer', label: 'Sequencer: 808 note' },
    ],
  },
  {
    id: 'lead',
    title: 'Lead melody',
    goal: 'Add one melodic line on top of the chords. Keep it short, singable and in key.',
    tips: [
      'Pick notes from the scale of your key. Minor pentatonic and blues suit minor and bluesy loops. Major pentatonic suits major ones.',
      'Pentatonic scales have no half-step clashes between their notes, which makes them easy to improvise with.',
      'Land on chord tones (the root, third or fifth) on strong beats such as beat 1. Use the other scale notes in between.',
      'Build on a short motif of 2 to 4 notes. Repeat it with a new rhythm instead of writing new notes.',
      'Leave gaps. Rests make the melody easier to hear and make each note count.',
    ],
    stuck: [
      'Hum over the loop, then play back what you hummed.',
      'Use only chord tones for one bar. Then add passing notes from the scale.',
      'Repeat a 2-note idea with a new rhythm.',
      'Answer a phrase with a second phrase that ends on a different note. Call and response is an easy shape to follow.',
      'Mute other elements to make room. A lead is hard to hear over a full mix.',
    ],
    links: [
      { to: '/scales', label: 'Scales: notes in a key' },
      { to: '/jam', label: 'Jam: improvise over chords' },
      { to: '/chords', label: 'Chords: chord tones' },
    ],
  },
  {
    id: 'arrangement',
    title: 'Arrangement',
    goal: 'Turn one loop into a track with a clear start, changes and an end.',
    tips: [
      'Build in blocks of 8 or 16 bars. Most arrangements are made of these blocks.',
      'Change something every 8 bars: add or remove an element, change the drum pattern, or filter the sound.',
      'Before a big moment, take elements out for a bar or two, then bring them back on the beat.',
      'Give the track a start and an end. An intro of 4 to 8 bars and an outro of 4 to 8 bars is a common shape.',
      'The Sequencer loops one bar at most (16 steps). Build the full arrangement in your DAW and use the exported MIDI as the loop.',
    ],
    stuck: [
      'Mute one element for 4 bars and listen. If the section still works, that element was not needed there.',
      'Copy the loop twice, and remove one element each time you repeat it.',
      'Add a short fill, a few drum hits, at the end of each 8 bars to mark the change.',
      'Check that the second section sounds different from the first. If it does not, change the energy with the drums or a filter first.',
      'If you cannot say where the track starts or ends, add a 4-bar intro and a 4-bar outro.',
    ],
    links: [
      { to: '/daw', label: 'DAW tips: automation' },
      { to: '/sequencer', label: 'Sequencer: one loop' },
    ],
  },
  {
    id: 'mix',
    title: 'Mix',
    goal: 'Balance the levels so every part can be heard and nothing clips.',
    tips: [
      'Set the kick and 808 levels first. They carry the most energy, so everything else sits under them.',
      'Use a high-pass filter to cut the low rumble from hats, pads and leads. Leave the kick and 808 alone.',
      'Keep the master from clipping. Leave about 6 dB of headroom, so peaks sit around -6 dBFS before any mastering.',
      'Keep the kick, 808, snare and lead near the centre. Pan hats, percussion and pads a little.',
      'Compare with your reference at the same loudness. A louder track sounds better, so match the levels before you judge.',
      'Streaming services turn loud tracks down, so you do not need to push the master to the maximum.',
    ],
    stuck: [
      'Mute everything, then add one part at a time. The part that hides the others is too loud.',
      'Solo the kick and 808 together. If they fight, sidechain the 808 to the kick. The DAW tips page shows how.',
      'Solo one part at a time and cut its lowest frequencies with a high-pass filter. Stop when it starts to sound thin.',
      'Listen on your phone or earbuds. If the bass disappears, add some grit with the 808 distortion in the Sequencer.',
      'Step away for 10 minutes, then listen again. Ears get tired and start to accept a bad balance.',
    ],
    links: [
      { to: '/daw', label: 'DAW tips: sidechain' },
      { to: '/sequencer', label: 'Sequencer: distortion' },
    ],
  },
  {
    id: 'export',
    title: 'Export',
    goal: 'Get a file you can play anywhere, and keep the notes so you can change them later.',
    tips: [
      'Export the full track as a WAV for your master copy. Make an MP3 from that WAV when you want to share it.',
      'Use Download MIDI in the Sequencer to keep the drum and 808 notes. Drums are on MIDI channel 10 and the 808 is on channel 1.',
      'Name the file with the tempo and key, for example night-drive-92bpm-Am.wav.',
      'Listen to the exported file in a different app or on another device before you share it.',
      'Keep the project file as well as the export. A small fix later is much easier than starting again.',
    ],
    stuck: [
      'Export just the one loop first and check that the sounds are the ones you heard.',
      'If the export is quiet or distorted, check the master level. See the Mix step.',
      'If the export is silent or cut short, check that the export range covers the whole track and any loop markers.',
      'Import the Sequencer MIDI file into your DAW and render it from there. The DAW tips page explains how to import.',
      'Send the export to one listener. If they find a problem, fix it and export again.',
    ],
    links: [
      { to: '/sequencer', label: 'Sequencer: Download MIDI' },
      { to: '/daw', label: 'DAW tips: export your beat' },
    ],
  },
]
