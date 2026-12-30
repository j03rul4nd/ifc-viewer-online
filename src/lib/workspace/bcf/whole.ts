// What a BCF says once for the whole file: the project, the lists of kinds,
// statuses and people, the documents. One export may have issues of several
// files, and of several versions: their lists are added up.

import { strFromU8, strToU8 } from 'fflate'
import { docsOf, type Doc, type Losses } from './convert'
import type { Piece, Ver, Whole } from './kept'
import { attrOf, attrsText, esc, inner, kid, kids, readXml, textOf, type Node } from './xml'

/** The box and the word of each list in 3.0, and what 2.x calls it. */
const LISTS = [['TopicTypes', 'TopicType', 'TopicType'], ['TopicStatuses', 'TopicStatus', 'TopicStatus'], ['Priorities', 'Priority', 'Priority'], ['TopicLabels', 'TopicLabel', 'TopicLabel'], ['Users', 'User', 'UserIdType'], ['SnippetTypes', 'SnippetType', 'SnippetType'], ['Stages', 'Stage', 'Stage']] as const
export type List = (typeof LISTS)[number][1]
export type Lists = Map<List, string[]>

const fileOf = (w: Whole, p: string): Piece | undefined => w.files.find((f) => f.p.toLowerCase() === p)
const xmlOf = (f: Piece | undefined): { s: string; root: Node } | null => { if (!f) return null; const s = strFromU8(f.b), root = readXml(s); return root ? { s, root } : null }
/** A 2.x names the file of its lists; the official ones call it extensions.xsd. */
function schemaOf(w: Whole): Piece | undefined { const p = xmlOf(fileOf(w, 'project.bcfp')), named = p ? textOf(p.s, kid(p.root, 'ExtensionSchema')).toLowerCase() : ''; return (named && !named.includes('/') ? fileOf(w, named) : undefined) ?? fileOf(w, 'extensions.xsd') }

export function listsOf(w: Whole): Lists {
  const out: Lists = new Map(), put = (k: List, v: string): void => { if (!v) return; const l = out.get(k); if (!l) out.set(k, [v]); else if (!l.includes(v)) l.push(v) }
  const x = w.v === '3.0' ? xmlOf(fileOf(w, 'extensions.xml')) : null
  if (x) for (const [box, word] of LISTS) for (const b of kids(x.root, box)) for (const n of kids(b, word)) put(word, textOf(x.s, n))
  const old = w.v === '3.0' ? null : xmlOf(schemaOf(w))
  if (old) { const go = (n: Node): void => { if (n.tag === 'simpleType') { const l = LISTS.find((q) => q[2] === attrOf(old.s, n, 'name')); if (l) for (const e of kids(kid(n, 'restriction'), 'enumeration')) put(l[1], attrOf(old.s, e, 'value')) } else n.kids.forEach(go) }; go(old.root) }
  return out
}

const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n'
const list30 = (l: Lists): string => `${HEAD}<Extensions>${LISTS.map(([box, word]) => `\n  <${box}>${(l.get(word) ?? []).map((v) => `\n    <${word}>${esc(v)}</${word}>`).join('')}\n  </${box}>`).join('')}\n</Extensions>`
const list21 = (l: Lists): string => `${HEAD}<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">\n  <xs:redefine schemaLocation="markup.xsd">${LISTS.filter(([, w]) => l.get(w)?.length).map(([, w, old]) => `\n    <xs:simpleType name="${old}">\n      <xs:restriction base="${old}">${l.get(w)!.map((v) => `\n        <xs:enumeration value="${esc(v)}"/>`).join('')}\n      </xs:restriction>\n    </xs:simpleType>`).join('')}\n  </xs:redefine>\n</xs:schema>`

/** `words`: the ones that the issues say now because somebody changed them here; where there is a list, they have to be in it. `make`: where there is none, it is made. `docs`: the documents that go in a 3.0. */
export function writeWhole(all: readonly Whole[], v: Ver, words: Lists, docs: ReadonlyMap<string, Doc>, lost: Losses, make = false): Piece[] {
  const lists: Lists = new Map(), each = all.map(listsOf)
  for (const l of each) for (const [k, ws] of l) lists.set(k, [...new Set([...(lists.get(k) ?? []), ...ws])])
  let more = false; for (const [k, ws] of words) { const has = lists.get(k) ?? (make || (v === '3.0' && !all.length) ? [] : undefined); if (!has) continue; const news = ws.filter((w) => w && !has.includes(w)); if (news.length) { lists.set(k, [...has, ...news]); more = true } }
  const one = all.length === 1 && all[0].v === v ? all[0] : null, had = one ? docsOf(one) : new Map<string, Doc>(), sameDocs = !!one && docs.size === had.size && [...docs.keys()].every((k) => had.has(k))
  const out = new Map<string, Piece>(), put = (p: Piece): void => { const k = p.p.toLowerCase(), was = out.get(k); if (!was) out.set(k, p); else if (was.b.length !== p.b.length || was.b.some((x, i) => x !== p.b[i])) lost.folder = (lost.folder ?? 0) + 1 }
  const OWN = /^(project\.bcfp|extensions\.(xml|xsd)|documents\.xml|documents\/.*)$/i
  // One file, going back as it came: as it came. With other documents, only their list is written again.
  const ownDocs = (p: string): boolean => /^documents(\.xml$|\/)/i.test(p)
  if (one) for (const f of one.files) if (!more && (sameDocs || !ownDocs(f.p)) || !OWN.test(f.p)) put(f)
  if (one && !more && sameDocs) return [...out.values()]
  if (!one) for (const w of all) { const own = schemaOf(w)?.p.toLowerCase(); for (const f of w.files) if (!OWN.test(f.p) && f.p.toLowerCase() !== own && !/\.xsd$/i.test(f.p)) put(f) }
  const putDocs = (): void => {
    if (!docs.size) return
    put({ p: 'documents.xml', b: strToU8(`${HEAD}<DocumentInfo><Documents>${[...docs].map(([id, d]) => `<Document Guid="${esc(id)}"><Filename>${esc(d.name)}</Filename>${d.about ? `<Description>${esc(d.about)}</Description>` : ''}</Document>`).join('')}</Documents></DocumentInfo>`) })
    for (const [id, d] of docs) put({ p: `documents/${id}`, b: d.b })
  }
  const projects = new Map<string, string>(), names = new Set<string>()
  for (const w of all) { const x = xmlOf(fileOf(w, 'project.bcfp')), n = kid(x?.root, 'Project'); if (x && n) names.add(textOf(x.s, kid(n, 'Name')) || attrOf(x.s, n, 'ProjectId')); if (x && n && attrOf(x.s, n, 'ProjectId')) { const name = kid(n, 'Name'); projects.set(attrOf(x.s, n, 'ProjectId'), `<Project${attrsText(x.s, n)}>${name && textOf(x.s, name) ? `<Name>${inner(x.s, name)}</Name>` : ''}</Project>`) } }
  // Issues of two projects in one file: a BCF says only one, and choosing for them would be false.
  const project = projects.size === 1 ? [...projects.values()][0] : '', any = [...lists.values()].some((l) => l.length); names.delete('')
  if (!project && names.size) lost.project = names.size
  if (v === '3.0') {
    if (one && !more) { if (!out.has('extensions.xml')) put({ p: 'extensions.xml', b: strToU8(list30(lists)) }); putDocs(); return [...out.values()] }
    if (project) put({ p: 'project.bcfp', b: strToU8(`${HEAD}<ProjectInfo>${project}</ProjectInfo>`) })
    // 3.0 asks for this file always, with lists or without them.
    put({ p: 'extensions.xml', b: strToU8(list30(lists)) })
    putDocs()
  } else if (project || any) {
    put({ p: 'project.bcfp', b: strToU8(`${HEAD}<ProjectExtension>${project}<ExtensionSchema>${any ? 'extensions.xsd' : ''}</ExtensionSchema></ProjectExtension>`) })
    if (any) put({ p: 'extensions.xsd', b: strToU8(list21(lists)) })
  }
  return [...out.values()]
}
