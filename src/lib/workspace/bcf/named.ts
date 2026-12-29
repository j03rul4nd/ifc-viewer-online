// A BCF carries only what its own issues refer to. In a 3.0 the documents of all
// the issues are together, and in any version there may be files beside the
// folders: what no issue of this file names is of others, and it does not go.

import { strFromU8, strToU8 } from 'fflate'
import type { Piece, Whole } from './kept'
import { attrOf, Edits, kid, kids, outer, readXml, textOf, type Node } from './xml'

/** `docs`: codes of a 3.0. `files`: names of what is beside the folders. All in small letters: programs mix them. */
export interface Named { docs: Set<string>; files: Set<string> }

const up = (p: string): string => p.replace(/^(\.\.?\/)+/, '').toLowerCase()
/** `folders`: the files of each issue, with its `markup.bcf` among them. */
export function namedIn(folders: Iterable<readonly Piece[]>): Named {
  const out: Named = { docs: new Set(), files: new Set() }
  for (const l of folders) {
    const own = new Set(l.map((f) => f.p.toLowerCase()))
    for (const f of l) {
      if (!/\.bcfv?$/i.test(f.p)) continue
      const s = strFromU8(f.b), go = (n: Node): void => {
        if (n.tag === 'DocumentGuid') out.docs.add(textOf(s, n).toLowerCase())
        else if ((n.tag === 'ReferencedDocument' || n.tag === 'Reference') && !n.kids.length) { const to = textOf(s, n); if (/^\.\.\//.test(to) || !own.has(up(to))) out.files.add(up(to)) }
        n.kids.forEach(go)
      }, root = readXml(s); if (root) go(root)
    }
  }
  return out
}

/** What says how the file is written, and is not a document of anybody. */
const FRAME = /^[^/]+\.(bcfp|xml|xsd)$/i
const codeIn = (p: string): string | null => (/^documents\//i.test(p) ? p.slice(10).toLowerCase() : null)
const goes = (p: string, n: Named): boolean => { const id = codeIn(p); return (id !== null && n.docs.has(id)) || n.files.has(p.toLowerCase()) || FRAME.test(p) }

/** The whole file with only what is named: not even the name of another document stays in its list. */
export function onlyNamed(w: Whole, n: Named): Whole {
  const files = w.files.filter((f) => goes(f.p, n)).flatMap((f): Piece[] => {
    if (f.p.toLowerCase() !== 'documents.xml') return [f]
    const s = strFromU8(f.b), box = kid(readXml(s), 'Documents'), l = kids(box, 'Document'), off = l.filter((d) => !n.docs.has(attrOf(s, d, 'Guid').toLowerCase())); if (!off.length) return [f]
    if (off.length === l.length) return []
    const e = new Edits(s); for (const d of off) e.drop(d); return [{ p: f.p, b: strToU8(e.done()) }]
  })
  return files.length === w.files.length && files.every((f, i) => f === w.files[i]) ? w : { ...w, files }
}
/** The same file kept twice, each time with the documents of some of its issues: all of them. */
export function joinWhole(a: Whole, b: Whole): Whole {
  const has = new Set(a.files.map((f) => f.p.toLowerCase())), more = b.files.filter((f) => !has.has(f.p.toLowerCase())); if (!more.length) return a
  const text = (w: Whole): string => { const f = w.files.find((x) => x.p.toLowerCase() === 'documents.xml'); return f ? strFromU8(f.b) : '' }, s = text(a), t = text(b), box = kid(readXml(s), 'Documents'), mine = new Set(kids(box, 'Document').map((d) => attrOf(s, d, 'Guid').toLowerCase()))
  const e = new Edits(s); if (box) for (const d of kids(kid(readXml(t), 'Documents'), 'Document')) if (!mine.has(attrOf(t, d, 'Guid').toLowerCase())) e.add(box, ['Document'], 'Document', outer(t, d))
  return { ...a, files: [...a.files.map((f) => (e.any && f.p.toLowerCase() === 'documents.xml' ? { p: f.p, b: strToU8(e.done()) } : f)), ...more] }
}
/** The ones that no issue names, by the name that a person would know. */
export function namedByNobody(w: Whole, n: Named): string[] {
  const list = w.files.find((f) => f.p.toLowerCase() === 'documents.xml'), s = list ? strFromU8(list.b) : '', names = new Map(kids(kid(readXml(s), 'Documents'), 'Document').map((d) => [attrOf(s, d, 'Guid').toLowerCase(), textOf(s, kid(d, 'Filename'))]))
  return w.files.filter((f) => !goes(f.p, n)).map((f) => names.get(codeIn(f.p) ?? '') || f.p.slice(f.p.lastIndexOf('/') + 1))
}

/** The files of each issue, by its folder. */
export function foldersOf(files: Readonly<Record<string, Uint8Array>>): Map<string, Piece[]> {
  const out = new Map<string, Piece[]>(), of = (p: string): string => p.slice(0, p.indexOf('/'))
  for (const p of Object.keys(files)) if (/^[^/]+\/markup\.bcf$/i.test(p)) out.set(of(p), [])
  for (const [p, b] of Object.entries(files)) out.get(of(p))?.push({ p: p.slice(p.indexOf('/') + 1), b })
  return out
}
