// What leaves the browser when a person copies it: the address of a list, and a
// draft in their mail program. Pure but for the address of this site.

import { openSheet } from '../../../../../lib/workspace/round-send/link-open'
import { lookFor } from '../../../../../lib/brand/link-look-make'
import { mark } from '../../../../../lib/workspace/round-send/mark'
import { packSheet } from '../../../../../lib/workspace/round-send/link'
import { leftNow } from '../../../../../lib/workspace/round-send/link'
import { sampleOf, type Sample } from '../../../../../lib/workspace/round-send/examples'
import { askedText, asTold, clashText, leftOf } from '../../../../../lib/workspace/round-send/left'
import { withOption } from '../../../../../lib/workspace/round-send/about'
import { versionText } from '../../../../../lib/workspace/round-send/name'
import type { Known } from '../../../../../lib/workspace/round-send/known'
import { sendT, type Tr } from '../../../../../lib/workspace/round-send/strings'
import { askedAll } from '../../../../../lib/workspace/issues/asked'
import { lastWord, originStream, type Check, type Issue } from '../../../../../lib/workspace/issues/model'
import type { Delivery, Project, StoredIssue } from '../../../../../lib/workspace/projects/model'
import { getFindings, loadProjects } from '../../../../../lib/workspace/projects/store'
import { clashesNow } from '../../../../../lib/workspace/round-send/gather'
import { getRound } from '../../../../../lib/workspace/round/store'
import type { Round } from '../../../../../lib/workspace/round/types'
import { mailto, MAX_MAILTO } from '../../../../../lib/workspace/round-send/mail'
import type { LinkSheet } from '../../../../../lib/workspace/round-send/types'

/** Whoever opens it does not have the switch of this session: while the build does not carry it, the link does. */
export function linkUrl(packed: string, build = import.meta.env.VITE_FEATURE_ROUND as string | undefined): string {
  return `${location.origin}${import.meta.env.BASE_URL ?? '/'}round/${build === 'true' || build === '1' ? '' : '?round=1'}#l=${packed}`
}

/** What a project asks for, to check a file before delivering it. Without the rules, that go in a file: the page asks for it. */
export const rulesUrl = (packed: string, build?: string): string => linkUrl('', build).replace(/#l=$/, packed ? `#k=${packed}` : '#k')

/** Of an issue that names only one element of each kind, the ones of now: the one it was made with may be right already. */
function withExamples(i: Issue, m: { delivery: Delivery; findings: readonly StoredIssue[] | null; round?: Round | null } | undefined, tell: (i: Issue, s: Sample | null) => Issue): Issue {
  const s = sampleOf(i, m?.delivery, m?.findings, m?.round)
  return tell(s?.els.length ? { ...i, elements: s.els } : i, s)
}

/** How an issue is told in a file for another program: with how many are left. */
export const teller = (p: Project, known: Known, tr: Tr, lang: string) => (i: Issue): Issue => withExamples(withOption(i, p, tr), i.origin && known.models.get(originStream(i.origin, p)), (x, sample) => asTold(x, leftNow(i, p, known), tr, lang, sample, [askedText(known.asked?.get(i.guid), tr), clashText(i, p, known, tr, lang)].filter(Boolean).join(' ')))

/** The same for the lists of issues, that know what the newest version says of each. */
export async function tellAll(l: readonly Issue[], projects: readonly Project[], checks: ReadonlyMap<string, Check>, lang: string): Promise<Issue[]> {
  const by = new Map(projects.map((p) => [p.id, p])), home = l.map((i) => lastWord(i, by.get(i.projectId ?? ''))), found = new Map(await Promise.all([...new Set(home.flatMap((d) => d?.id ?? []))].map(async (id) => [id, { findings: await getFindings(id).catch(() => null), round: await getRound(id).catch(() => null) }] as const)))
  const now = new Map<string, Known>(await Promise.all(projects.map(async (p) => { const mine = l.filter((i) => i.projectId === p.id && i.clash && !i.origin); return [p.id, { models: new Map(), asks: new Map(), ...(mine.length ? await clashesNow(p, mine).catch(() => ({})) : {}) }] as const })))
  const asked = await askedAll(l, by)
  return l.map((i, k) => withExamples(withOption(i, by.get(i.projectId ?? ''), (t, v) => sendT(lang, t, v)), home[k] && { delivery: home[k], ...(found.get(home[k].id) ?? { findings: null }) }, (x, sample) => { const p = by.get(i.projectId ?? ''), tr: Tr = (t, v) => sendT(lang, t, v); return asTold(x, leftOf(i, checks.get(i.guid)), tr, lang, sample, [askedText(asked.get(i.guid), tr), p && clashText(i, p, now.get(p.id), tr, lang)].filter(Boolean).join(' ')) }))
}

export interface Link { url: string; /** Issues, elements of some issue and the end of some reply, that did not fit. */ issues: number; elements: boolean; replies: boolean }
/** With the look of who sends it: of the company, or of that project. */
async function dressed(s: LinkSheet): Promise<LinkSheet> {
  const p = loadProjects().find((x) => (s.ref ? mark(x.id) === s.ref[0] : x.name === s.project)), look = await lookFor(p).catch(() => undefined)
  return look ? { ...s, look } : s
}
export async function linkOf(s: LinkSheet, max?: number): Promise<Link> {
  const packed = await packSheet(await dressed(s), max), back = await openSheet(packed)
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
  const packed = await packSheet(await dressed(s), room)
  return packed.length <= room && (await openSheet(packed))?.items.length ? mailto(subject, body(linkUrl(packed))) : null
}
