// Installs the shared DOM first, so React and React Aria see a window when they load.
import { ThemeProvider } from '@/features/theme'
import { dom } from '@/test-utils/jsdom'
import { afterEach, beforeAll, describe, expect, it } from 'bun:test'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'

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
  localStorage.removeItem('sightread-theme')
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-theme-preference')
  document.documentElement.style.colorScheme = ''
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
      <ThemeProvider>
        <MemoryRouter initialEntries={[path]}>
          {ui}
          <PathProbe />
        </MemoryRouter>
      </ThemeProvider>,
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

  it('applies and remembers a desktop theme selection', () => {
    render('/about', <AppBar />)
    const select = container.querySelector<HTMLSelectElement>('select[aria-label="Theme"]')!
    select.value = 'dark'
    act(() => select.dispatchEvent(new dom.window.Event('change', { bubbles: true })))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('sightread-theme')).toBe('dark')
  })

  it('offers and applies a theme selection inside the small-screen menu', () => {
    render('/about', <AppBar />)
    act(() => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Open menu"]')!
        .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    })

    const mobileSelect = Array.from(
      document.querySelectorAll<HTMLSelectElement>('select[aria-label="Theme"]'),
    ).find((select) => !container.contains(select))!
    mobileSelect.value = 'light'
    act(() => mobileSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true })))

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('sightread-theme')).toBe('light')
  })
})
