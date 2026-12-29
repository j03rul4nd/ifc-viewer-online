// A card that is carried: it goes with the hand, the others make room for it where
// it would stay, and let go it keeps the speed it had and settles there. All of it is
// outside React, so nothing is drawn again while the hand moves. For a finger and for
// who asked for less motion the dragging of the browser stays as it was.

import { moves } from './hand'
import { settle } from './settle'

export interface Place { col: string; at: number }
/** Before which of the others it would stay, by its upper edge: they are where they would be without it. */
export function fallsAt(top: number, tall: readonly number[]): number { let y = 0; for (let i = 0; i < tall.length; i++) { if (top < y + tall[i] / 2) return i; y += tall[i] } return tall.length }

interface Column { name: string; el: HTMLElement; ul: HTMLElement; cards: HTMLElement[]; tall: number[]; own: number }
interface Options { box: HTMLElement; /** False when it did not go anywhere. */ put: (key: string, to: Place) => boolean; /** The list that puts itself in order, the last one first. */ sorted?: (col: string) => boolean }
export interface Carrying { /** The list was drawn again: with what was put in its place, or with what somebody else did. */ drawn: () => void; stop: () => void }

const SHIFT = 'transform 180ms cubic-bezier(.2,.7,.2,1)', LAND = 0.3, FAR = 5
const scroller = (el: HTMLElement): Element => { for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p; return document.scrollingElement ?? document.documentElement }

/** `[data-col]` with a list of `[data-card]` inside. Returns nothing when the press is not for carrying. */
export function carry(e: PointerEvent, li: HTMLElement, { box, put, sorted }: Options): Carrying | null {
  if (e.button || e.pointerType === 'touch' || e.ctrlKey || e.metaKey || !moves()) return null
  const key = li.dataset.card!, r = li.getBoundingClientRect(), grip = [e.clientX - r.left, e.clientY - r.top], page = scroller(box)
  let x = e.clientX, y = e.clientY, cols: Column[] = [], copy: HTMLElement | null = null, to: Place | null = null, home: Place | null = null, frame = 0, landing = 0, wrote = false, there = false, hidden: Animation | null = null, past: Array<[number, number, number]> = []

  const measure = (): void => {
    cols = [...box.querySelectorAll<HTMLElement>('[data-col]')].map((el) => {
      const ul = el.querySelector('ul')!, all = [...ul.querySelectorAll<HTMLElement>('[data-card]')], own = all.findIndex((c) => c.dataset.card === key), cards = all.filter((_, i) => i !== own)
      return { name: el.dataset.col!, el, ul, cards, tall: cards.map((c) => c.offsetHeight), own }
    })
    const mine = cols.find((c) => c.own >= 0); home = mine ? { col: mine.name, at: mine.own } : null
    hidden?.cancel(); hidden = mine?.ul.querySelector<HTMLElement>(`[data-card="${CSS.escape(key)}"]`)?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' }) ?? null
  }
  const room = (at: Place | null, now = false): void => {
    for (const c of cols) {
      c.el.toggleAttribute('data-over', at?.col === c.name && c.name !== home?.col)
      c.cards.forEach((card, i) => { const by = (at?.col === c.name && i >= at.at ? r.height : 0) - (c.own >= 0 && i >= c.own ? r.height : 0); card.style.transition = now ? 'none' : SHIFT; card.style.transform = by ? `translateY(${by}px)` : '' })
    }
  }
  const clear = (): void => { for (const c of cols) { c.el.removeAttribute('data-over'); for (const card of c.cards) { card.style.transition = 'none'; card.style.transform = '' } } }
  const top = (p: Place): [number, number] => { const c = cols.find((k) => k.name === p.col)!, u = c.ul.getBoundingClientRect(); return [u.left, u.top + c.tall.slice(0, p.at).reduce((a, b) => a + b, 0)] }

  /** As wide as where it would stay: an empty column is narrow. */
  const fit = (): void => { const w = cols.find((k) => k.name === to?.col)?.ul.clientWidth, had = copy?.offsetWidth ?? 0; if (copy && w && Math.abs(w - had) > 8) { grip[0] *= w / had; copy.style.width = `${w}px`; copy.style.transform = `translate(${x - grip[0]}px, ${y - grip[1]}px)` } }

  const step = (): void => {
    if (!copy || landing) return
    const near = (v: number, a: number, b: number): number => (v < a + 48 ? (v - a - 48) / 4 : v > b - 48 ? (v - b + 48) / 4 : 0), b = box.getBoundingClientRect(), slow = (v: number): number => Math.max(-14, Math.min(14, v))
    page.scrollTop += slow(near(y, Math.max(0, page === document.scrollingElement ? 0 : page.getBoundingClientRect().top), innerHeight)); if (box.scrollWidth > box.clientWidth) box.scrollLeft += slow(near(x, b.left, b.right))
    copy.style.transform = `translate(${x - grip[0]}px, ${y - grip[1]}px)`
    const c = cols.find((k) => { const q = k.el.getBoundingClientRect(); return q.width && x >= q.left && x <= q.right }), now = c && sorted?.(c.name) ? (c.own >= 0 ? home : { col: c.name, at: 0 }) : c ? { col: c.name, at: fallsAt(y - grip[1] - c.ul.getBoundingClientRect().top, c.tall) } : home
    if (now && (now.col !== to?.col || now.at !== to.at)) { to = now; room(to); fit() }
    frame = requestAnimationFrame(step)
  }
  const lift = (): void => {
    measure(); copy = li.cloneNode(true) as HTMLElement
    for (const n of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) for (const k of ['id', 'data-card', 'data-row', 'data-glide', 'data-finish', 'data-testid']) n.removeAttribute(k)
    copy.inert = true; copy.setAttribute('aria-hidden', 'true'); copy.dataset.carried = ''
    copy.style.cssText = `position:fixed;left:0;top:0;width:${r.width}px;margin:0;list-style:none;pointer-events:none;z-index:40;will-change:transform;opacity:1`
    box.append(copy); box.dataset.carrying = ''; document.documentElement.style.cursor = 'grabbing'; getSelection()?.removeAllRanges(); step()
  }
  const move = (m: PointerEvent): void => {
    if (m.pointerId !== e.pointerId) return
    if (!m.buttons) { drop(false); return }
    x = m.clientX; y = m.clientY; past = [...past.filter((p) => m.timeStamp - p[2] < 80), [x, y, m.timeStamp]]
    if (!copy && Math.hypot(x - e.clientX, y - e.clientY) > FAR) lift()
  }
  const drop = (keep: boolean, when = 0): void => {
    off(); if (!copy) return
    cancelAnimationFrame(frame); landing = 1; document.documentElement.style.cursor = ''
    // The press that ends here is not a press on what is under it.
    const no = (c: Event): void => { c.stopPropagation(); c.preventDefault() }; addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, true), 0)
    const a = past[0], b = past[past.length - 1], t = a && b ? b[2] - a[2] : 0, still = !b || when - b[2] > 60, v = t > 8 && !still ? [((b[0] - a[0]) / t) * 1000, ((b[1] - a[1]) / t) * 1000] : [0, 0]
    wrote = keep && !!to && !!home && (to.col !== home.col || to.at !== home.at) && put(key, to)
    if (!wrote) { to = home; fit(); room(null); for (const c of cols) for (const [i, k] of c.cards.entries()) if (c.own >= 0 && i >= c.own) k.style.transform = '' }
    if (!to) { end(); return }
    const [tx, ty] = top(to), from = [x - grip[0] - tx, y - grip[1] - ty], frames = Array.from({ length: 19 }, (_, i) => { const s = (i / 18) * LAND; return { transform: `translate(${tx + (i === 18 ? 0 : settle(from[0], v[0], s))}px, ${ty + (i === 18 ? 0 : settle(from[1], v[1], s))}px)` } })
    const f = copy.animate(frames, { duration: LAND * 1000, fill: 'forwards' }), over = (): void => { landing = 2; if (wrote && !there) setTimeout(end, 1200); else end() }
    f.onfinish = over; f.oncancel = over
  }
  const end = (): void => { off(); cancelAnimationFrame(frame); if (!copy) return; clear(); hidden?.cancel(); copy.remove(); copy = null; delete box.dataset.carrying; document.documentElement.style.cursor = '' }
  const up = (u: PointerEvent): void => { if (u.pointerId === e.pointerId) drop(true, u.timeStamp) }, lost = (): void => drop(false)
  const esc = (k: KeyboardEvent): void => { if (k.key === 'Escape' && copy) { k.preventDefault(); k.stopPropagation(); drop(false) } }
  const off = (): void => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', lost); removeEventListener('blur', lost); removeEventListener('keydown', esc, true) }
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', lost); addEventListener('blur', lost); addEventListener('keydown', esc, true)

  return {
    stop: end,
    drawn: () => {
      if (!copy) return
      if (!landing) { clear(); measure(); room(to); return }
      if (!wrote) return
      // The page writes the column first and the order after: what made room for it stays until it is in its place.
      clear(); measure(); there = !!home && home.col === to?.col && home.at === to.at
      if (!there) room(to, true); else if (landing === 2) end()
    },
  }
}
