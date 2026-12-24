// What leaves the browser when a person copies it: the address of a list, and a
// draft in their mail program. Pure but for the address of this site.

import { openSheet } from '../../../../../lib/workspace/round-send/link-open'
import { packSheet } from '../../../../../lib/workspace/round-send/link'
import { leftNow } from '../../../../../lib/workspace/round-send/link'
import { asTold, leftOf } from '../../../../../lib/workspace/round-send/left'
import type { Known } from '../../../../../lib/workspace/round-send/known'
import { sendT, type Tr } from '../../../../../lib/workspace/round-send/strings'
import type { Check, Issue } from '../../../../../lib/workspace/issues/model'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { mailto, MAX_MAILTO } from '../../../../../lib/workspace/round-send/mail'
import type { LinkSheet } from '../../../../../lib/workspace/round-send/types'

/** Whoever opens it does not have the switch of this session: while the build does not carry it, the link does. */
export function linkUrl(packed: string, build = import.meta.env.VITE_FEATURE_ROUND as string | undefined): string {
  return `${location.origin}${import.meta.env.BASE_URL ?? '/'}round/${build === 'true' || build === '1' ? '' : '?round=1'}#l=${packed}`
}

/** How an issue is told in a file for another program: with how many are left. */
export const teller = (p: Project, known: Known, tr: Tr, lang: string) => (i: Issue): Issue => asTold(i, leftNow(i, p, known), tr, lang)

/** The same for the lists of issues, that know what the newest version says of each. */
export const tellerOf = (checks: ReadonlyMap<string, Check>, lang: string) => (i: Issue): Issue => asTold(i, leftOf(i, checks.get(i.guid)), (t, v) => sendT(lang, t, v), lang)

export interface Link { url: string; /** Issues, elements of some issue and the end of some reply, that did not fit. */ issues: number; elements: boolean; replies: boolean }
export async function linkOf(s: LinkSheet, max?: number): Promise<Link> {
  const packed = await packSheet(s, max), back = await openSheet(packed)
  if (!back) throw new Error('unreadable')
  return { url: linkUrl(packed), issues: back.more ?? 0, elements: back.items.some((i, k) => i.els.length < s.items[k].els.length), replies: back.items.some((i, k) => i.reply?.text !== s.items[k].reply?.text) }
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
