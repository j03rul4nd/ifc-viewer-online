/**
 * SPA scroll handling. Routes render inside `[data-route-scroller]`
 * containers (not the window), so the browser's own scroll restoration never
 * applies and a new page kept the previous page's offset. This module:
 *  - on a pushState that changes the pathname, saves the outgoing offset in
 *    the outgoing history entry and lands the new page at the top (a `#hash`
 *    target is left to the page itself);
 *  - on Back/Forward, restores the offset saved in that entry.
 */
const KEY = '__scrollTop'
const SELECTOR = '[data-route-scroller]'

export function routeScrollers(doc: Document = document): HTMLElement[] {
  return Array.from(doc.querySelectorAll<HTMLElement>(SELECTOR))
}

export function currentScrollTop(doc: Document = document): number {
  const top = routeScrollers(doc).reduce((m, el) => Math.max(m, el.scrollTop), 0)
  return Math.max(top, doc.defaultView?.scrollY ?? 0)
}

export function scrollAllTo(top: number, doc: Document = document): void {
  for (const el of routeScrollers(doc)) el.scrollTop = top
  doc.defaultView?.scrollTo?.(0, top)
}

/** Top of the page: window and every route container. */
export function scrollPageTop(doc: Document = document): void { scrollAllTo(0, doc) }

let uninstall: (() => void) | null = null

export function installScrollOnNavigate(win: Window = window): () => void {
  if (uninstall) return uninstall
  const { history, document: doc } = win
  try { history.scrollRestoration = 'manual' } catch { /* unsupported */ }
  const origPush = history.pushState
  const timers: number[] = []
  let gen = 0
  const clearTimers = () => { gen++; while (timers.length) win.clearTimeout(timers.pop()) }
  const raf = (fn: () => void) => {
    const g = gen
    const run = () => { if (g === gen) fn() }
    if (win.requestAnimationFrame) win.requestAnimationFrame(run); else win.setTimeout(run, 16)
  }

  history.pushState = function (this: History, data: unknown, unused: string, url?: string | URL | null) {
    const before = win.location.pathname
    try {
      const st = history.state && typeof history.state === 'object' ? history.state : {}
      history.replaceState({ ...st, [KEY]: currentScrollTop(doc) }, '')
    } catch { /* state not cloneable */ }
    origPush.call(history, data, unused, url)
    if (win.location.pathname !== before && !win.location.hash) {
      clearTimers()
      scrollPageTop(doc)
      // The new route's container may mount after this call returns.
      raf(() => { scrollPageTop(doc); raf(() => scrollPageTop(doc)) })
    }
  }

  const onPop = () => {
    clearTimers()
    const st = history.state && typeof history.state === 'object' ? (history.state as Record<string, unknown>) : {}
    const top = typeof st[KEY] === 'number' ? (st[KEY] as number) : 0
    if (top === 0 && win.location.hash) return
    // Re-aim while the restored page lays out (lazy content can grow).
    let tries = 0
    const aim = () => {
      scrollAllTo(top, doc)
      if (++tries < 10 && Math.abs(currentScrollTop(doc) - top) > 2) timers.push(win.setTimeout(aim, 60))
    }
    raf(aim)
  }
  win.addEventListener('popstate', onPop)

  uninstall = () => {
    clearTimers()
    history.pushState = origPush
    win.removeEventListener('popstate', onPop)
    uninstall = null
  }
  return uninstall
}
