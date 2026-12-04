/** One row of a step grid. x = hit, o = soft hit (ghost note), . = empty. */
export type GridRow = { label: string; steps: string }

export type BeatLesson = {
  id: string
  title: string
  body: string[]
  /** Small pattern diagrams. Each is one bar of 16 steps unless noted. */
  grids?: { caption: string; rows: GridRow[] }[]
  /** Presets to open in the sequencer. */
  open?: { preset: string; label: string }[]
  /** Short "try this" tasks. Work in any DAW. */
  tryIt?: string[]
  /** What to look for in the DAW. */
  daw?: { fl: string; logic: string }
  /** Music to listen to with this lesson in mind. */
  listen?: string[]
}

export const BEAT_LESSONS: BeatLesson[] = [
  {
    id: 'grid',
    title: 'The grid and the tempo',
    body: [
      'Almost every beat lives on a grid. One bar has 4 beats. Each beat is split into 4 steps, so one bar is 16 steps. You count it "1 e & a, 2 e & a, 3 e & a, 4 e & a".',
      'Tempo is measured in BPM (beats per minute). Slow, dusty beats sit around 70 to 95 BPM. Trap is usually 130 to 160 BPM, but it feels slow because the snare lands only on beat 3. That is called half-time.',
      'Pick the tempo first. It decides the whole mood. A beat at 85 BPM and the same notes at 140 BPM are two different genres.',
    ],
    grids: [
      {
        caption: 'One bar, 16 steps. The marks show where each beat starts.',
        rows: [
          { label: 'Beat', steps: 'x...x...x...x...' },
          { label: 'Steps', steps: 'xxxxxxxxxxxxxxxx' },
        ],
      },
    ],
    tryIt: [
      'Set your DAW to 90 BPM. Loop one bar. Count 1 2 3 4 out loud along with the metronome.',
      'Change to 140 BPM and count again. Notice how the same 4 beats feel busier.',
    ],
    daw: {
      fl: 'Tempo is the number next to the transport at the top. Snap is the magnet icon in the Piano roll and Playlist. Set it to "Step" or 1/4 beat for 16th-note steps.',
      logic:
        'Tempo is in the LCD display at the top. Snap is the "Snap" menu at the top right of the Tracks area. Set it to "Division" or 1/16 Note.',
    },
  },
  {
    id: 'drums',
    open: [
      { preset: 'basic', label: 'Basic: kick and snare' },
      { preset: 'heavy-rock', label: 'Heavy rock' },
    ],
    title: 'What each drum does',
    body: [
      'A basic beat has three jobs. The kick is the low pulse. It sets where the weight is. The snare or clap is the backbeat. It tells you where to nod your head. The hi-hat is the clock. It fills in the small steps between.',
      'Start with just kick and snare. If those two feel good on their own, the hats will be easy. If they feel stiff, no amount of hats will fix it.',
      'Leave space. A beat with fewer hits that all matter beats a busy beat where nothing stands out.',
    ],
    grids: [
      {
        caption: 'The simplest beat. Kick on 1 and 3, snare on 2 and 4.',
        rows: [
          { label: 'Hat', steps: 'x.x.x.x.x.x.x.x.' },
          { label: 'Snare', steps: '....x.......x...' },
          { label: 'Kick', steps: 'x.......x.......' },
        ],
      },
    ],
    tryIt: [
      'Program only the kick and snare above. Loop it for a minute. Then add the hats.',
      'Remove the hat on one random step. Listen to what changes.',
    ],
    daw: {
      fl: "Use the Channel rack. Click a channel's step buttons to place hits. Drag samples from the browser onto the Channel rack to change the sounds.",
      logic:
        'Open the Step Sequencer on a Drum Machine Designer or Drum Kit Designer track. Each row is a drum, each box is a step. Or use Drummer for a quick starting point.',
    },
    listen: [
      'Led Zeppelin, "When the Levee Breaks". John Bonham\'s huge, roomy drum sound. Hip hop producers have sampled this break for decades.',
    ],
  },
  {
    id: 'rap',
    open: [
      { preset: 'boom-bap', label: 'Boom bap' },
      { preset: 'trap', label: 'Trap half-time' },
    ],
    title: 'Rap beats: boom bap and trap',
    body: [
      'Two patterns cover a lot of rap. Boom bap is the classic: kick and snare with a lazy bounce around 85 to 95 BPM. Trap uses half-time: one snare on beat 3, fast hi-hats, and a long 808 bass that doubles as the kick.',
      'In trap, hats are what make the energy. Mostly steady 8ths, then bursts of 16ths or 32nds (rolls) at the end of a bar. Vary the velocity so they sound played, not copied.',
      'Playboi Carti beats often use this idea but strip it down. A bouncy kick pattern, a distorted 808 and a sparse hat. The space is part of the sound.',
    ],
    grids: [
      {
        caption: 'Boom bap, about 90 BPM.',
        rows: [
          { label: 'Hat', steps: 'x.x.x.x.x.x.x.x.' },
          { label: 'Snare', steps: '....x.......x...' },
          { label: 'Kick', steps: 'x.......x.x.....' },
        ],
      },
      {
        caption: 'Trap half-time, about 140 BPM. The snare only hits on beat 3.',
        rows: [
          { label: 'Hat', steps: 'x.x.x.x.x.x.xxxx' },
          { label: 'Snare', steps: '........x.......' },
          { label: '808', steps: 'x.....x...x.....' },
        ],
      },
    ],
    tryIt: [
      'Build both grids above. Play the boom bap at 90 BPM and the trap at 140 BPM.',
      'In the trap one, move one 808 hit by one step. Hear how the bounce changes.',
      'Turn the hat velocities down and up in a pattern: loud, soft, medium, soft.',
    ],
    daw: {
      fl: 'In the Piano roll, the lane at the bottom shows the velocity of each note. Draw it with the mouse. Quieter hits sound softer and less sharp.',
      logic:
        'In the Step Sequencer, set the Edit Mode selector to Velocity/Value, then drag up or down on a step. In the Piano Roll, use the velocity lane at the bottom.',
    },
    listen: [
      'Playboi Carti. Listen to the drums and 808 only, then to the whole song. What would you remove?',
    ],
  },
  {
    id: 'groove',
    open: [
      { preset: 'boom-bap', label: 'Straight boom bap' },
      { preset: 'boom-bap-loose', label: 'With ghost notes and swing' },
    ],
    title: 'Groove: swing, velocity and loose timing',
    body: [
      'A perfectly even grid sounds robotic. Three tricks make it feel human. Swing delays every second 16th step a little. Velocity makes some hits louder than others. Nudging moves a hit slightly before or after the grid line.',
      'Ghost notes are very quiet extra hits (usually on the snare) that add motion without being noticed. They are a big part of why real drummers sound alive.',
      'Quantizing is a choice, not a rule. Some of the most loved lo-fi and hip hop producers, like Vegyn, leave drums and chords loose and slightly wrong on purpose. It sounds like a person in a room. Learn the grid first, then decide how much to bend it.',
    ],
    grids: [
      {
        caption: 'The same boom bap with ghost snares (o) and a loose feel.',
        rows: [
          { label: 'Hat', steps: 'x.o.x.o.x.o.x.ox' },
          { label: 'Snare', steps: '....x..o...ox...' },
          { label: 'Kick', steps: 'x.......x.o.....' },
        ],
      },
    ],
    tryIt: [
      'Take your boom bap. Set swing to 55 to 60 percent. Compare with 50 percent (no swing).',
      'Lower the velocity on every second hat. Do not quantize the hit you like most.',
      'Record a bar by tapping pads or keys live, without quantizing. Keep the take if it feels good.',
    ],
    daw: {
      fl: 'The Swing knob at the top of the Channel rack is global swing. Each channel also has its own swing in its channel settings, and both must be above 0 for swing to work. Hold Alt while dragging notes to ignore the snap grid.',
      logic:
        'The Step Sequencer has a Swing slider, plus a menu to pick 8th or 16th notes as the swing division. For recorded MIDI, set Quantize and Q-Swing in the region inspector. Click "More" to find Q-Strength: below 100 percent keeps some looseness.',
    },
    listen: [
      'Vegyn. Listen to where the drums sit against the chords. Do they land exactly on the click?',
    ],
  },
  {
    id: 'bass',
    open: [
      { preset: 'trap', label: 'Trap with 808' },
      { preset: 'sparse-bounce', label: 'Sparse bounce' },
    ],
    title: 'Bass and 808s',
    body: [
      'The bass is the other half of the foundation. It must work with the kick. If both hit hard on the same step, they fight for the same low frequencies. Let the kick hit and the bass answer, or shorten one of them.',
      'An 808 is a bass drum with a long tail you can tune to a note. Play it in the same key as the rest of your music, or it will sound off. Slides between notes give it the classic rap feel.',
      'Distortion adds higher harmonics, so the bass is audible on small speakers and phones. A distorted 808 is part of the Carti sound.',
    ],
    grids: [
      {
        caption: 'Kick and bass trade places so they never fight.',
        rows: [
          { label: 'Bass', steps: '..x.....x.x.....' },
          { label: 'Kick', steps: 'x.......x.......' },
        ],
      },
    ],
    tryIt: [
      'Pick a root note, for example F. Put the 808 on F on every hit. Then move one hit to the fifth (C).',
      'Add a light distortion or saturation plugin on the 808 and listen on laptop speakers.',
    ],
    daw: {
      fl: 'Open the 808 channel in the Piano roll and use the slide note option (the "Slide" flag) to glide between notes. The Fruity Waveshaper or Distructor can add grit.',
      logic:
        'Use Quick Sampler with an 808 sample and switch it to Mono. Use the Distortion or Overdrive plug-ins for grit.',
    },
    listen: [
      'Trap and rage rap, for the 808 only. Hum along with its notes. They always follow the chords.',
    ],
  },
  {
    id: 'harmony',
    title: 'Chords and melody',
    body: [
      'You already learned chords and scales in this app. Use them here. Pick a minor scale, play a loop of 2 to 4 chords, and leave it running while you build drums around it.',
      'Minor 7th and major 7th chords sound smooth and dusty. Add the 7th on top of any triad. Keep your notes inside one scale and almost nothing will clash.',
      'Many producers chop samples instead of playing chords. The idea is the same: find a short loop with a feeling, then build around it.',
    ],
    tryIt: [
      'Play a 4-chord loop in A minor: Am, F, C, G. Record it as one bar per chord.',
      'Open the Scales page for A minor and play a short melody on top, using only those notes.',
      'Change the Am chord to Am7. Hear the difference.',
    ],
    daw: {
      fl: 'Scale highlighting shades the Piano roll in your chosen key. Look in the Piano roll menu under Helpers (or View, depending on version). The Chord Stamp tool places a whole chord with one click.',
      logic:
        'Use the Chord Trigger or Scale Quantizer MIDI plug-ins (in the MIDI FX slot) to stay in key.',
    },
  },
  {
    id: 'ambient',
    open: [
      { preset: 'slow-pulse', label: 'Slow pulse' },
      { preset: 'drift', label: 'Drift' },
    ],
    title: 'Ambient and texture',
    body: [
      'Ambient music swaps rhythm for texture. Instead of a grid of drums you build layers: a long pad, a quiet field recording, a slow filter. Nothing needs to hit hard, and drums can be absent or very sparse.',
      'Long notes, a lot of reverb, and slow movement are the basics. Automate one thing slowly (a filter cutoff, a reverb send) over 16 or 32 bars, so the sound changes without anything new being added.',
      'Space matters here too. A single soft hit every few bars can be more powerful than a steady pattern.',
    ],
    grids: [
      {
        caption: 'A very sparse bar. Soft kick on 1, a rim on beat 3.',
        rows: [
          { label: 'Rim', steps: '........o.......' },
          { label: 'Kick', steps: 'o...............' },
        ],
      },
    ],
    tryIt: [
      'Hold one chord for 8 bars with a soft pad. Add one automation: slowly open a low-pass filter.',
      'Record or find one real-world sound (rain, a room, a train). Put it quietly under the pad.',
      'Add a single sparse drum pattern like the one above, and leave the rest empty.',
    ],
    daw: {
      fl: 'Right-click any knob and choose "Create automation clip". It appears in the Playlist. Draw a long, slow curve.',
      logic:
        "Press A to show Automation in the Tracks area. Pick a parameter, such as a plugin's filter cutoff, and draw a long curve.",
    },
  },
  {
    id: 'experimental',
    open: [
      { preset: 'stumble', label: '3+3+4+3+3' },
      { preset: 'five', label: 'Five steps' },
      { preset: 'seven', label: 'Seven steps' },
    ],
    title: 'Experimental: bend the rules',
    body: [
      'Once the normal grid feels easy, you can break it on purpose. Common tools: odd loop lengths (5 or 7 steps in a bar of 16), polyrhythms (3 against 4), distortion and noise, resampling your own sounds, and silence.',
      'A polyrhythm layers two patterns of different lengths. The diagram shows 3 against 4 over the same time. They line up only at the start of the bar, which creates a rolling, uneven feeling.',
      'Resampling means recording your own track into a new audio clip, then chopping, pitching or reversing it. It is the fastest way to get sounds nobody else has.',
      'One rule to keep: have one anchor. When everything is unusual, the listener cannot hold on. A steady kick or a simple chord loop can anchor the weirdness above it.',
    ],
    grids: [
      {
        caption: '3 against 4 over 12 steps.',
        rows: [
          { label: 'Four', steps: 'x..x..x..x..' },
          { label: 'Three', steps: 'x...x...x...' },
        ],
      },
    ],
    tryIt: [
      'Make a loop that is 5 steps long. Put it over a normal 16-step loop. Listen to how they drift apart.',
      'Bounce your beat to audio. Reverse a hit. Pitch it down 12 semitones. Use it as a new sound.',
      'Add noise, such as vinyl crackle or tape hiss, as a constant layer.',
    ],
    daw: {
      fl: "Make a separate pattern with a different length and place it in the Playlist over your main pattern. Or drag a pattern's audio into the Playlist after rendering it.",
      logic:
        'Use the "Loop" setting on a region to set its own length. For bounce, use Bounce in Place (Control+B). Then use Flex Pitch or Alchemy to pitch the result.',
    },
    listen: [
      'Pick any record you love that sounds strange. Count its beats. Where does it break the 4-bar loop, and does something steady keep it together?',
    ],
  },
  {
    id: 'arrangement',
    title: 'Arrangement: from loop to song',
    body: [
      'A loop is not a song. Make the loop first, 4 or 8 bars, until it feels good. Then change it over time to keep the listener interested.',
      'The simplest tool is adding and removing layers. Start with only chords. Bring in drums on bar 5. Take the kick out for a bar before the main part comes back. Every change is a story point.',
      'Make sections: intro, verse, hook, outro. 8 or 16 bars each works. Try to change something every 4 bars, even if it is small.',
    ],
    grids: [
      {
        caption: 'A simple 32-bar plan. Each block is 4 bars.',
        rows: [
          { label: 'Chords', steps: 'xxxxxxxx' },
          { label: 'Drums', steps: '..xxxxxx' },
          { label: 'Bass', steps: '....xxxx' },
          { label: 'Lead', steps: '......xx' },
        ],
      },
    ],
    tryIt: [
      'Take your best loop. Copy it 8 times. Remove something from bars 1 to 4 and bars 29 to 32.',
      'Pick one bar where everything but one element stops for a second. Listen to how the return feels.',
    ],
    daw: {
      fl: 'Switch to the Playlist. Drag your patterns in as clips. Use the Pattern selector to make different versions (verse, hook) and place them in time.',
      logic:
        'Use arrangement markers (Global Tracks) to name sections. Copy regions by dragging with Option held, or use the Loop Browser.',
    },
  },
  {
    id: 'mixing',
    title: 'Mixing basics',
    body: [
      'Mixing means making all the sounds fit together. Start with levels only. Turn everything down, then bring in the kick and bass first, then drums, then the rest. Leave headroom: your master should peak well under 0 dB, around -6 dB, before mastering.',
      'EQ: cut before you boost. If something sounds muddy, remove low mids (200 to 400 Hz) from the sounds that do not need them. High-pass anything that is not bass or kick.',
      'Compression evens out loudness. A little on drums adds punch. A lot squashes them. Use sidechain compression to duck the bass or pads every time the kick hits.',
      'Reverb places a sound in a space. Use one or two reverbs on sends, not one per sound. Short for drums, long for pads. Saturation and distortion add grit and make things feel closer.',
      'Compare to a record you love, at the same volume. This one habit teaches more than any plugin.',
    ],
    tryIt: [
      'Put a high-pass filter at 150 Hz on everything except kick and bass. Hear the low end clear up.',
      'Sidechain the pad to the kick. Make it subtle: a small dip, quick release.',
      'Load a reference track on its own channel. Switch between it and your beat.',
    ],
    daw: {
      fl: 'Route channels to Mixer tracks (F9). Use Fruity Parametric EQ 2, Fruity Limiter (as a compressor) and Fruity Reverb 2. For sidechain, use the "Sidechain to this track" option on the mixer track.',
      logic:
        'Use Channel EQ, Compressor and ChromaVerb. For sidechain, use the "Side Chain" menu at the top of the plugin window and select the kick track.',
    },
  },
  {
    id: 'workflow',
    title: 'Habits that make you better',
    body: [
      'Finish things. A finished mediocre beat teaches more than ten perfect loops. Set a timer for 20 minutes, make one loop, and save it. Move on.',
      'Use constraints. "Only three sounds", "no hi-hats", "only one chord", "only sounds I recorded today". Limits push you into new ideas.',
      'Copy to learn. Pick a beat you love and rebuild its drum pattern by ear. Do not worry about sound, just the rhythm and the tempo. Then change one thing to make it yours.',
      'Save everything. Keep a folder of loops, sounds and half-finished ideas. A lot of music starts as an old idea you pick up months later.',
    ],
    tryIt: [
      'Pick a track you listen to. Find its tempo (tap it in the Quiz page). Build the drum loop in your DAW.',
      '20 minute challenge: 90 BPM, three sounds only, 8-bar loop. Export it.',
    ],
  },
]
