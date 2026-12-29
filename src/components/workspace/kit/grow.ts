// From the picture of a thing to the thing, and back (docs/ALIVE.md): the one
// that is pressed goes to where the same one is in the next page. The page opens
// as if this did not exist, under it and already alive; when the same picture is
// not there in a moment, or a finger does anything else, there is nothing to see.
// Not with a view transition: that one holds a picture of the whole page, and
// what is pressed while it lasts is lost.

import { moves } from './hand'

const MS = 280, EASE = 'cubic-bezier(.22, 1, .36, 1)', WAIT = 300, NAME = 'data-grows'
/** Goes on the place of a picture, in both pages. */
export const grows = (key: string | undefined | false): Record<string, string> => (key ? { [NAME]: key } : {})

interface From { key: string; el: Element; at: DOMRect; whole: { x: number; y: number; w: number; h: number }; picture: HTMLCanvasElement; /** The arrow that goes back, and where it was. */ back?: { path: string; over: Element | null } }
const inSight = (r: DOMRect): boolean => r.width > 20 && r.height > 20 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth
/** Its middle can be seen: not under a bar, nor further down than the screen. There, a picture that travels would only cross the page. */
const canSee = (el: Element, r: DOMRect): boolean => { const x = r.left + r.width / 2, y = r.top + r.height / 2, hit = x > 0 && y > 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null; return !!hit && (hit.contains(el) || el.contains(hit)) }
const all = (box: HTMLElement): Element[] => [...box.querySelectorAll(`[${NAME}]`)].filter((x) => inSight(x.getBoundingClientRect()))
const area = (r: DOMRect): number => r.width * r.height
const drawnIn = (el: Element): HTMLImageElement | HTMLCanvasElement | null => (el.matches('img, canvas') ? el as HTMLImageElement : el.querySelector<HTMLImageElement | HTMLCanvasElement>('img, canvas'))
const sizeOf = (x: HTMLImageElement | HTMLCanvasElement): [number, number] => (x instanceof HTMLImageElement ? [x.naturalWidth, x.naturalHeight] : [x.width, x.height])

/** As it is on the screen, and whole: its file may be gone with its page. */
function pictureOf(el: Element, at: DOMRect): HTMLCanvasElement | null {
  const src = drawnIn(el); if (!src || (src instanceof HTMLImageElement && !src.complete)) return null
  const [w, h] = sizeOf(src); if (!w || !h) return null
  const c = document.createElement('canvas'), k = Math.min(1, (Math.max(at.width, at.height) * 1.3 * Math.min(2, devicePixelRatio || 1)) / Math.min(w, h))
  c.width = Math.round(w * k); c.height = Math.round(h * k)
  try { c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height) } catch { return null }
  return c
}
/** Where the whole picture is, when only a part of it is seen in that place. */
function wholeAt(el: Element, at: DOMRect, wide: number): { x: number; y: number; w: number; h: number } {
  const src = drawnIn(el), how = src && getComputedStyle(src), k = how?.objectFit === 'contain' ? Math.min(at.width, at.height * wide) : Math.max(at.width, at.height * wide), h = k / wide
  return { x: at.left + (at.width - k) / 2, y: how?.objectPosition.endsWith(' 0%') ? at.top : at.top + (at.height - h) / 2, w: k, h }
}

/** Its picture is on the screen. */
const seen = (el: Element): boolean => { const i = drawnIn(el); return !!i && (!(i instanceof HTMLImageElement) || (i.complete && i.naturalWidth > 0)) }

let stop: (() => void) | null = null
function fly(from: From, to: Element, box: HTMLElement): void {
  const p = from.picture, wide = p.width / p.height, a = from.at, b = to.getBoundingClientRect(), A = from.whole, B = wholeAt(to, b, wide), k = A.w / B.w, f = document.createElement('div'), r = parseFloat(getComputedStyle(to).borderTopLeftRadius) || 0
  const cut = (o: DOMRect, w: typeof A, s: number, round: number): string => `inset(${[o.top - w.y, w.x + w.w - o.right, w.y + w.h - o.bottom, o.left - w.x].map((v) => `${Math.max(0, v) / s}px`).join(' ')} round ${round}px)`
  f.setAttribute('aria-hidden', 'true'); f.dataset.flying = ''
  f.style.cssText = `position:fixed;z-index:58;pointer-events:none;left:${B.x}px;top:${B.y}px;width:${B.w}px;height:${B.h}px;transform-origin:0 0`
  p.style.cssText = 'display:block;width:100%;height:100%'; f.append(p); box.append(f)
  const go = [f.animate([{ transform: `translate(${A.x - B.x}px, ${A.y - B.y}px) scale(${k})`, clipPath: cut(a, A, k, r / k) }, { transform: 'none', clipPath: cut(b, B, 1, r) }], { duration: MS, easing: EASE, fill: 'both' }),
    // The one of the page is under it, and comes when it is there.
    to.animate([{ opacity: 0 }, { opacity: 0 }], { duration: MS - 60 })]
  let over = false
  const end = (): void => { if (over) return; over = true; if (stop === end) stop = null; removeEventListener('wheel', end, true); removeEventListener('touchmove', end, true); removeEventListener('resize', end); for (const g of go) g.cancel(); f.remove() }
  stop = end; addEventListener('wheel', end, true); addEventListener('touchmove', end, true); addEventListener('resize', end)
  // Its place may still be moving: a list that is put in order when all of it has been read.
  let moved = [0, 0]
  const follow = (): void => {
    if (over) return
    const n = to.getBoundingClientRect(), d = [n.left - b.left, n.top - b.top]
    if (!to.isConnected || Math.abs(n.width - b.width) > 2 || !canSee(to, n)) { end(); return }
    if (Math.abs(d[0] - moved[0]) > 1 || Math.abs(d[1] - moved[1]) > 1) { const now = getComputedStyle(f).translate; go.push(f.animate([{ translate: now === 'none' ? '0px 0px' : now }, { translate: `${d[0]}px ${d[1]}px` }], { duration: 200, easing: EASE, fill: 'forwards' })); moved = d; late = Math.max(late, performance.now() + 220); until = performance.now() + 200 }
    requestAnimationFrame(follow)
  }
  let late = performance.now() + MS + 500, until = 0
  requestAnimationFrame(follow)
  // There, it goes as the picture of the page is seen, that may be sharper.
  const there = (): void => { if (over) return; if ((!seen(to) && performance.now() < late) || performance.now() < until) { requestAnimationFrame(there); return } const l = f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: 'forwards' }); go.push(l); l.onfinish = end }
  go[0].onfinish = there; setTimeout(end, MS + 1100)
}

const deep = (path: string): number => path.split('/').filter(Boolean).length
/** Goes on the root of the workspace. */
export function watchGrowing(box: HTMLElement): () => void {
  let turn = 0, was = location.pathname
  const look = (from: From): void => {
    const mine = ++turn, since = performance.now()
    const step = (): void => {
      if (mine !== turn) return
      const same = all(box).filter((x) => x !== from.el && x.getAttribute(NAME) === from.key).map((x) => [x, x.getBoundingClientRect()] as const).sort((x, y) => area(y[1]) - area(x[1]))[0]
      // Not while the pressed one is still there: it is not another page yet. And back is back: to the next photo nothing travels.
      const gone = !from.el.isConnected || !inSight(from.el.getBoundingClientRect()), over = same?.[0].closest('[role="dialog"]')
      const open = !!same && (from.back ? gone && (from.back.over ? !from.back.over.isConnected : deep(location.pathname) < deep(from.back.path) || !big()) : gone || (!!over && !over.contains(from.el)))
      if (same && open) { if (canSee(same[0], same[1]) && (Math.abs(same[1].width - from.at.width) > 8 || Math.abs(same[1].top - from.at.top) > 8)) fly(from, same[0], box); return }
      if (performance.now() - since < WAIT) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  const leave = (from: Element | null | undefined, back = false): void => {
    // Closing may be two things, a press and the arrow of the browser: the second one finds nothing, and takes nothing away.
    if (!from || !moves()) return
    stop?.(); turn++
    const at = from.getBoundingClientRect(), picture = pictureOf(from, at)
    if (picture) look({ key: from.getAttribute(NAME)!, el: from, at, picture, whole: wholeAt(from, at, picture.width / picture.height), ...(back ? { back: { path: was, over: from.closest('[role="dialog"]') } } : {}) })
  }
  /** The big one of the page, when there is only one. */
  const big = (): Element | null => { const l = all(box).filter((x) => { const r = x.getBoundingClientRect(); return r.width >= 260 || r.height >= 260 }), over = l.filter((x) => x.closest('[role="dialog"]')), of = over.length ? over : l; return of.length === 1 ? of[0] : null }
  const click = (e: MouseEvent): void => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return
    const on = (e.target as Element).closest?.('a, button'); if (!on) return
    const inside = on.matches(`[${NAME}]`) ? on : on.querySelector(`[${NAME}]`); was = location.pathname; if (inside) leave(inside); else leave(big(), true)
  }
  // The arrow of the browser. When it is heard as `popstate` the page may already be the other one: before that, only `navigation` says it.
  const nav = (window as { navigation?: EventTarget }).navigation, back = (e: Event): void => { if ((e as Event & { navigationType?: string }).navigationType === 'traverse') { was = location.pathname; leave(big(), true) } }
  box.addEventListener('click', click, true); nav?.addEventListener('navigate', back)
  return () => { box.removeEventListener('click', click, true); nav?.removeEventListener('navigate', back); stop?.() }
}
