import midiState from '@/features/midi'
import { getSynthStub } from '@/features/synth'
import { useLazyStableRef } from '@/hooks'
import { MidiStateEvent } from '@/types'
import { useEffect, useRef, useState } from 'react'

/** Subscribe to note events from MIDI keyboards, the computer keyboard and the on-screen keys. */
export function useNoteEvents(handler: (e: MidiStateEvent) => void) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const listener = (e: MidiStateEvent) => ref.current(e)
    midiState.subscribe(listener)
    return () => midiState.unsubscribe(listener)
  }, [])
}

/** The set of notes currently held down (re-renders on change). */
export function usePressedNotes(): ReadonlySet<number> {
  const [, force] = useState(0)
  useNoteEvents(() => force((n) => n + 1))
  return new Set(midiState.getPressedNotes().keys())
}

/** Make whatever the player presses make piano sound. */
export function usePianoSound() {
  const synth = useLazyStableRef(() => getSynthStub('acoustic_grand_piano'))
  useNoteEvents((e) => {
    if (e.type === 'down') {
      synth.playNote(e.note, e.velocity ?? 80)
    } else {
      synth.stopNote(e.note)
    }
  })
  return synth
}

/** Release anything the user is still holding, e.g. when navigating away. */
export function useReleaseOnUnmount() {
  useEffect(
    () => () => {
      for (const note of [...midiState.getPressedNotes().keys()]) midiState.release(note)
    },
    [],
  )
}
