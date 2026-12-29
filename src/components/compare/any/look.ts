// Small things that the question and the result share.

import { useEffect, useState } from 'react'

export const dayOf = (at: string | undefined, lang: string): string => { const d = at ? new Date(at) : null; return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' }).format(d) : '' }

/** The workspace has a theme of its own, on its frame and not on the page: what goes over it takes the same one. */
export function themeOf(): { cls: string; data?: string } {
  const e = document.querySelector<HTMLElement>('.lp-light, .lp-dark')
  return e ? { cls: e.classList.contains('lp-dark') ? 'lp-dark' : 'lp-light', ...(e.dataset.theme ? { data: e.dataset.theme } : {}) } : { cls: '' }
}

/** Names of one chain begin the same, and cut short they would all look the same: only what is different in each. */
export function shortNames(names: readonly string[]): string[] {
  if (names.length < 2) return [...names]
  let n = 0
  while (names.every((x) => n < x.length && x[n] === names[0][n])) n++
  const at = Math.max(...['-', '_', ' ', '.'].map((c) => names[0].lastIndexOf(c, n - 1))) + 1
  return at > 3 && names.every((x) => x.length > at) ? names.map((x) => x.slice(at)) : [...names]
}

/** The list beside the 3D: wide, or low and not narrow (200 % of size, a phone on its side), where one over the other leaves no room for either. */
const BESIDE = '(min-width: 1024px), (min-width: 640px) and (max-height: 560px)'
export function useBeside(): boolean {
  const [on, setOn] = useState(() => typeof matchMedia !== 'function' || matchMedia(BESIDE).matches)
  useEffect(() => { if (typeof matchMedia !== 'function') return; const q = matchMedia(BESIDE), f = (): void => setOn(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [])
  return on
}
