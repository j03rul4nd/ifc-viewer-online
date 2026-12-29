// A topic of a BCF kept as it came: its text, the files of its folder, and the
// fields as they were read. What is not understood goes out again because
// nobody rewrites it, and not because each new field was remembered here.

import { strFromU8 } from 'fflate'
import type { BcfTopic } from '../../../types'
import { attrOf, kid, kids, readXml, textOf } from './xml'

export type Ver = '2.0' | '2.1' | '3.0'
export interface Piece { /** Its name inside the folder of the topic, or inside the file. */ p: string; b: Uint8Array }
export interface Kept {
  guid: string; v: Ver
  /** The folder it was in: some programs do not call it as the topic. */
  dir: string
  /** Its `markup.bcf` as it came. */
  markup: string
  files: Piece[]
  /** What did not fit in what is kept of one issue: it is named, and it does not go out. */
  left: Array<{ p: string; size: number }>
  /** The fields as they were read, without the pictures: what is different now was changed here. */
  base: BcfTopic
  /** What is of the whole file it came in (Whole.id). */
  whole?: string
}
/** `project.bcfp`, the lists of kinds and people, the documents: of a file and not of one topic. */
/** Of the file, once for all its issues. */
export interface Whole { id: string; v: Ver; files: Piece[]; left: Array<{ p: string; size: number }> }

export const MOST = 5 * 1024 * 1024, MOST_WHOLE = 20 * 1024 * 1024

/** A name that stays inside its folder. What says another thing is not written anywhere. */
export const safe = (p: string): boolean => !!p && p.length < 400 && !/^[/\\]|^[a-z]:|[\u0000-\u001f\\]/i.test(p) && p.split('/').every((x) => x !== '..' && x !== '.' && x !== '')
export const verOf = (s: string): Ver => (s.startsWith('3') ? '3.0' : s.startsWith('2.0') || s.startsWith('1') ? '2.0' : '2.1')

/** With no `bcf.version` the text of the topics says which one it is: only the 2.0 has a state in each comment, and only the 3.0 its comments inside. */
export function guessVer(markup: string): Ver {
  const root = readXml(markup), t = kid(root, 'Topic')
  if (kid(t, 'Comments') || kid(t, 'Viewpoints')) return '3.0'
  return kids(root, 'Comment').some((c) => kid(c, 'Status') || kid(c, 'VerbalStatus') || kid(c, 'Topic')) || kid(t, 'DocumentReferences') || kid(t, 'RelatedTopics') ? '2.0' : '2.1'
}

/** The views that a markup lists: its element, its code and the files it names. */
export function viewsIn(s: string, v: Ver): Array<{ guid: string; file: string; picture: string; node: import('./xml').Node }> {
  const root = readXml(s), l = v === '3.0' ? kids(kid(kid(root, 'Topic'), 'Viewpoints'), 'ViewPoint') : kids(root, 'Viewpoints')
  return l.map((node) => ({ guid: attrOf(s, node, 'Guid'), file: textOf(s, kid(node, 'Viewpoint')), picture: textOf(s, kid(node, 'Snapshot')), node }))
}

/** First what makes the issue what it is, then the rest while it fits. */
function fit(l: Piece[], most: number, first: (p: string) => boolean): { files: Piece[]; left: Whole['left'] } {
  let n = 0; const files: Piece[] = [], left: Whole['left'] = []
  for (const x of [...l.filter((f) => first(f.p)), ...l.filter((f) => !first(f.p)).sort((a, b) => a.b.length - b.b.length)]) {
    if (!first(x.p) && n + x.b.length > most) { left.push({ p: x.p, size: x.b.length }); continue }
    if (!first(x.p)) n += x.b.length; files.push(x)
  }
  return { files, left }
}

/** `print`: the name of what belongs to the whole file, by what it says. */
export async function keepOf(zip: Readonly<Record<string, Uint8Array>>, topics: readonly BcfTopic[], print: (b: Uint8Array) => Promise<string>): Promise<{ kept: Kept[]; whole: Whole | null }> {
  const said = Object.keys(zip).find((k) => k.toLowerCase() === 'bcf.version'), text = said ? strFromU8(zip[said]) : '', root = readXml(text), named = root ? attrOf(text, root, 'VersionId') : ''
  const folders = new Map<string, Piece[]>(), rest: Piece[] = [], by = new Map(topics.map((t) => [t.guid, t]))
  for (const [path, b] of Object.entries(zip)) {
    if (path.endsWith('/') || path === said || !safe(path)) continue
    const cut = path.indexOf('/'), dir = cut < 0 ? '' : path.slice(0, cut)
    // The documents of 3.0 are in a folder of their own and belong to all of them.
    if (!dir || dir.toLowerCase() === 'documents') rest.push({ p: path, b }); else { const l = folders.get(dir); if (l) l.push({ p: path.slice(cut + 1), b }); else folders.set(dir, [{ p: path.slice(cut + 1), b }]) }
  }
  const kept: Kept[] = []
  for (const [dir, l] of folders) {
    const m = l.find((f) => f.p.toLowerCase().endsWith('markup.bcf')); if (!m) { rest.push(...l.map((f) => ({ p: `${dir}/${f.p}`, b: f.b }))); continue }
    const markup = strFromU8(m.b), x = readXml(markup), topic = kid(x, 'Topic'), guid = attrOf(markup, topic, 'Guid') || dir, base = by.get(guid)
    // One that is not well closed cannot be changed in one place: it is written again from what was understood.
    if (!topic || !base) continue
    const v = named ? verOf(named) : guessVer(markup), views = viewsIn(markup, v), main = new Set(views.flatMap((w) => [w.file, w.picture]).filter(Boolean).map((s) => s.toLowerCase()))
    const f = fit(l.filter((q) => q !== m), MOST, (p) => main.has(p.toLowerCase()) || /\.bcfv$/i.test(p))
    kept.push({ guid, v, dir, markup, ...f, base: { ...base, viewpoints: base.viewpoints.map(({ snapshotBase64: _, ...w }) => w) } })
  }
  if (!rest.length || !kept.length) return { kept, whole: null }
  rest.sort((a, b) => (a.p < b.p ? -1 : 1))
  const f = fit(rest, MOST_WHOLE, (p) => /\.(bcfp|xml|xsd)$/i.test(p) && !p.includes('/')), all = new Uint8Array(f.files.reduce((n, x) => n + x.p.length * 2 + 9 + x.b.length, 0)); let at = 0
  for (const x of f.files) { for (const c of `${x.p}|${x.b.length}|`) { all[at++] = c.charCodeAt(0) & 255 } all.set(x.b, at); at += x.b.length }
  const id = await print(all.subarray(0, at)), whole: Whole = { id, v: kept[0].v, ...f }
  return { kept: kept.map((k) => ({ ...k, whole: id })), whole }
}
