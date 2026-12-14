const canvasColorCache = new WeakMap<
  HTMLCanvasElement,
  { theme: string; colors: Map<string, string> }
>()

export function getCanvasThemeColor(
  canvas: HTMLCanvasElement,
  variable: string,
  fallback: string,
): string {
  const theme = canvas.ownerDocument.documentElement.dataset.theme ?? 'light'
  let cache = canvasColorCache.get(canvas)
  if (!cache || cache.theme !== theme) {
    cache = { theme, colors: new Map() }
    canvasColorCache.set(canvas, cache)
  }

  const cached = cache.colors.get(variable)
  if (cached) return cached
  const color = getComputedStyle(canvas).getPropertyValue(variable).trim() || fallback
  cache.colors.set(variable, color)
  return color
}
