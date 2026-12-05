// ─── Home page: which sections were seen ─────────────────────────────────────
// One `section_viewed` per section per page view, when half of it (or 300 px of
// a tall one) has been on screen. The event goes through analytics.ts: the
// private track() there owns consent, bot filtering and throttling, so this
// file never talks to PostHog itself. Until analytics.ts exports
// `trackSectionViewed`, the call is a no-op (plus the dev __phMock sink, so
// e2e scripts can still see the order people scroll in).

import * as analytics from '../../lib/analytics'
import type { StorySection } from './home-story'

export const SECTION_ATTR = 'data-home-section'

type Sink = (props: { section: StorySection; index: number; lang: string }) => void

function defaultSink(): Sink {
  const fn = (analytics as unknown as Record<string, unknown>).trackSectionViewed
  return (props) => {
    if (typeof fn === 'function') (fn as Sink)(props)
    else if (import.meta.env.DEV && typeof window !== 'undefined') {
      const mock = (window as unknown as { __phMock?: unknown[] }).__phMock
      if (Array.isArray(mock)) mock.push(['section_viewed', props])
    }
  }
}

/**
 * Watch every `[data-home-section]` under `root`. Returns a cleanup function.
 * Without IntersectionObserver (old browsers, tests) it does nothing.
 */
export function observeSections(root: HTMLElement, lang: string, order: readonly StorySection[], sink: Sink = defaultSink()): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {}
  const seen = new Set<string>()
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const id = (e.target as HTMLElement).getAttribute(SECTION_ATTR) as StorySection | null
      if (!id || seen.has(id)) continue
      const visible = e.intersectionRect.height
      if (e.intersectionRatio >= 0.5 || visible >= 300) {
        seen.add(id)
        io.unobserve(e.target)
        sink({ section: id, index: order.indexOf(id), lang })
      }
    }
  }, { root, threshold: [0, 0.25, 0.5, 0.75] })
  root.querySelectorAll(`[${SECTION_ATTR}]`).forEach((el) => io.observe(el))
  return () => io.disconnect()
}
