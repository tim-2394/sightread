// jsdom ships without type declarations here, so describe the one constructor used.
type JSDOMInstance = { window: Window & typeof globalThis & Record<string, unknown> }
const { JSDOM } = require('jsdom') as {
  JSDOM: new (html: string, options: { url: string }) => JSDOMInstance
}

/**
 * Minimal DOM for React Aria and React. Import this before any component under test.
 *
 * Installed once per test run, because a module is evaluated once. React Aria attaches its global
 * focus and pointer listeners to the first document it sees, so a second install would split
 * events and documents between test files. Do not close this window; other files still use it.
 */
export const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
})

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
// Radix sliders measure their thumb with ResizeObserver, which jsdom lacks.
if (!globals.ResizeObserver) {
  globals.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}
