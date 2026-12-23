// The article a visitor reads before the app starts.
//
// Its page is served with the whole text in <div id="article-static">, over the app's
// root, so it can be read by a browser's reader mode, an AI assistant or anyone whose
// scripts have not loaded. When the app has drawn the same article underneath, this
// removes the static one and leaves the reader at the same paragraph.

import { routeScrollers } from './nav/scrollOnNavigate'

export const STATIC_ID = 'article-static'
/** The app fades its page in (App.tsx, 250 ms); the swap waits until it is solid. */
const SETTLE_MS = 320
const LINE = 90

/** The last heading above the reading line, and how far past it the reader is. */
export function readingPlace(headings: Array<{ id: string; top: number }>): { id: string; past: number } | null {
  let at: { id: string; past: number } | null = null
  for (const h of headings) if (h.top <= LINE) at = { id: h.id, past: LINE - h.top }
  return at
}

export function takeOverStaticArticle(doc: Document = document): (() => void) | undefined {
  const page = doc.getElementById(STATIC_ID)
  if (!page || page.dataset.leaving) return
  page.dataset.leaving = '1' // it keeps its own id: its styles, and so its scroll, hang from it
  // One element per id: the app's table of contents and links must find its own headings.
  const heads = [...page.querySelectorAll<HTMLElement>('[id]')]
  for (const h of heads) { h.dataset.at = h.id; h.removeAttribute('id') }
  const timer = setTimeout(() => {
    if (page.scrollTop > 0) {
      const place = readingPlace(heads.filter((h) => /^H[23]$/.test(h.tagName)).map((h) => ({ id: h.dataset.at!, top: h.getBoundingClientRect().top })))
      const target = place && doc.getElementById(place.id)
      for (const el of routeScrollers(doc)) {
        el.scrollTop = target ? el.scrollTop + target.getBoundingClientRect().top - LINE + place.past : page.scrollTop
      }
    }
    page.remove()
  }, SETTLE_MS)
  return () => { clearTimeout(timer); page.remove() }
}
