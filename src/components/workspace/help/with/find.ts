// The element of a step, and where it is. The same mark can be twice (a phone and
// a desktop): the one that is seen.

export const markOf = (at: string): string => `[data-do="${at}"]`
/** `not`: the ones that were there before. */
export function seenAt(at: string, not?: ReadonlySet<Element>): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(markOf(at))) { if (not?.has(el)) continue; const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el }
  return null
}
export interface Spot { left: number; top: number; width: number; height: number }
export const spotOf = (el: HTMLElement | null): Spot | null => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height } }
export const sameSpot = (a: Spot | null, b: Spot | null): boolean => a === b || (!!a && !!b && (['left', 'top', 'width', 'height'] as const).every((k) => Math.abs(a[k] - b[k]) < 0.5))
