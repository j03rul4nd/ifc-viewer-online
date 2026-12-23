// What leaves the browser when a person copies it: the address of a list, and a
// draft in their mail program. Pure but for the address of this site.

import { openSheet } from '../../../../../lib/workspace/round-send/link-open'
import { packSheet } from '../../../../../lib/workspace/round-send/link'
import { mailto, MAX_MAILTO } from '../../../../../lib/workspace/round-send/mail'
import type { LinkSheet } from '../../../../../lib/workspace/round-send/types'

/** Whoever opens it does not have the switch of this session: while the build does not carry it, the link does. */
export function linkUrl(packed: string, build = import.meta.env.VITE_FEATURE_ROUND as string | undefined): string {
  return `${location.origin}${import.meta.env.BASE_URL ?? '/'}round/${build === 'true' || build === '1' ? '' : '?round=1'}#l=${packed}`
}

export interface Link { url: string; /** Issues, and elements of some issue, that did not fit. */ issues: number; elements: boolean }
export async function linkOf(s: LinkSheet, max?: number): Promise<Link> {
  const packed = await packSheet(s, max), back = await openSheet(packed)
  if (!back) throw new Error('unreadable')
  return { url: linkUrl(packed), issues: back.more ?? 0, elements: back.items.some((i, k) => i.els.length < s.items[k].els.length) }
}

/** The draft with the text and the link. A long one goes with a shorter list; null when not even that opens. */
export async function mailFor(subject: string, body: (url: string) => string, s: LinkSheet, whole: Link): Promise<string | null> {
  const to = mailto(subject, body(whole.url))
  if (to.length <= MAX_MAILTO) return to
  const room = MAX_MAILTO - mailto(subject, body(linkUrl(''))).length
  // Under this there is no place for a title.
  if (room < 200) return null
  const packed = await packSheet(s, room)
  return packed.length <= room && (await openSheet(packed))?.items.length ? mailto(subject, body(linkUrl(packed))) : null
}
