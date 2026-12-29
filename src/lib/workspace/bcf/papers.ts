// The documents of an issue in its BCF: the ones that came inside it, and the
// ones that somebody attached here. 2.0 and 2.1 keep them in the folder of the
// issue; 3.0 keeps them once for the whole file, and each issue names them.

import { strFromU8, strToU8 } from 'fflate'
import { docsOf, type Doc } from './convert'
import { foldersOf } from './named'
import { viewsIn, type Kept, type Piece, type Ver, type Whole } from './kept'
import { setField, TOPIC } from './out'
import { attrOf, Edits, esc, kid, kids, readXml, textOf, type Node } from './xml'

/** `id`: the print of its bytes. `of`: the file here it is a copy of. `at` and `by`: when it was attached and by whom. */
export interface Paper { id: string; of?: string; name: string; b: Uint8Array; at?: string; by?: string; /** It came in the place of this one, that is still attached here: it is asked. */ instead?: { id: string; name: string } }
/** What is asked of it. */
export const paperKey = (id: string): string => `document:${id}`
/** One that is in the file. `ref`: its place in the list of the issue, and `guid` its code there. `doc`: its code in a 3.0. `file`: its name in the folder of the issue. */
export interface Inside { ref: number; guid: string; name: string; b: Uint8Array; doc?: string; file?: string }

const base = (p: string): string => p.slice(p.replace(/\\/g, '/').lastIndexOf('/') + 1)
const refsOf = (t: Node | undefined, v: Ver): Node[] => (v === '3.0' ? kids(kid(t, 'DocumentReferences'), 'DocumentReference') : kids(t, v === '2.0' ? 'DocumentReferences' : 'DocumentReference'))

/** Only what is in the file: an address outside is not opened by anybody but the person who reads it. */
export function papersIn(k: Pick<Kept, 'markup' | 'v' | 'files'>, whole: Whole | null | undefined): Inside[] {
  const s = k.markup, t = kid(readXml(s), 'Topic'), docs = k.v === '3.0' ? new Map([...docsOf(whole)].map(([id, d]) => [id.toLowerCase(), d])) : null
  return refsOf(t, k.v).flatMap((n, ref): Inside[] => {
    if (docs) { const id = textOf(s, kid(n, 'DocumentGuid')), d = docs.get(id.toLowerCase()); return d ? [{ ref, guid: attrOf(s, n, 'Guid'), name: base(d.name) || id, b: d.b, doc: id }] : [] }
    const to = textOf(s, kid(n, 'ReferencedDocument')); if (!to || ['true', '1'].includes(attrOf(s, n, 'isExternal')) || /^[a-z][a-z\d+.-]+:/i.test(to)) return []
    const near = to.replace(/^\.\//, '').toLowerCase(), own = k.files.find((f) => f.p.toLowerCase() === near), f = own ?? whole?.files.find((x) => x.p.toLowerCase() === to.replace(/^(\.\.?\/)+/, '').toLowerCase())
    return f ? [{ ref, guid: attrOf(s, n, 'Guid'), name: base(to), b: f.b, ...(own ? { file: own.p } : {}) }] : []
  })
}

/** Without the ones that somebody took off here: they do not go out again. */
export function withoutPapers(k: Kept, off: readonly Inside[]): Kept {
  if (!off.length) return k
  const s = k.markup, t = kid(readXml(s), 'Topic')!, all = refsOf(t, k.v), e = new Edits(s), gone = new Set(off.map((x) => x.ref))
  if (k.v === '3.0' && all.every((_, i) => gone.has(i))) e.drop(kid(t, 'DocumentReferences')!); else all.forEach((n, i) => { if (gone.has(i)) e.drop(n) })
  // Two lines of one issue may name the same file of the folder, and a view may show it as its picture.
  const still = new Set([...viewsIn(s, k.v).flatMap((w) => [w.file.toLowerCase(), w.picture.toLowerCase()]), ...all.flatMap((n, i) => (gone.has(i) ? [] : [textOf(s, kid(n, 'ReferencedDocument')).replace(/^\.\//, '').toLowerCase()]))]), files = new Set(off.flatMap((x) => (x.file && !still.has(x.file.toLowerCase()) ? [x.file] : [])))
  return { ...k, markup: e.done(), files: k.files.filter((f) => !files.has(f.p)) }
}

/** The same file has always the same code: who gets it twice sees one. */
export function codeOf(print: string, of = ''): string {
  const a = print.padEnd(32, '0').slice(0, 32), b = of.replace(/[^\da-f]/gi, '').padEnd(32, '0').slice(0, 32)
  const x = Array.from(a, (c, i) => ((parseInt(c, 16) || 0) ^ (parseInt(b[i], 16) || 0)).toString(16)); x[12] = '4'; x[16] = '89ab'[parseInt(x[16], 16) & 3]
  return [8, 4, 4, 4, 12].reduce<{ at: number; l: string[] }>((r, n) => ({ at: r.at + n, l: [...r.l, x.slice(r.at, r.at + n).join('')] }), { at: 0, l: [] }).l.join('-')
}

const alike = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i])
/** Names them in the text of an issue that is already written. The ones that are in it already are not written twice. */
export function addPapers(files: readonly Piece[], v: Ver, papers: readonly Paper[], docs: Map<string, Doc>): Piece[] {
  const m = files.find((f) => f.p.toLowerCase() === 'markup.bcf'); if (!m || !papers.length) return [...files]
  const s = strFromU8(m.b), t = kid(readXml(s), 'Topic'); if (!t) return [...files]
  const e = new Edits(s), topic = attrOf(s, t, 'Guid'), rest = files.filter((f) => f !== m), named = refsOf(t, v).map((n) => textOf(s, kid(n, v === '3.0' ? 'DocumentGuid' : 'ReferencedDocument')))
  const had = named.flatMap((x) => { const b = v === '3.0' ? docs.get(x)?.b : rest.find((f) => f.p.toLowerCase() === x.toLowerCase())?.b; return b ? [b] : [] }), news = papers.filter((p, i) => !had.some((b) => alike(b, p.b)) && papers.findIndex((q) => q.id === p.id) === i)
  if (!news.length) return [...files]
  // Somebody outside may have put another file under a code of ours: two things never have the same one.
  const codes = new Set(refsOf(t, v).map((n) => attrOf(s, n, 'Guid').toLowerCase())), free = (l: readonly string[], taken: (c: string) => boolean): string => l.find((c) => !taken(c)) ?? crypto.randomUUID()
  const lines = news.map((p) => {
    const guid = free([codeOf(p.of ?? p.id, topic), codeOf(p.id, topic)], (c) => codes.has(c)); codes.add(guid)
    if (v === '3.0') { const same = [...docs].find(([, d]) => alike(d.b, p.b))?.[0] ?? free([codeOf(p.of ?? p.id), codeOf(p.id)], (c) => docs.has(c)); if (!docs.has(same)) docs.set(same, { name: p.name, about: '', b: p.b }); return `<DocumentReference Guid="${guid}"><DocumentGuid>${esc(same)}</DocumentGuid></DocumentReference>` }
    const own = base(p.name).replace(/[<>:"|?*\u0000-\u001f]/g, '_') || p.id.slice(0, 8), taken = rest.some((f) => f.p.toLowerCase() === own.toLowerCase()) || /^(markup\.bcf|\.+)$/i.test(own) || /\.bcfv$/i.test(own), file = taken ? `${p.id.slice(0, 8)}-${own.replace(/\.bcfv$/i, '.bcfv_')}` : own
    rest.push({ p: file, b: p.b })
    const tag = v === '2.0' ? 'DocumentReferences' : 'DocumentReference'
    return `<${tag} Guid="${guid}" isExternal="false"><ReferencedDocument>${esc(file)}</ReferencedDocument></${tag}>`
  })
  const box = v === '3.0' ? kid(t, 'DocumentReferences') : undefined
  if (box) for (const x of lines) e.add(box, ['DocumentReference'], 'DocumentReference', x); else if (v === '3.0') e.add(t, TOPIC[v], 'DocumentReferences', `<DocumentReferences>${lines.join('')}</DocumentReferences>`); else for (const x of lines) e.add(t, TOPIC[v], v === '2.0' ? 'DocumentReferences' : 'DocumentReference', x)
  // An issue with one more document changed that day: other programs look at the date to know it.
  const last = news.reduce<Paper | null>((a, p) => (p.at && (!a?.at || a.at < p.at) ? p : a), null), was = textOf(s, kid(t, 'ModifiedDate')) || textOf(s, kid(t, 'CreationDate'))
  if (last?.at && !(Date.parse(was) >= Date.parse(last.at))) { setField(e, t, v, 'ModifiedDate', last.at); if (last.by?.trim()) setField(e, t, v, 'ModifiedAuthor', last.by) }
  return [{ p: m.p, b: strToU8(e.done()) }, ...rest]
}

/** What a finished file has of documents, opened and counted: in 2.x each issue has its own, and in 3.0 they are once for all. */
export function countPapers(files: Readonly<Record<string, Uint8Array>>, v: Ver): { n: number; bytes: number } {
  if (v === '3.0') { const l = Object.entries(files).flatMap(([p, b]) => (/^documents\//i.test(p) ? [b] : [])); return { n: l.length, bytes: l.reduce((n, b) => n + b.length, 0) } }
  const dirs = foldersOf(files), beside: Whole = { id: '', v, left: [], files: Object.entries(files).flatMap(([p, b]) => (dirs.has(p.slice(0, p.indexOf('/'))) ? [] : [{ p, b }])) }, seen = new Map<string, Uint8Array>()
  for (const [dir, its] of dirs) for (const x of papersIn({ markup: strFromU8(its.find((f) => f.p.toLowerCase() === 'markup.bcf')!.b), v, files: its }, beside)) seen.set(x.file ? `${dir}/${x.file}` : beside.files.find((f) => f.b === x.b)!.p, x.b)
  const l = [...seen.values()]
  return { n: l.length, bytes: l.reduce((n, b) => n + b.length, 0) }
}
