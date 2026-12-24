// Blog posts merged into a landing page, not into another post (those are
// RETIRED_POSTS in blog-posts.ts). The post's text stays in the source files;
// taking its line out of this map, its 301s out of vercel.json and its covers
// back from git publishes it again.
//
// It is a file of its own because the app's entries read it before anything is
// drawn, and blog-posts.ts carries every article.

import { relPath, routeOfBlogPath } from './blog-route'
import { solibriPath } from './localized-landings'

/** Retired slug (the same in every language) to the landing's path in a language, no leading slash. */
export const RETIRED_TO_LANDING: Readonly<Record<string, (lang: string) => string>> = {
  // 2026-12: position 21 and 2 clicks against 13.9 and 16 for the landing, same query.
  'solibri-alternative': solibriPath,
}

export function isRetiredToLanding(slug: string | null | undefined): slug is string {
  return !!slug && Object.prototype.hasOwnProperty.call(RETIRED_TO_LANDING, slug)
}

/** The landing that replaced a blog path (below the site's base), or null. */
export function landingOfBlogPath(rel: string): string | null {
  const { lang, slug } = routeOfBlogPath(rel)
  return isRetiredToLanding(slug) ? `/${RETIRED_TO_LANDING[slug](lang)}` : null
}

/**
 * Leaves for the landing when the address is a retired post's, and says so.
 * The host answers these with a 301; this covers the addresses that never reach
 * it (Back/Forward and in-page navigation). It replaces the history entry, so
 * Back does not return here, and keeps the query string and the hash.
 */
export function leaveRetiredPost(loc: Pick<Location, 'pathname' | 'search' | 'hash' | 'replace'> = window.location): boolean {
  const landing = landingOfBlogPath(relPath(loc.pathname))
  if (!landing) return false
  loc.replace(`${(import.meta.env.BASE_URL ?? '/').replace(/\/$/, '')}${landing}${loc.search}${loc.hash}`)
  return true
}
