/** Flat colours, one for each rhythm of a film. Black on any of them is easy to read. */
export const GROUNDS = ['green', 'coral', 'sky', 'ochre', 'lilac', 'pink', 'lime', 'aqua', 'sand', 'mint', 'steel', 'clay'] as const

/** The whole page takes the colour, and on a phone the bar of the browser as well. */
export function setGround(name: (typeof GROUNDS)[number] | 'plain'): void {
  document.documentElement.dataset.ground = name
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim())
}

/** The ink of the page, for what is drawn on a canvas. */
export const ink = (): string => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()
