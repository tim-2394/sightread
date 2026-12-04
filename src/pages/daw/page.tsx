import { usePersistedState } from '@/features/persist'
import { Panel, PracticeShell } from '@/features/practice/ui'
import clsx from 'clsx'
import { Link } from 'react-router'
import { DAW_TIPS, FL_KEYS, GM_NOTES, LOGIC_KEYS } from './tips'

type View = 'both' | 'fl' | 'logic'
const VIEWS: { id: View; label: string }[] = [
  { id: 'both', label: 'Both' },
  { id: 'fl', label: 'FL Studio' },
  { id: 'logic', label: 'Logic Pro' },
]

export default function DawPage() {
  const [view, setView] = usePersistedState<View>('dawView', 'both')
  const showFl = view !== 'logic'
  const showLogic = view !== 'fl'

  return (
    <PracticeShell>
      <Panel title="DAW cheat sheet">
        <p className="max-w-prose text-gray-700">
          How to do the things from the beat making lessons in FL Studio and Logic Pro. Shortcuts
          are for Mac. They are checked against the official manuals. If a key does not match your
          version, look it up in the app: Logic Pro &gt; Key Commands (Option-K), or FL Studio's
          Help menu.
        </p>
        <div className="mt-4 inline-flex rounded-lg border border-gray-300 bg-white p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              onClick={() => setView(v.id)}
              className={clsx(
                'rounded-md px-4 py-1.5 text-sm font-medium transition',
                view === v.id ? 'bg-violet-600 text-white' : 'text-gray-700 hover:bg-violet-50',
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
      </Panel>

      {DAW_TIPS.map((tip) => (
        <Panel key={tip.id} title={tip.title}>
          <div className={clsx('grid gap-4', showFl && showLogic && 'md:grid-cols-2')}>
            {showFl && (
              <div>
                <h3 className="mb-1 text-sm font-semibold text-gray-900">FL Studio</h3>
                <p className="text-gray-700">{tip.fl}</p>
              </div>
            )}
            {showLogic && (
              <div>
                <h3 className="mb-1 text-sm font-semibold text-gray-900">Logic Pro</h3>
                <p className="text-gray-700">{tip.logic}</p>
              </div>
            )}
          </div>
        </Panel>
      ))}

      <Panel title="Your Launchkey 49 MK3">
        <div className="flex max-w-prose flex-col gap-3 text-gray-700">
          <p>
            In Drum mode the 16 pads send the notes C1 to D#2 (note numbers 36 to 51) on MIDI
            channel 10. Note names differ between apps, so go by the numbers. That is the General
            MIDI drum layout, the same one the sequencer exports. So a beat you record on the pads
            in FL Studio or Logic plays the right sounds on any GM-style kit.
          </p>
          <p>
            In this app: the pads play drums in the <Link to="/sequencer">Sequencer</Link> and can
            record into the grid. The keys play the 808. Any key or pad also works as a tap in{' '}
            <Link to="/rhythm">Rhythm</Link> and the quiz.
          </p>
          <p className="text-sm text-gray-600">
            Source: Novation's Launchkey user guide. Press the Drum button on the Launchkey if the
            pads send other notes.
          </p>
        </div>
      </Panel>

      <Panel title="Drum notes (General MIDI)">
        <p className="mb-3 max-w-prose text-sm text-gray-600">
          The sequencer's MIDI file uses these notes on channel 10. The 808 is on channel 1 with its
          own note.
        </p>
        <div className="flex flex-wrap gap-2">
          {GM_NOTES.map((g) => (
            <span key={g.note} className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm">
              {g.drum} <b>{g.note}</b>
            </span>
          ))}
        </div>
      </Panel>

      <div className={clsx('grid gap-6', showFl && showLogic && 'md:grid-cols-2')}>
        {showFl && <Keys title="FL Studio shortcuts" keys={FL_KEYS} />}
        {showLogic && <Keys title="Logic Pro shortcuts" keys={LOGIC_KEYS} />}
      </div>
    </PracticeShell>
  )
}

function Keys({ title, keys }: { title: string; keys: [string, string][] }) {
  return (
    <Panel title={title}>
      <dl className="flex flex-col gap-2 text-sm">
        {keys.map(([k, d]) => (
          <div key={k} className="flex gap-3">
            <dt className="w-32 shrink-0 font-mono font-semibold text-violet-800">{k}</dt>
            <dd className="text-gray-700">{d}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
