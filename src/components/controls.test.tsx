// Installs the shared DOM first, so React and React Aria see a window when they load.
import { dom } from '@/test-utils/jsdom'
import { afterEach, beforeAll, describe, expect, it } from 'bun:test'
import { act, useState, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

type Components = typeof import('./Slider')
type HelpTipModule = typeof import('./HelpTip')
type PracticeUi = typeof import('@/features/practice/ui')
let Slider: Components['Slider']
let HelpTip: HelpTipModule['HelpTip']
let Control: PracticeUi['Control']

beforeAll(async () => {
  Slider = (await import('./Slider')).Slider
  HelpTip = (await import('./HelpTip')).HelpTip
  Control = (await import('@/features/practice/ui')).Control
})

afterEach(() => {
  unmount()
})

const win = () => dom.window
const doc = () => dom.window.document

let container: HTMLDivElement | null = null
let root: Root | null = null

function render(ui: ReactElement) {
  container = doc().createElement('div')
  doc().body.appendChild(container)
  root = createRoot(container)
  act(() => root!.render(ui))
}

function unmount() {
  if (!root) return
  act(() => root!.unmount())
  container?.remove()
  root = null
  container = null
  // Tooltips render into body through a portal and must not leak into the next test.
  doc().body.innerHTML = ''
}

function pressKey(target: Element, key: string) {
  act(() => {
    target.dispatchEvent(new (win().KeyboardEvent)('keydown', { key, bubbles: true }))
  })
}

/** Focus the way a keyboard user does: a key press first, so focus-visible applies. */
function keyboardFocus(el: HTMLElement) {
  pressKey(doc().body, 'Tab')
  act(() => el.focus())
}

function touchTap(el: Element) {
  const PointerEvent = win().PointerEvent
  // A real finger has a contact area. Zero width and height would look like a screen reader press.
  const init = {
    bubbles: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    width: 20,
    height: 20,
    pressure: 0.5,
  }
  act(() => {
    el.dispatchEvent(new PointerEvent('pointerdown', init))
  })
  act(() => {
    el.dispatchEvent(new PointerEvent('pointerup', init))
  })
  // Browsers follow pointer-up with a click. React Aria fires onPress from that click.
  act(() => {
    el.dispatchEvent(new (win().MouseEvent)('click', { bubbles: true, detail: 1, button: 0 }))
  })
}

const tooltipText = () => doc().querySelector('[role="tooltip"]')?.textContent ?? null
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe('Slider', () => {
  function TempoSlider({
    onChange,
    disabled,
  }: {
    onChange: (v: number) => void
    disabled?: boolean
  }) {
    const [bpm, setBpm] = useState(120)
    return (
      <Slider
        thumbLabel="Tempo"
        valueText={`${bpm} BPM`}
        min={50}
        max={200}
        disabled={disabled}
        value={[bpm]}
        onValueChange={([next]) => {
          setBpm(next)
          onChange(next)
        }}
      />
    )
  }

  const thumb = () => container!.querySelector<HTMLElement>('[role="slider"]')!

  it('puts the accessible name and spoken value on the thumb in the DOM', () => {
    render(<TempoSlider onChange={() => {}} />)
    const el = thumb()
    expect(el).not.toBeNull()
    expect(el.getAttribute('aria-label')).toBe('Tempo')
    expect(el.getAttribute('aria-valuetext')).toBe('120 BPM')
    expect(el.getAttribute('aria-valuenow')).toBe('120')
    expect(el.getAttribute('aria-valuemin')).toBe('50')
    expect(el.getAttribute('aria-valuemax')).toBe('200')
    expect(el.getAttribute('tabindex')).toBe('0')
  })

  it('moves with the keyboard using the default step and the Page, Home and End keys', () => {
    const calls: number[] = []
    render(<TempoSlider onChange={(v) => calls.push(v)} />)
    pressKey(thumb(), 'ArrowRight')
    pressKey(thumb(), 'ArrowLeft')
    pressKey(thumb(), 'PageUp')
    pressKey(thumb(), 'End')
    pressKey(thumb(), 'Home')
    expect(calls).toEqual([121, 120, 130, 200, 50])
    expect(thumb().getAttribute('aria-valuenow')).toBe('50')
  })

  it('is horizontal when no orientation is given, with horizontal track classes', () => {
    render(<Slider min={0} max={100} value={[40]} onValueChange={() => {}} />)
    expect(container!.querySelector('[role="slider"]')!.getAttribute('aria-orientation')).toBe(
      'horizontal',
    )
    // The track is the Root's child span. Horizontal means a short, full-width bar. The vertical
    // classes would give an 8px-wide column.
    const trackEl = container!.querySelector<HTMLElement>('[data-orientation] > span')!
    expect(trackEl.className).toContain('h-2')
    expect(trackEl.className).toContain('w-full')
    expect(trackEl.className).not.toContain('flex-col')
  })

  it('keeps the vertical track when orientation is vertical', () => {
    render(<Slider orientation="vertical" min={0} max={1} value={[0.5]} onValueChange={() => {}} />)
    const trackEl = container!.querySelector<HTMLElement>('[data-orientation="vertical"] > span')!
    expect(trackEl.className).toContain('w-2')
    expect(trackEl.className).toContain('h-full')
    expect(trackEl.className).toContain('flex-col')
  })

  it('has a visible keyboard focus ring', () => {
    render(<TempoSlider onChange={() => {}} />)
    expect(thumb().className).toContain('focus-visible:ring-2')
  })

  it('is disabled: not focusable, marked, and ignores keys', () => {
    const calls: number[] = []
    render(<TempoSlider disabled onChange={(v) => calls.push(v)} />)
    expect(thumb().hasAttribute('data-disabled')).toBe(true)
    expect(thumb().hasAttribute('tabindex')).toBe(false)
    pressKey(thumb(), 'ArrowRight')
    expect(calls).toEqual([])
  })
})

describe('HelpTip', () => {
  const button = () => container!.querySelector<HTMLButtonElement>('button')!

  it('is named by its term and sits outside any label', () => {
    render(<HelpTip term="Swing">Pushes every second sixteenth note later.</HelpTip>)
    expect(button().getAttribute('aria-label')).toBe('What is Swing?')
    expect(button().closest('label')).toBeNull()
  })

  it('opens on keyboard focus and describes the trigger with the tip', () => {
    render(<HelpTip term="Swing">Pushes every second sixteenth note later.</HelpTip>)
    keyboardFocus(button())
    expect(tooltipText()).toBe('Pushes every second sixteenth note later.')
    const tipId = doc().querySelector('[role="tooltip"]')!.id
    expect(button().getAttribute('aria-describedby')).toBe(tipId)
  })

  it('opens on hover after a short delay', async () => {
    render(<HelpTip term="Swing">Pushes every second sixteenth note later.</HelpTip>)
    const PointerEvent = win().PointerEvent
    await act(async () => {
      // A mouse move sets the input modality to pointer, which React Aria needs before hover counts.
      const mouse = { bubbles: true, pointerType: 'mouse', pointerId: 2 }
      button().dispatchEvent(new PointerEvent('pointermove', mouse))
      button().dispatchEvent(new PointerEvent('pointerover', mouse))
      await sleep(450)
    })
    expect(tooltipText()).toBe('Pushes every second sixteenth note later.')
  })

  it('toggles on a tap, which touch devices need because hover never happens', () => {
    render(<HelpTip term="Swing">Pushes every second sixteenth note later.</HelpTip>)
    touchTap(button())
    expect(tooltipText()).toBe('Pushes every second sixteenth note later.')
    touchTap(button())
    expect(tooltipText()).toBeNull()
  })

  it('closes when the user taps somewhere else', () => {
    render(
      <>
        <HelpTip term="Swing">Pushes every second sixteenth note later.</HelpTip>
        <p>elsewhere</p>
      </>,
    )
    touchTap(button())
    expect(tooltipText()).not.toBeNull()
    touchTap(container!.querySelector('p')!)
    expect(tooltipText()).toBeNull()
  })

  it('leaves a select named by its own label, not by the tip', () => {
    render(
      <Control
        label="Steps"
        htmlFor="steps-test"
        tip={<HelpTip term="steps">How many steps play before the loop restarts.</HelpTip>}
      >
        <select id="steps-test">
          <option>16</option>
        </select>
      </Control>,
    )
    const select = container!.querySelector('select')!
    expect(select.labels?.length).toBe(1)
    expect(select.labels![0].textContent).toBe('Steps')
    expect(button().closest('label')).toBeNull()
  })
})
