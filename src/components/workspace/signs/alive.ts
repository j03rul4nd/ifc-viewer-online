// When a sign moves (docs/ALIVE.md): on being chosen, on a thing that has just
// arrived, on being pointed at when it has no word, and when its state changes.
// Never by itself, never twice, never with the keyboard or with less motion.

import { moves } from '../kit/hand'
import type { State } from './signs'
import { STATES } from './draw'

type Kit = typeof import('./gestures')
let kit: Kit | null = null, asked = false
/** After the page, when the browser has nothing better to do. Until then a sign changes and does not move. */
export function readSoon(): void {
  if (asked || typeof window === 'undefined') return
  asked = true
  const read = (): void => { void import('./gestures').then((k) => { kit = k }).catch(() => { asked = false }) }
  if (typeof requestIdleCallback === 'function') requestIdleCallback(read, { timeout: 4000 }); else setTimeout(read, 1500)
}

const nameOf = (svg: Element): [string, boolean] | null => {
  const own = svg.getAttribute('data-sign'); if (own) return [own, !svg.classList.contains('lucide')]
  const l = [...svg.classList].find((c) => c.startsWith('lucide-')); return l ? [l.slice(7), false] : null
}
/** Its gesture, once. */
export function play(svg: Element | null | undefined): void {
  if (!kit || !svg || !moves()) return
  const n = nameOf(svg); if (n) kit.gesture(svg, ...n)
}

const TONE: Record<State, string> = { open: 'var(--text-faint)', wait: 'var(--text-faint)', stop: 'var(--text-faint)', doing: 'var(--warn)', review: 'var(--info)', done: 'var(--ok)' }
const STEP: Record<State, number> = { open: 0, stop: 0, wait: 0, doing: 1, review: 2, done: 3 }
/** The sign on the page is already the new one: this is how it came to be. */
export function becomes(svg: Element, from: State, to: State): void {
  if (!kit || from === to || to === 'wait' || !moves()) return
  const what = STEP[to] < STEP[from] ? 'back' : to === 'done' ? 'done' : 'on'
  kit.become(svg, STATES[from], STATES[to], TONE[from], what, svg.closest('button')?.matches(':hover') ? STATES.done : null)
}
// A thing that changes group is drawn again in its new place, and it is the same thing.
const left = new Map<string, State>()
export const leaves = (id: string, s: State): void => { left.set(id, s); queueMicrotask(() => left.delete(id)) }
export const wasOf = (id: string): State | undefined => left.get(id)

const LISTS = 'li, tr, [role="option"], [role="row"], [role="menu"], [role="dialog"]'
/** Goes on the root of the workspace. */
export function watchSigns(box: HTMLElement): () => void {
  readSoon()
  const away = new WeakMap<Element, number>()
  const down = (e: PointerEvent): void => { if (e.button) return; const a = (e.target as Element).closest?.('nav a, [data-alive]'); if (a) play(a.querySelector('svg')) }
  const bare = (e: PointerEvent): Element | null => { const b = e.pointerType === 'mouse' ? (e.target as Element).closest?.('button, a') : null; return b && !b.textContent?.trim() && !b.closest(LISTS) ? b : null }
  const point = (e: PointerEvent): void => { const b = bare(e); if (!b || b.contains(e.relatedTarget as Node | null)) return; const t = away.get(b); if (t === undefined || performance.now() - t > 1000) play(b.querySelector('svg')); away.set(b, Infinity) }
  const leave = (e: PointerEvent): void => { const b = bare(e); if (b && !b.contains(e.relatedTarget as Node | null)) away.set(b, performance.now()) }
  box.addEventListener('pointerdown', down); box.addEventListener('pointerover', point); box.addEventListener('pointerout', leave)
  return () => { box.removeEventListener('pointerdown', down); box.removeEventListener('pointerover', point); box.removeEventListener('pointerout', leave) }
}
