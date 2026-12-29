// Going out in the version that it came in: the text that came, and over it
// only what somebody changed here. What nobody touched is not even written
// again: its date keeps its zone and its words are theirs.

import { strToU8 } from 'fflate'
import { fromTopic, priorityBefore, statusBefore, type Comment, type Issue } from '../issues/model'
import { APP, asNow, guidOf, neverSaid, takenOff } from '../issues/told'
import type { BcfComment, BcfTopic } from '../../../types'
import { lastHand } from './born'
import { eyeOf } from './eye'
import { viewsIn, type Kept, type Piece, type Ver } from './kept'
import { attrOf, Edits, esc, kid, kids, readXml, textOf, type Node } from './xml'

/** What a topic holds, in the order of each schema. Out of order, a strict program does not open it. */
export const TOPIC: Readonly<Record<Ver, readonly string[]>> = {
  '2.0': ['ReferenceLink', 'Title', 'Priority', 'Index', 'Labels', 'CreationDate', 'CreationAuthor', 'ModifiedDate', 'ModifiedAuthor', 'AssignedTo', 'Description', 'BimSnippet', 'DocumentReferences', 'RelatedTopics'],
  '2.1': ['ReferenceLink', 'Title', 'Priority', 'Index', 'Labels', 'CreationDate', 'CreationAuthor', 'ModifiedDate', 'ModifiedAuthor', 'DueDate', 'AssignedTo', 'Stage', 'Description', 'BimSnippet', 'DocumentReference', 'RelatedTopic'],
  '3.0': ['ReferenceLinks', 'Title', 'Priority', 'Index', 'Labels', 'CreationDate', 'CreationAuthor', 'ModifiedDate', 'ModifiedAuthor', 'DueDate', 'AssignedTo', 'Stage', 'Description', 'BimSnippet', 'DocumentReferences', 'RelatedTopics', 'Comments', 'Viewpoints'],
}
const ROOT = ['Header', 'Topic', 'Comment', 'Viewpoints'], SAID = ['VerbalStatus', 'Status', 'Date', 'Author', 'Comment', 'Topic', 'Viewpoint', 'ReplyToComment', 'ModifiedDate', 'ModifiedAuthor'], AUTHOR = APP

const bytesOf = (url: string): { b: Uint8Array; ext: string } => ({ b: Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)), ext: /^data:image\/jpe?g/i.test(url) ? 'jpg' : 'png' })
const alike = (a: Uint8Array | undefined, b: Uint8Array): boolean => !!a && a.length === b.length && a.every((x, i) => x === b[i])

function commentText(c: BcfComment, v: Ver, topic: string): string {
  const view = c.viewpointGuid ? `<Viewpoint Guid="${esc(c.viewpointGuid)}" />` : '', said = v === '3.0' && !c.text.trim() ? '' : `<Comment>${esc(c.text)}</Comment>`
  return `<Comment Guid="${esc(c.guid)}">${v === '2.0' ? '<Status>Unknown</Status>' : ''}<Date>${esc(c.date)}</Date><Author>${esc(c.author.trim() || AUTHOR)}</Author>${said}${v === '2.0' ? `<Topic Guid="${esc(topic)}" />` : ''}${view}</Comment>`
}

/** The words of a comment that somebody changed outside, or that were left here as they were, with who did it and when: the fields of the standard, and never the words of one with the name of another. */
export function wordsNow(e: Edits, n: Node, c: Comment, mine: string): boolean {
  const x = c.changed ? { text: c.changed.text, at: c.changed.at, by: c.changed.by } : c.stays ? { text: mine, at: c.stays.at, by: c.stays.by } : null; if (!x) return false
  const at = kid(n, 'Comment'); if ((at ? textOf(e.s, at) : '') === x.text.trim()) return false
  const put = (tag: string, v: string): void => { const k = kid(n, tag); if (k && v) e.text(k, v); else if (k) e.drop(k); else if (v) e.add(n, SAID, tag, `<${tag}>${esc(v)}</${tag}>`) }
  put('Comment', x.text); put('ModifiedDate', x.at); put('ModifiedAuthor', x.by); return true
}

export interface Going {
  issue: Issue
  /** As it would go out written from our own fields (`toTopic`), with the pictures as they can be given. */
  topic: BcfTopic
  /** Views whose picture cannot be given bare: without it, not as it came. */
  hidden?: ReadonlySet<string>
  /** The moments that are known of it (./store): in them are the views that we made to tell its elements. */
  known?: readonly { t: BcfTopic }[]
  /** Files that go with it, attached here. */
  papers?: readonly import('./papers').Paper[]
  /** Where its elements are looked at from (./eye), and the IFC files it is about (./born). */
  look?: import('./eye').Look
  about?: readonly import('./born').About[]
}
/** The words of the topic that were changed here since it came: only these are written over theirs. */
export function touched(base: BcfTopic, { issue: i, topic: t }: Going): Array<{ tag: string; v: string | string[]; attr?: true }> {
  const was = fromTopic(base, i.n, '', i.projectId, i.updated), out: Array<{ tag: string; v: string | string[]; attr?: true }> = []
  // It came in before the words of others were understood, and nobody has touched it: it is as it came.
  const asIt = (what: 'status' | 'priority', then: string): boolean => i[what] === then && !i.events.some((e) => e.what === what)
  if (i.status !== was.status && !asIt('status', statusBefore(base.status))) out.push({ tag: 'TopicStatus', v: t.status ?? '', attr: true })
  if ((i.type ?? '') !== (was.type ?? '')) out.push({ tag: 'TopicType', v: t.topicType ?? '', attr: true })
  if (i.title !== was.title) out.push({ tag: 'Title', v: t.title })
  if (i.priority !== was.priority && !asIt('priority', priorityBefore(base.priority))) out.push({ tag: 'Priority', v: t.priority ?? '' })
  if ((i.labels ?? []).join('\n') !== (was.labels ?? []).join('\n')) out.push({ tag: 'Labels', v: i.labels ?? [] })
  if (i.due !== was.due) out.push({ tag: 'DueDate', v: t.dueDate ?? '' })
  if (i.assignee !== was.assignee) out.push({ tag: 'AssignedTo', v: i.assignee })
  if (i.description !== was.description) out.push({ tag: 'Description', v: i.description })
  return out
}

export function setField(e: Edits, topic: Node, v: Ver, tag: string, value: string): void {
  const n = kid(topic, tag)
  if (n && value) e.text(n, value); else if (n) e.drop(n); else if (value) e.add(topic, TOPIC[v], tag, `<${tag}>${esc(value)}</${tag}>`)
}

/** The views that only tell its elements are ours (../issues/model toTopic) and nobody sees them here as a view: not being among the ones of the issue is not having been taken off. They are known by their code, that is made of their elements. */
const toldAsView = (guid: string, l: readonly BcfTopic[]): Set<string> => new Set(l.flatMap((t) => t.viewpoints.flatMap((w) => (w.componentGuids?.length && w.guid === guidOf(`${guid}|${w.componentGuids.join()}`) ? [w.guid] : []))))

/** The files of its folder. `views`: our new views written in this version by the writer of the app, each with its code. */
export function writeKept(k: Kept, g: Going, views: (only: BcfTopic) => Array<{ guid: string; text: string }>): Piece[] {
  const s = k.markup, root = readXml(s)!, topic = kid(root, 'Topic')!, e = new Edits(s), { issue: i, topic: t } = g
  const files = new Map(k.files.map((f) => [f.p, f.b])), find = (p: string): string | undefined => (files.has(p) ? p : [...files.keys()].find((x) => x.toLowerCase() === p.toLowerCase()))
  const listed = viewsIn(s, k.v), had = new Set(k.base.viewpoints.map((w) => w.guid)), kept = new Set(fromTopic(k.base, i.n, '', undefined, i.updated).viewpoints.map((w) => w.guid)), now = new Set(i.viewpoints.map((w) => w.guid)), pictures = new Map(t.viewpoints.flatMap((w) => (w.snapshotBase64 ? [[w.guid, w.snapshotBase64]] : [])))
  let more = false; const silent = new Set<Node>(), told = toldAsView(i.guid, [k.base, ...(g.known ?? []).map((x) => x.t)])
  for (const f of touched(k.base, g)) {
    if (f.attr) { e.attr(topic, f.tag, String(f.v)); continue }
    // 2.0 has no day to be done by: it is said where it is exported, and not hidden in another field.
    if (!TOPIC[k.v].includes(f.tag)) continue
    if (Array.isArray(f.v)) {
      for (const n of kids(topic, f.tag)) e.drop(n)
      if (f.v.length) e.add(topic, TOPIC[k.v], f.tag, k.v === '3.0' ? `<Labels>${f.v.map((x) => `<Label>${esc(x)}</Label>`).join('')}</Labels>` : f.v.map((x) => `<Labels>${esc(x)}</Labels>`).join(''))
    } else setField(e, topic, k.v, f.tag, f.v)
  }
  const mine = new Map(t.comments.map((c) => [c.guid, c.text])), here = new Map(i.comments.map((c) => [c.guid, c])), never = neverSaid(i)
  for (const n of k.v === '3.0' ? kids(kid(topic, 'Comments'), 'Comment') : kids(root, 'Comment')) {
    const id = attrOf(s, n, 'Guid'), c = here.get(id); if (never.has(id) && !c && /^(Closed|Resolved)$/.test(textOf(s, kid(n, 'Comment')))) { e.drop(n); more = true; silent.add(n) } else if (c && takenOff(i, c)) { e.drop(n); more = true; silent.add(n) } else if (c && wordsNow(e, n, asNow(i, c), mine.get(id) ?? c.text)) more = true
  }
  // Views: the ones that were taken off here, the pictures that are painted now, and the new ones.
  for (const w of listed) {
    if (kept.has(w.guid) && !now.has(w.guid) && !told.has(w.guid)) {
      e.drop(w.node); more = true; for (const p of [w.file, w.picture]) { const f = p && !listed.some((o) => o !== w && [o.file, o.picture].includes(p)) ? find(p) : undefined; if (f) files.delete(f) }
      for (const c of k.v === '3.0' ? kids(kid(topic, 'Comments'), 'Comment') : kids(root, 'Comment')) { const at = silent.has(c) ? undefined : kid(c, 'Viewpoint'); if (at && attrOf(s, at, 'Guid') === w.guid) e.drop(at) }
      continue
    }
    const mine = pictures.get(w.guid), name = w.picture ? find(w.picture) : undefined
    if (g.hidden?.has(w.guid) && !mine) { if (name) files.delete(name); const n = kid(w.node, 'Snapshot'); if (n) { e.drop(n); more = true } continue }
    if (!mine) continue
    const { b, ext } = bytesOf(mine); if (alike(name ? files.get(name) : undefined, b)) continue
    const n = kid(w.node, 'Snapshot'), p = name && new RegExp(`\\.${ext === 'jpg' ? 'jpe?g' : 'png'}$`, 'i').test(name) ? name : `${w.guid || crypto.randomUUID()}.${ext}`
    if (name && name !== p) files.delete(name)
    files.set(p, b); more = true
    if (n) { if (name !== p) e.text(n, p) } else e.add(w.node, ['Viewpoint', 'Snapshot', 'Index'], 'Snapshot', `<Snapshot>${esc(p)}</Snapshot>`)
  }
  // The elements that somebody added here, in a view that only selects them: theirs stay in the views that came.
  const theirs = new Set(k.base.viewpoints.flatMap((w) => w.componentGuids ?? [])), shown = new Set(i.viewpoints.filter((w) => !had.has(w.guid)).flatMap((w) => w.componentGuids ?? [])), added = i.elements.map((x) => x.g).filter((x) => !theirs.has(x) && !shown.has(x))
  const eye = i.viewpoints.find((w) => w.cameraPosition) ?? k.base.viewpoints.find((w) => w.cameraPosition), extra = t.viewpoints.find((w) => !now.has(w.guid) && !had.has(w.guid))
  const news = [...t.viewpoints.filter((w) => now.has(w.guid) && !had.has(w.guid)), ...(added.length ? [{ ...(g.look?.(added) ?? eyeOf(eye)), // The code it is told with outside (../issues/model toTopic): it is known when it comes back.
    guid: extra?.guid ?? crypto.randomUUID(), componentGuids: added }] : [])]
  const texts = new Map(news.length ? views({ ...t, viewpoints: news, comments: [] }).map((x) => [x.guid, x.text]) : []), entries: string[] = []
  for (const w of news) {
    const text = texts.get(w.guid), pic = w.snapshotBase64 ? bytesOf(w.snapshotBase64) : null; if (!text && !pic) continue
    const file = `viewpoint_${w.guid}.bcfv`, shot = pic ? `snapshot_${w.guid}.${pic.ext}` : ''
    if (text) files.set(file, strToU8(k.v === '2.0' ? to20(text) : text)); if (pic) files.set(shot, pic.b)
    const tag = k.v === '3.0' ? 'ViewPoint' : 'Viewpoints'
    entries.push(`<${tag} Guid="${esc(w.guid)}">${text ? `<Viewpoint>${file}</Viewpoint>` : ''}${pic ? `<Snapshot>${shot}</Snapshot>` : ''}</${tag}>`)
  }
  const known = new Set(k.base.comments.map((c) => c.guid)), words = t.comments.filter((c) => !known.has(c.guid)).map((c) => commentText(c, k.v, k.guid))
  const put = (box: 'Comments' | 'Viewpoints', tag: string, l: string[]): void => {
    if (!l.length) return
    more = true
    if (k.v !== '3.0') { for (const x of l) e.add(root, ROOT, tag, x); return }
    const b = kid(topic, box); if (b) for (const x of l) e.add(b, [tag], tag, x); else e.add(topic, TOPIC['3.0'], box, `<${box}>${l.join('')}</${box}>`)
  }
  put('Comments', 'Comment', words); put('Viewpoints', k.v === '3.0' ? 'ViewPoint' : 'Viewpoints', entries)
  if (e.any || more) {
    setField(e, topic, k.v, 'ModifiedDate', i.updated)
    const who = lastHand(i, known)
    // Nobody is named for what a file changed without saying who: the one it had was of another change.
    if (who !== null) setField(e, topic, k.v, 'ModifiedAuthor', who)
    // 2.x may come with none, and with a last change and no beginning a strict reader stops.
    if (!kid(topic, 'CreationDate')) setField(e, topic, k.v, 'CreationDate', i.created)
    if (!kid(topic, 'CreationAuthor')) setField(e, topic, k.v, 'CreationAuthor', i.author || AUTHOR)
  }
  return [{ p: 'markup.bcf', b: strToU8(e.any ? e.done() : s) }, ...[...files].map(([p, b]) => ({ p, b }))]
}

/** 2.0 has no lists of what is selected and what is hidden: each element says it of itself. */
const to20 = (v: string): string => v.replace(/(<VisualizationInfo)\s+Guid="[^"]*"/, '$1').replace(/(?:<Selection>([\s\S]*?)<\/Selection>\s*)?<Visibility DefaultVisibility="(true|false)"(?:\s*\/>|>([\s\S]*?)<\/Visibility>)/, (_, sel: string | undefined, all: string, exc: string | undefined) => {
  const ids = (t = ''): string[] => [...t.matchAll(/IfcGuid="([^"]*)"/g)].map((m) => m[1]), picked = new Set(ids(sel)), odd = new Set(ids(exc))
  return [...new Set([...picked, ...odd])].map((g) => `<Component IfcGuid="${g}" Selected="${picked.has(g)}" Visible="${odd.has(g) === (all === 'false')}" />`).join('')
})

