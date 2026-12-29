// ─── What a project does on its own when a delivery arrives ──────────────────
// The delivery already says which rules fail and which elements are fixed, so
// nobody has to copy that into issues by hand. Off until the project asks for
// it. Pure: (issues, delivery) → issues and what was done.

import { emptyProperty, streamOf, type Delivery, type FollowUp, type Project, type StoredIssue } from '../projects/model'
import { checkAgainst, fromRule, isOpen, localDay, newIssue, originStream, patchIssue, type Issue } from './model'

export interface Done { opened: number; resolved: number; reopened: number; grown: number }
export const nothingDone = (d: Done): boolean => !(d.opened || d.resolved || d.reopened || d.grown)

const inDays = (n: number, from: Date): string => { const d = new Date(from); d.setDate(d.getDate() + n); return localDay(d) }

/**
 * `p` already holds `d` as its newest delivery, `stored` is everything found in it.
 * - `sync`: fixed ones become resolved; resolved ones that still fail open again.
 *   Closed is a person's last word and is never touched.
 * - `open`: one issue per failing rule. What an open one misses is added to it,
 *   and elements somebody already closed do not come back as a new one.
 */
export function followUp(list: readonly Issue[], p: Project, d: Delivery, stored: readonly StoredIssue[], o: { next: () => number; title: (rule: string) => string; author: string; now?: Date }): { issues: Issue[]; done: Done } {
  const done: Done = { opened: 0, resolved: 0, reopened: 0, grown: 0 }
  const rules: FollowUp | undefined = p.onDelivery
  if (!rules) return { issues: [...list], done }
  const now = o.now ?? new Date(), at = now.toISOString()
  let out = [...list]
  if (rules.sync) out = out.map((i) => {
    if (i.projectId !== p.id || (i.origin && originStream(i.origin, p) !== streamOf(d))) return i
    const c = checkAgainst(i, p, stored)
    if (c?.state === 'fixed' && isOpen(i)) { done.resolved++; return patchIssue(i, { status: 'resolved' }, d.label, at) }
    if (c?.state === 'still' && i.status === 'resolved') { done.reopened++; return patchIssue(i, { status: 'open' }, d.label, at) }
    return i
  })
  if (rules.open === 'none') return { issues: out, done }
  const failing = new Map<string, boolean>()
  for (const x of stored) failing.set(x.r, (failing.get(x.r) ?? false) || x.s === 'error')
  for (const [rule, error] of failing) {
    if (rules.open === 'errors' && !error) continue
    const draft = fromRule(p, d, rule, stored)
    const about = out.filter((i) => i.projectId === p.id && i.origin?.rule === rule && i.origin.checkKey === d.checkKey && originStream(i.origin, p) === streamOf(d))
    const guids = new Set(about.flatMap((i) => i.elements.map((e) => e.g))), keys = new Set(about.flatMap((i) => i.origin?.keys ?? []))
    const elements = draft.elements.filter((e) => !guids.has(e.g)), extra = (draft.origin.keys ?? []).filter((k) => !keys.has(k))
    // An empty property names one element as an example: another example is not another problem.
    if (!extra.length && (!elements.length || stored.some((x) => x.r === rule && emptyProperty(x)))) continue
    const open = about.find(isOpen)
    if (open) {
      done.grown++
      const all = [...(open.origin!.keys ?? []), ...extra]
      const bigger: Issue = { ...open, updated: at, elements: [...open.elements, ...elements], origin: { ...open.origin!, ...(all.length ? { keys: all } : {}) } }
      out = out.map((i) => (i === open ? bigger : i))
      continue
    }
    const { keys: _, ...origin } = draft.origin
    const made = newIssue({ ...draft, title: o.title(rule), elements, origin: { ...origin, ...(extra.length ? { keys: extra } : {}) }, assignee: rules.assignee, due: rules.days === null ? null : inDays(rules.days, now) }, o.next(), o.author, at)
    if (made) { done.opened++; out.push(made) }
  }
  return { issues: out, done }
}
