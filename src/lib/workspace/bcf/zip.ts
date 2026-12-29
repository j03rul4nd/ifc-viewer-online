// The whole file that goes out: each issue as it came, with what changed here
// over it; the ones that were born here, written by the app as always.

import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { buildBcfTextEntries, exportBcfZip } from '../../bcf'
import type { BcfTopic } from '../../../types'
import { convert, docsOf, type Doc, type Losses } from './convert'
import { timesOf } from './back'
import type { Kept, Ver, Whole } from './kept'
import { addPapers } from './papers'
import { finish, lastHand } from './born'
import { foldersOf, namedIn, onlyNamed } from './named'
import { camera30, seeing } from './eye'
import { touched, writeKept, type Going } from './out'
import { writeWhole, type List, type Lists } from './whole'
import { attrOf, kid, readXml } from './xml'

const WORD: Readonly<Record<string, List>> = { TopicStatus: 'TopicStatus', TopicType: 'TopicType', Priority: 'Priority', Labels: 'TopicLabel', AssignedTo: 'User' }

/** What an issue says that a list of the file holds. */
const wordsIn = (t: BcfTopic): Array<[List, string | undefined]> => [['TopicStatus', t.status], ['TopicType', t.topicType], ['Priority', t.priority], ...(t.labels ?? []).map((l): [List, string] => ['TopicLabel', l]), ...[t.assignedTo, t.creationAuthor, ...t.comments.map((c) => c.author)].map((u): [List, string | undefined] => ['User', u])]

export interface Files { files: Record<string, Uint8Array>; lost: Losses; /** The date each topic says it was last touched, in this file. */ at: Map<string, number> }
export function makeFiles(going: ReadonlyArray<Going & { kept?: Kept }>, wholes: readonly Whole[], v: Ver): Files {
  const lost: Losses = {}, out: Record<string, Uint8Array> = {}, by = new Map(wholes.map((w) => [w.id, w])), app = v === '3.0' ? '3.0' as const : '2.1' as const, docs = new Map<string, Doc>(), words: Lists = new Map(), used = new Set<string>()
  const three = v === '3.0', views = (g: Going) => (all: BcfTopic): Array<{ guid: string; text: string }> => { const only = seeing(all, g.look, three, lost), e = buildBcfTextEntries([only], app); return only.viewpoints.map((w, i) => ({ guid: w.guid, text: e[`${only.guid}/viewpoint_${i}.bcfv`] ?? '' })) }
  const plain = going.filter((g) => !g.kept); if (plain.length) Object.assign(out, unzipSync(exportBcfZip(plain.map((g) => seeing(g.topic, g.look, three, lost)), app)))
  for (const g of plain) { const p = `${g.topic.guid}/markup.bcf`; out[p] = finish(out[p], app, g) }
  const say = (l: List, w: string | undefined): void => { if (w?.trim()) words.set(l, [...new Set([...(words.get(l) ?? []), w.trim()])]) }
  // With one of ours the file has lists, and then they have to have the words of all of them.
  if (plain.length || (v === '3.0' && !wholes.length)) for (const g of going) for (const [l, w] of [...wordsIn(g.kept?.base ?? g.topic), ...(plain.includes(g) ? [['User', lastHand(g.issue) ?? undefined] as [List, string | undefined]] : [])]) say(l, w)
  out['bcf.version'] = v === '2.0' ? strToU8('<?xml version="1.0" encoding="UTF-8"?>\n<Version VersionId="2.0"><DetailedVersion>2.0</DetailedVersion></Version>') : strToU8(buildBcfTextEntries([], app)['bcf.version'])
  const dirs = new Set(Object.keys(out).map((p) => p.split('/')[0].toLowerCase()))
  for (const g of going) {
    if (!g.kept) continue
    const w = g.kept.whole ? by.get(g.kept.whole) : undefined; if (w) used.add(w.id)
    const its = docsOf(w); if (g.kept.v === '3.0' && v === '3.0') for (const [id, d] of its) docs.set(id, d)
    const was = convert(g.kept, v, lost, three ? docs : its, w?.files ?? []), k = three && g.kept.v !== '3.0' ? camera30(was, g.look, lost) : was
    for (const f of touched(k.base, g)) { const l = WORD[f.tag]; if (l) for (const x of Array.isArray(f.v) ? f.v : [f.v]) say(l, x) }
    if (v === '2.0' && g.issue.due && !k.base.dueDate) lost.due = (lost.due ?? 0) + 1
    let dir = k.dir; if (dirs.has(dir.toLowerCase())) dir = k.guid; dirs.add(dir.toLowerCase())
    for (const p of addPapers(writeKept(k, g, views(g)), v, g.papers ?? [], docs)) out[`${dir}/${p.p}`] = p.b
  }
  for (const g of plain) {
    if (!g.papers?.length) continue
    const dir = `${g.issue.guid}/`, mine = Object.keys(out).filter((p) => p.startsWith(dir)).map((p) => ({ p: p.slice(dir.length), b: out[p] }))
    for (const p of addPapers(mine, app, g.papers, docs)) out[dir + p.p] = p.b
  }
  // Looked at in what is already written: a document of another issue, or one that was taken off here, does not go hidden in the file.
  const named = namedIn(foldersOf(out).values()); for (const id of [...docs.keys()]) if (!named.docs.has(id.toLowerCase())) docs.delete(id)
  for (const p of writeWhole(wholes.filter((w) => used.has(w.id)).map((w) => onlyNamed(w, named)), v, words, docs, lost, plain.length > 0)) if (!(p.p in out)) out[p.p] = p.b
  const at = new Map<string, number>()
  for (const [p, b] of Object.entries(out)) if (p.toLowerCase().endsWith('/markup.bcf')) { const markup = strFromU8(b), g = attrOf(markup, kid(readXml(markup), 'Topic'), 'Guid'); if (g) at.set(g, timesOf({ markup, v }).at) }
  return { files: out, lost, at }
}
export function makeZip(...a: Parameters<typeof makeFiles>): Omit<Files, 'files'> & { zip: Uint8Array } { const { files, ...rest } = makeFiles(...a); return { zip: zipSync(files, { level: 6 }), ...rest } }
