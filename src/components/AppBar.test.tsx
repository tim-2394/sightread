import { afterAll, afterEach, beforeAll, describe, expect, it } from 'bun:test'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'

// jsdom ships without type declarations here, so describe the one constructor used.
type JSDOMInstance = { window: Window & typeof globalThis & Record<string, unknown> }
const { JSDOM } = require('jsdom') as {
  JSDOM: new (html: string, options: { url: string }) => JSDOMInstance
}

// Minimal DOM for React Aria. Installed once, before the components are imported.
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
const globals = globalThis as unknown as Record<string, unknown>
for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (!(key in globalThis)) globals[key] = (dom.window as unknown as Record<string, unknown>)[key]
}
globals.window = dom.window
globals.document = dom.window.document
globals.IS_REACT_ACT_ENVIRONMENT = true
globals.requestAnimationFrame = (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0)
globals.cancelAnimationFrame = (id: number) => clearTimeout(id)
// Imported modules open IndexedDB at load time. The tests never use it, so a request that never settles is enough.
globals.indexedDB = { open: () => ({}) }
globals.CSS = { supports: () => false, escape: (v: string) => v }

type Components = typeof import('./AppBar')
type PracticeUi = typeof import('@/features/practice/ui')
let AppBar: Components['default']
let PracticeShell: PracticeUi['PracticeShell']

beforeAll(async () => {
  AppBar = (await import('./AppBar')).default
  PracticeShell = (await import('@/features/practice/ui')).PracticeShell
})

afterEach(() => {
  unmount()
})

afterAll(() => {
  dom.window.close()
})

let container: HTMLDivElement
let root: Root

function PathProbe() {
  return <div data-testid="path">{useLocation().pathname}</div>
}

function render(path: string, ui: ReactElement) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        {ui}
        <PathProbe />
      </MemoryRouter>,
    )
  })
}

function unmount() {
  if (!root) return
  act(() => root.unmount())
  container.remove()
  // Portals (the small-screen menu) render into body and must not leak into the next test.
  document.body.innerHTML = ''
}

/** Anchors in the desktop nav, looked up by their visible label. */
function desktopNavLink(label: string) {
  return Array.from(container.querySelectorAll('a')).find(
    (a) => a.textContent === label && a.closest('.md\\:flex'),
  ) as HTMLAnchorElement | undefined
}

function currentPage(el: Element | undefined) {
  return el?.getAttribute('aria-current') ?? null
}

function pressKey(target: Element, key: string) {
  act(() => {
    target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true }))
  })
}

describe('AppBar current section', () => {
  it.each([
    ['/start', 'Learn'],
    ['/hands', 'Learn'],
    ['/quiz', 'Learn'],
    ['/songs', 'Learn a song'],
    ['/play', 'Learn a song'],
    ['/freeplay', 'Free play'],
    ['/about', 'About'],
  ])('marks %s as %s in the desktop nav', (path, label) => {
    render(path, <AppBar />)
    for (const item of ['Learn', 'Learn a song', 'Free play', 'About']) {
      expect(currentPage(desktopNavLink(item))).toBe(item === label ? 'page' : null)
    }
    unmount()
  })

  it('marks the active Learn tab with aria-current', () => {
    render('/chords', <PracticeShell>{null}</PracticeShell>)
    const tabs = Array.from(container.querySelectorAll('a')).filter((a) =>
      a.closest('.overflow-x-auto'),
    )
    const chords = tabs.find((a) => a.textContent === 'Chords')
    const quiz = tabs.find((a) => a.textContent === 'Quiz')
    expect(currentPage(chords)).toBe('page')
    expect(currentPage(quiz)).toBeNull()
    unmount()
  })

  it('sets aria-current in the small-screen menu and moves it on navigation', () => {
    render('/quiz', <AppBar />)
    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="Open menu"]')
    expect(trigger).not.toBeNull()
    act(() => {
      trigger!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    })

    const items = () => Array.from(document.querySelectorAll('[role="menuitem"]'))
    const menuItem = (label: string) => items().find((el) => el.textContent === label)
    expect(items().length).toBeGreaterThan(0)
    expect(currentPage(menuItem('Learn'))).toBe('page')
    expect(currentPage(menuItem('Learn a song'))).toBeNull()
    expect(currentPage(menuItem('About'))).toBeNull()

    // Keyboard: arrows move focus through the items, Enter selects the focused one.
    const focused = () => document.activeElement as HTMLElement
    act(() => (menuItem('Learn') as HTMLElement).focus())
    expect(focused().textContent).toBe('Learn')
    pressKey(focused(), 'ArrowDown')
    expect(focused().textContent).toBe('Learn a song')
    pressKey(focused(), 'ArrowUp')
    expect(focused().textContent).toBe('Learn')
    pressKey(focused(), 'Enter')
    expect(container.querySelector('[data-testid="path"]')?.textContent).toBe('/start')
    unmount()
  })

  it('keeps aria-current on Learn a song after moving into the menu on /play', () => {
    render('/play', <AppBar />)
    act(() => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Open menu"]')!
        .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    })
    const item = (label: string) =>
      Array.from(document.querySelectorAll('[role="menuitem"]')).find(
        (el) => el.textContent === label,
      )
    expect(currentPage(item('Learn a song'))).toBe('page')
    expect(currentPage(item('Learn'))).toBeNull()
    unmount()
  })
})
