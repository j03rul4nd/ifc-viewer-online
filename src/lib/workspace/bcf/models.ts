// A BCF of several files comes in: which of its models are here, by their name
// and by the GlobalIds of their pieces, which are not, and what cannot be told.
// Nothing is guessed: a piece that is in two models is asked. Pure.
// docs/SEVERAL_AT_ONCE.md, B.

import type { BcfTopic } from '../../../types'
import { officialStreams } from '../projects/lines'
import { streamOf, type Delivery, type Project } from '../projects/model'
import type { Element } from '../issues/model'
import type { Kept } from './kept'
import { attrOf, kid, kids, readXml, textOf } from './xml'

export interface NamedFile { name: string; gid: string }
const base = (s: string): string => s.slice(Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\')) + 1).trim(), same = (a: string, b: string): boolean => base(a).toLowerCase() === base(b).toLowerCase()
/** The IFC files that an issue says it is of. */
export function filesNamed(markup: string): NamedFile[] {
  const h = kid(readXml(markup), 'Header')
  return [...kids(h, 'File'), ...kids(kid(h, 'Files'), 'File')].flatMap((f) => { const name = base(textOf(markup, kid(f, 'Filename'))), gid = attrOf(markup, f, 'IfcProject'); return name || gid ? [{ name, gid }] : [] })
}

export interface Away { file: string; /** Issues whose pieces are all missing, and the ones that miss some. */ whole: string[]; part: Array<{ title: string; ids: string[] }> }
/** `hint`: the file of the BCF is only one of them. It is said, and not chosen. */
export interface Twice { key: string; streams: string[]; ids: string[]; hint?: string }
export interface Sorted {
  /** The chains that have each piece. */
  in: ReadonlyMap<string, readonly string[]>
  /** Of the ones that are here with another name. */
  renamed: Array<{ file: string; d: Delivery }>
  away: Away[]
  twice: Twice[]
  /** What is known of a piece, by chain. */
  of: (g: string, stream: string) => Element | undefined
}
/** What a version has, by GlobalId. Null: it is not kept in this browser. */
export type ReadPieces = (deliveryId: string) => Promise<ReadonlyMap<string, Pick<Element, 'n' | 'c'>> | null>

export async function sortOut(p: Project, topics: readonly BcfTopic[], kept: readonly Pick<Kept, 'guid' | 'markup'>[], read: ReadPieces): Promise<Sorted> {
  const its = topics.map((t) => ({ t, ids: [...new Set(t.viewpoints.flatMap((v) => v.componentGuids ?? []))], files: filesNamed(kept.find((k) => k.guid === t.guid)?.markup ?? '') }))
  const chains = officialStreams(p).map((s) => ({ s, l: p.deliveries.filter((d) => streamOf(d) === s).reverse() })), left = new Set(its.flatMap((x) => x.ids)), found = new Map<string, Map<string, { d: Delivery; e: Element }>>()
  const look = async (s: string, d: Delivery | undefined): Promise<void> => { const have = d && await read(d.id); if (have) for (const g of left) { const e = have.get(g); if (!e) continue; const m = found.get(g) ?? new Map<string, { d: Delivery; e: Element }>(); if (!m.has(s)) m.set(s, { d: d!, e: { g, ...e, m: s } }); found.set(g, m) } }
  // The versions of now, all of them: that is how one that is in two is seen. The ones before, only for what is in none.
  for (const { s, l } of chains) await look(s, l[0])
  for (const g of found.keys()) left.delete(g)
  for (let k = 1; left.size && chains.some((c) => c.l[k]); k++) { for (const { s, l } of chains) await look(s, l[k]); for (const g of found.keys()) left.delete(g) }

  const names = [...new Map(its.flatMap((x) => x.files).map((f) => [`${f.name.toLowerCase()}|${f.gid}`, f])).values()], byName = (f: NamedFile): Delivery | undefined => [...p.deliveries].reverse().find((d) => same(d.fileName, f.name)) ?? (f.gid ? [...p.deliveries].reverse().find((d) => d.gid === f.gid) : undefined)
  const here = new Map(names.map((f) => [f, byName(f)])), taken = new Set([...here.values()].flatMap((d) => (d ? [streamOf(d)] : []))), renamed: Sorted['renamed'] = [], away: Away[] = []
  for (const f of names) {
    const d = here.get(f), mine = its.filter((x) => x.files.some((y) => y.name === f.name && y.gid === f.gid))
    if (d) {
      // With the code of two of its models it is known that it is here, and not which one it is.
      if (f.name && !p.deliveries.some((x) => same(x.fileName, f.name)) && new Set(p.deliveries.flatMap((x) => (x.gid === f.gid ? [streamOf(x)] : []))).size === 1) renamed.push({ file: f.name, d }); continue
    }
    // Not here by its name: the model of none of the other files that has a piece of every issue it is named in, and only if it is one.
    const could = chains.filter((c) => !taken.has(c.s) && mine.some((x) => x.ids.length) && mine.every((x) => !x.ids.length || x.ids.some((g) => found.get(g)?.has(c.s))))
    if (could.length === 1) { const s = could[0].s, at = [...found.values()].find((m) => m.has(s))!.get(s)!.d; renamed.push({ file: f.name, d: at }); taken.add(s); continue }
    const gone = mine.map((x) => ({ title: x.t.title, ids: x.ids.filter((g) => !found.has(g)), all: x.ids.length }))
    if (could.length && !gone.some((x) => x.ids.length)) continue
    away.push({ file: f.name || f.gid, whole: gone.filter((x) => x.all && x.ids.length === x.all).map((x) => x.title), part: gone.filter((x) => x.ids.length && x.ids.length < x.all).map(({ title, ids }) => ({ title, ids })) })
  }
  const twice = new Map<string, Twice>()
  for (const { ids, files } of its) for (const g of ids) {
    const l = [...(found.get(g)?.keys() ?? [])]; if (l.length < 2) continue
    const one = [...new Set(files.flatMap((f) => { const d = [...here].find(([n]) => n.name === f.name && n.gid === f.gid)?.[1]; return d && l.includes(streamOf(d)) ? [streamOf(d)] : [] }))], hint = one.length === 1 ? one[0] : undefined, key = [...l].sort().join('\n')
    const t = twice.get(key) ?? { key, streams: l, ids: [], ...(hint !== undefined ? { hint } : {}) }; if (!t.ids.includes(g)) t.ids.push(g); if (t.hint !== undefined && t.hint !== hint) delete t.hint; twice.set(key, t)
  }
  return { in: new Map([...found].map(([g, m]) => [g, [...m.keys()]])), renamed, away, twice: [...twice.values()], of: (g, s) => found.get(g)?.get(s)?.e }
}

/** What is written of each piece when it comes in: its model when there is one, or the one that was answered. Of one that nobody said, its name and nothing else. */
export const piecesOf = (s: Sorted, answers: ReadonlyMap<string, string>) => (g: string): Partial<Element> | undefined => {
  const l = s.in.get(g); if (!l?.length) return undefined
  const m = l.length === 1 ? l[0] : answers.get([...l].sort().join('\n')), e = s.of(g, m ?? l[0]); if (!e) return undefined
  const { g: _, m: of, ...rest } = e
  return m === undefined ? rest : { ...rest, m: of }
}
