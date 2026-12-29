// Some files of a BCF that came do not go as they came: another one goes in the
// same place, maybe with another ending in its name, or none. The lines that
// name them say so; everything around stays as it is.

import { strFromU8, strToU8 } from 'fflate'
import type { Kept, Piece, Whole } from './kept'
import { viewsIn } from './kept'
import { attrOf, Edits, kid, kids, readXml, textOf, type Node } from './xml'

/** By the file as it was. Null: nothing goes in its place. */
export type Instead = ReadonlyMap<Piece, Piece | null>

const near = (p: string): string => p.replace(/^\.\//, '').toLowerCase(), far = (p: string): string => p.replace(/^(\.\.?\/)+/, '').toLowerCase()
const put = (l: readonly Piece[], by: Instead): Piece[] => l.flatMap((f) => { const x = by.get(f); return x === undefined ? [f] : x ? [x] : [] })

/** `beside`: the files that are not of any issue. `docs`: the documents of a 3.0 that do not go. */
export function insteadIn(k: Kept, by: Instead, beside: readonly Piece[] = [], docs: ReadonlySet<string> = new Set()): Kept {
  const new0 = (l: readonly Piece[]): Map<string, Piece | null> => new Map(l.flatMap((f) => { const x = by.get(f); return x === undefined || x?.p === f.p ? [] : [[f.p.toLowerCase(), x]] })), own = new0(k.files), out = new0(beside), here = new Set(k.files.map((f) => f.p.toLowerCase()))
  const files = put(k.files, by); if (!own.size && !out.size && !docs.size) return { ...k, files }
  const s = k.markup, root = readXml(s)!, t = kid(root, 'Topic')!, e = new Edits(s)
  /** Its new name, null when it does not go, undefined when nothing changes. */
  const now = (to: string): string | null | undefined => { const o = here.has(near(to)), x = o ? own.get(near(to)) : out.get(far(to)); return x === undefined ? undefined : x && (o ? x.p : `${/^(\.\.?\/)*/.exec(to)![0]}${x.p}`) }
  const box = kid(t, 'DocumentReferences'), three = k.v === '3.0', refs = three ? kids(box, 'DocumentReference') : kids(t, k.v === '2.0' ? 'DocumentReferences' : 'DocumentReference'), off = new Set<Node>()
  for (const n of refs) {
    if (three) { if (docs.has(textOf(s, kid(n, 'DocumentGuid')))) off.add(n); continue }
    const at = kid(n, 'ReferencedDocument'), x = at && !['true', '1'].includes(attrOf(s, n, 'isExternal')) ? now(textOf(s, at)) : undefined; if (x === null) off.add(n); else if (x && at) e.text(at, x)
  }
  if (three && box && off.size && off.size === refs.length) e.drop(box); else for (const n of off) e.drop(n)
  for (const w of viewsIn(s, k.v)) { const n = kid(w.node, 'Snapshot'), x = n && now(w.picture); if (x === null) e.drop(n!); else if (x) e.text(n!, x) }
  const snippet = kid(t, 'BimSnippet'), to = kid(snippet, 'Reference'), x = to ? now(textOf(s, to)) : undefined; if (x === null) e.drop(snippet!); else if (x) e.text(to!, x)
  return { ...k, markup: e.any ? e.done() : s, files: files.map((f) => (/\.bcfv$/i.test(f.p) ? bitmapsOf(f, now) : f)) }
}
/** A picture stuck in the space of a view: with no file there is no picture. */
function bitmapsOf(f: Piece, now: (to: string) => string | null | undefined): Piece {
  const s = strFromU8(f.b), root = readXml(s), box = kid(root, 'Bitmaps'), l = [...kids(root, 'Bitmap'), ...kids(box, 'Bitmap')], e = new Edits(s), off: Node[] = []
  for (const n of l) { const at = kid(n, 'Reference'), x = at && now(textOf(s, at)); if (x === null) off.push(n); else if (x) { e.text(at!, x); const kind = kid(n, 'Format') ?? kid(n, 'Bitmap'); if (kind) e.text(kind, kind.tag === 'Format' ? 'jpg' : 'JPG') } }
  if (box && off.length && off.length === l.length) e.drop(box); else for (const n of off) e.drop(n)
  return e.any ? { p: f.p, b: strToU8(e.done()) } : f
}

/** The files of a whole BCF. In a 3.0 a document is called by its code, and its name is in the list. `names`: what each code is called now. */
export function insteadOf(w: Whole, by: Instead, names: ReadonlyMap<string, string> = new Map()): Whole {
  const gone = new Set(w.files.flatMap((f) => (by.get(f) === null && /^documents\//i.test(f.p) ? [f.p.slice(10).toLowerCase()] : []))), files = put(w.files, by); if (!gone.size && !names.size) return { ...w, files }
  return { ...w, files: files.map((f) => {
    if (f.p.toLowerCase() !== 'documents.xml') return f
    const s = strFromU8(f.b), root = readXml(s), box = kid(root, 'Documents'), l = kids(box, 'Document'), off = l.filter((n) => gone.has(attrOf(s, n, 'Guid').toLowerCase())), e = new Edits(s)
    if (box && off.length && off.length === l.length) e.drop(box); else for (const n of l) { const name = names.get(attrOf(s, n, 'Guid')), at = kid(n, 'Filename'); if (off.includes(n)) e.drop(n); else if (name && at) e.text(at, name) }
    return e.any ? { p: f.p, b: strToU8(e.done()) } : f
  }) }
}
