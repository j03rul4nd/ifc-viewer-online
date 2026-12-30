// The same issue comes back from another program: field by field, against the
// moments that both sides know (./store). What only they changed comes in; what
// only we changed stays; what both changed is asked, and until somebody answers
// ours stays. A file from before is not news.

import type { BcfTopic } from '../../../types'
import { fromTopic, patchIssue, type Comment, type Event, type Issue } from '../issues/model'
import { asNow, neverSaid, takenOff, toldAsComments } from '../issues/told'
import { spoken } from '../threads/model'
import type { Kept } from './kept'
import type { Known, Row } from './store'
import { attrOf, kid, kids, readXml, textOf } from './xml'

export const FIELDS = ['title', 'description', 'status', 'priority', 'assignee', 'due', 'type', 'labels'] as const
export type FieldName = (typeof FIELDS)[number]
export type Value = Issue[FieldName]
export interface Ask { field: FieldName; ours: Value; theirs: Value }
export interface Words { guid: string; /** Who wrote it. */ author: string; /** Who changed it; '' when the file does not say it. */ by: string; at: string; ours: string; theirs: string }
export interface Back {
  /** Only they changed them: they come in. */
  take: FieldName[]
  ask: Ask[]
  comments: Comment[]
  /** Comments whose own author wrote them again there. */
  edited: Array<{ guid: string; text: string; at: string; by: string }>
  /** Comments that somebody else changed there, or nobody knows who: they are asked, and what each person wrote stays with their name. */
  words: Words[]
  /** Views that are here with another picture, and views of here whose first picture comes now (../bcf/pictures). */
  pictures: Array<{ guid: string; ours: string; theirs: string }>; shots: string[]
  views: Issue['viewpoints']; elements: Issue['elements']
  /** The file is from before what is here: its fields are not news, and only what is missing is added. */
  old: boolean
  /** Who touched it last there, when the file says it. */
  who: string
  /** Its word for the status or the priority is another one, and ours for it is the same. */
  terms: boolean
}

const time = (s: string): number => { const t = Date.parse(s); return Number.isNaN(t) ? 0 : t }
const said = (k: FieldName, v: Value): string => (Array.isArray(v) ? [...v].sort().join('\n') : v || (k === 'type' ? 'Issue' : ''))
const same = (k: FieldName, a: Value, b: Value): boolean => said(k, a) === said(k, b)

/** When it was last touched and by whom, as its text says, and when each comment was edited. */
export function timesOf(k: Pick<Kept, 'markup' | 'v'> | undefined): { at: number; /** Only of its fields, and 0 when it is not written. */ changed: number; who: string; edited: Map<string, { at: string; by: string }> } {
  const edited = new Map<string, { at: string; by: string }>(); if (!k) return { at: 0, changed: 0, who: '', edited }
  const s = k.markup, root = readXml(s), t = kid(root, 'Topic'), l = k.v === '3.0' ? kids(kid(t, 'Comments'), 'Comment') : kids(root, 'Comment')
  const changed = time(textOf(s, kid(t, 'ModifiedDate')))
  let at = Math.max(changed, time(textOf(s, kid(t, 'CreationDate'))))
  for (const c of l) { const m = textOf(s, kid(c, 'ModifiedDate')); const by = textOf(s, kid(c, 'ModifiedAuthor')).trim(); if (m || by) edited.set(attrOf(s, c, 'Guid'), { at: m, by }); at = Math.max(at, time(m), time(textOf(s, kid(c, 'Date')))) }
  return { at, changed, who: textOf(s, kid(t, 'ModifiedAuthor')).trim(), edited }
}

/** `now`: as it came in this file. `row`: what is known of it from before. */
export function cameBack(i: Issue, theirs: BcfTopic, now: Kept | undefined, row: Row | undefined): Back {
  const read = (t: BcfTopic): Issue => fromTopic(t, i.n, '', i.projectId, i.updated), f = read(theirs), its = timesOf(now)
  const known = (row?.known ?? []).map((k: Known) => ({ ...k, f: read(k.t) })), last = known[known.length - 1]
  const whole = known.filter((k) => FIELDS.every((x) => same(x, k.f[x], f[x]))).pop(), got = Math.max(0, ...known.flatMap((k) => (k.gave ? [] : [k.at])))
  // By their own clock: from before the last one that came. With no dates nobody can tell, and it is taken as news.
  const old = its.at > 0 && its.at < got
  // One that is still as it was at a moment that is known, and that nobody has touched since.
  const still = !!whole && (whole === last || (its.at > 0 && its.at <= whole.at))
  // Its fields are from before the last moment both know, and what they say was never here: somebody edited an older file.
  const behind = its.changed > 0 && !!last && its.changed < last.at
  const take: FieldName[] = [], ask: Ask[] = []
  if (!old && !still) for (const k of FIELDS) {
    if (same(k, f[k], i[k]) || (last && same(k, f[k], last.f[k]))) continue
    // A program that does not know a field leaves it out: that is not a change. Without a title, its reader gives it one made of its number.
    if ((k === 'title' && theirs.title === `Topic ${theirs.guid.slice(0, 8)}`) || (k === 'type' && !theirs.topicType) || (k === 'status' && !theirs.status) || (k === 'priority' && !theirs.priority)) continue
    const back = known.some((x) => same(k, f[k], x.f[k]))
    if (last && !back && !behind && said(k, f[k]) && same(k, i[k], last.f[k])) take.push(k); else ask.push({ field: k, ours: i[k], theirs: f[k] })
  }
  const terms = !old && !still && !!last && (['status', 'priority'] as const).some((k) => !!theirs[k] && (f.theirs?.[k] ?? '') !== (i.theirs?.[k] ?? '') && theirs[k] !== last.t[k] && same(k, f[k], i[k]))
  const here = new Map(i.comments.map((c) => [c.guid, c])), views = new Set(i.viewpoints.map((v) => v.guid)), els = new Set(i.elements.map((e) => e.g))
  const knew = { views: new Set(known.flatMap((k) => k.t.viewpoints.map((v) => v.guid))), els: new Set(known.flatMap((k) => k.t.viewpoints.flatMap((v) => v.componentGuids ?? []))), comments: new Set([...known.flatMap((k) => k.t.comments.map((c) => c.guid)), ...toldAsComments(i).map((c) => c.guid), ...neverSaid(i)]) }
  // As it is told outside: what its author corrected here is already in what we gave.
  const now0 = new Map(spoken(i.comments).map((c) => [c.guid, c.text])), told = (g: string, t: string): boolean => known.some((k) => k.t.comments.some((c) => c.guid === g && c.text === t))
  const others = f.comments.flatMap((c): Words[] => {
    const h = here.get(c.guid), e = its.edited.get(c.guid), n = h && asNow(i, h), ours = n && (n.changed?.text ?? now0.get(c.guid) ?? n.text); if (!h || !n || takenOff(i, h) || ours === undefined || ours === c.text) return []
    // By its date; a program that writes none is seen by its words, if they are new.
    if (e?.at ? time(e.at) <= Math.max(...[h.at, h.edited, h.changed?.at, n.stays?.of].map((x) => time(x ?? ''))) : old || told(c.guid, c.text)) return []
    return [{ guid: c.guid, author: h.by, by: e?.by ?? '', at: e?.at && time(e.at) ? new Date(time(e.at)).toISOString() : '', ours, theirs: c.text }]
  }), their = (w: Words): boolean => !!w.by && w.by.toLowerCase() === w.author.trim().toLowerCase()
  const edited = others.filter(their).map((w) => ({ guid: w.guid, text: w.theirs, at: w.at, by: w.by })), words = others.filter((w) => !their(w))
  // What was already known and was taken off here does not come back by itself.
  return { take, ask, old, edited, words, pictures: [], shots: [], who: its.who, terms, comments: asWritten(f.comments, its.edited).filter((c) => !here.has(c.guid) && !knew.comments.has(c.guid)), views: f.viewpoints.filter((v) => !views.has(v.guid) && !knew.views.has(v.guid)), elements: f.elements.filter((e) => !els.has(e.g) && !knew.els.has(e.g)) }
}
/** Comments as they come for the first time: the words are of who changed them last, and not of who began them. */
export const asWritten = (l: readonly Comment[], edited: ReadonlyMap<string, { at: string; by: string }>): Comment[] => l.map((c) => { const e = edited.get(c.guid); return e && (e.by ? e.by.toLowerCase() !== c.by.trim().toLowerCase() : false) ? { ...c, edited: time(e.at) ? new Date(time(e.at)).toISOString() : c.at, editedBy: e.by } : c })
export const isNews = (b: Back): boolean => b.take.length + b.comments.length + b.edited.length + b.views.length + b.elements.length + b.shots.length > 0 || b.terms
/** What is asked of a comment and of a picture, beside the fields. */
export const wordsKey = (g: string): string => `comment:${g}`, pictureKey = (g: string): string => `picture:${g}`
export const asksOf = (b: Back): string[] => [...b.ask.map((a) => a.field), ...b.words.map((w) => wordsKey(w.guid)), ...b.pictures.map((p) => pictureKey(p.guid))]

/** `chosen`: the ones of `ask` where theirs was chosen. With nothing new, the same issue: not even its date changes. */
export function joinBack(i: Issue, theirs: BcfTopic, b: Back, chosen: ReadonlySet<string>, by: string, file: string, at: string): Issue {
  const f = fromTopic(theirs, i.n, by, i.projectId, at), fields = [...b.take, ...b.ask.flatMap((a) => (chosen.has(a.field) ? [a.field] : []))]
  if (!fields.length && !isNews(b) && !b.words.length && !b.pictures.some((p) => chosen.has(pictureKey(p.guid)))) return i
  // What the file changed is of who the file names, or of the file: never of who opened it here.
  const { type: _, labels: __, ...rest } = Object.fromEntries(fields.map((k) => [k, f[k]])) as Partial<Issue>, wrote = patchIssue(i, rest as Parameters<typeof patchIssue>[1], b.who, at), /* The words that were before are said below, with the name of the file. */ next = wrote === i ? i : { ...wrote, events: wrote.events.filter((e, k) => k < i.events.length || (e.what !== 'title' && e.what !== 'description')) }, texts = new Map(b.edited.map((e) => [e.guid, e])), words = new Map(b.words.map((w) => [w.guid, w]))
  const said = (c: Comment): Comment => {
    const e = texts.get(c.guid), w = words.get(c.guid); if (e) { const { changed: _c, stays: _s, ...own } = c; return { ...own, text: e.text, edited: e.at || at, editedBy: e.by } } if (!w) return c
    // The words of each one stay with their name, whatever is chosen. Left as it was here, that is said to the others too.
    if (chosen.has(wordsKey(c.guid))) { const { stays: _s, ...own } = c; return { ...own, changed: { at: w.at || at, by: w.by, text: w.theirs } } } return { ...c, stays: { of: w.at || at, at, by } }
  }
  const over = (['title', 'description'] as const).flatMap((k): Event[] => (fields.includes(k) && next[k] !== i[k] ? [{ at, by: b.who, what: k, was: i[k], file }] : []))
  // Their words, of the fields that are as in the file; of the ones that stayed as here, the words they had.
  const word = (k: 'status' | 'priority'): Issue['theirs'] => { const w = fields.includes(k) || (!b.old && !b.ask.some((a) => a.field === k) && same(k, f[k], i[k])) ? f.theirs?.[k] : i.theirs?.[k]; return w ? { [k]: w } : {} }, { theirs: _w, ...plain } = next, words2 = { ...word('status'), ...word('priority') }
  return {
    ...plain, ...(Object.keys(words2).length ? { theirs: words2 } : {}), ...(fields.includes('type') ? { type: f.type } : {}), ...(fields.includes('labels') ? { labels: f.labels } : {}), updated: at,
    elements: [...i.elements, ...b.elements], viewpoints: [...i.viewpoints, ...b.views], events: [...i.events, { at, by, what: 'imported', to: file, ...(fields.length ? { who: b.who } : {}) }, ...next.events.slice(i.events.length).map((e) => ({ ...e, file })), ...over],
    comments: [...i.comments.map(said), ...b.comments].sort((x, y) => x.at.localeCompare(y.at)),
  }
}

/** What each program may leave out of what it does not understand. */
function holds(k: Kept): { views: string[]; n: number[] } {
  const s = k.markup, r = readXml(s), t = kid(r, 'Topic'), three = k.v === '3.0', many = (box: string, tag: string, flat: string): number => (three ? kids(kid(t, box), tag) : kids(t, flat)).length
  return { views: (three ? kids(kid(t, 'Viewpoints'), 'ViewPoint') : kids(r, 'Viewpoints')).map((v) => attrOf(s, v, 'Guid').toLowerCase()), n: [many('DocumentReferences', 'DocumentReference', k.v === '2.0' ? 'DocumentReferences' : 'DocumentReference'), many('RelatedTopics', 'RelatedTopic', k.v === '2.0' ? 'RelatedTopics' : 'RelatedTopic'), many('ReferenceLinks', 'ReferenceLink', 'ReferenceLink'), kids(t, 'BimSnippet').length] }
}
/** Which of the two is written over from now on. One that came back with less than it had is not it: what the other program left out would be lost here too. */
export function toKeep(before: Kept | undefined, now: Kept | undefined, old: boolean): Kept | undefined {
  if (!before || !now) return now ?? before
  if (old) return before
  const a = holds(before), b = holds(now); return a.views.every((v) => b.views.includes(v)) && a.n.every((x, i) => b.n[i] >= x) ? now : before
}
