// ─── The BCF topics as they came, kept ───────────────────────────────────────
// Beside the issues and not inside them: the list of issues is read whole on
// every screen, and this only when a BCF comes or goes. It goes with its issue.

import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { BcfTopic } from '../../../types'
import type { Kept, Piece, Ver, Whole } from './kept'
import { joinWhole, namedIn, onlyNamed } from './named'

export const BCF_DB = 'ifc-workspace-bcf'
const TOPICS = 'topics', WHOLES = 'wholes'
/** How it was at a moment both sides know: received, or sent from here (`gave`). `at`: its last date, by its own text. */
export interface Known { at: number; gave?: true; t: BcfTopic }
/** `known`: oldest first. With them it is told who changed what when it comes back. */
/** `papers`: the prints of the documents that went out or came in with it. One of them that is not attached now was taken off here, and it does not come back by itself. */
/** `copies`: of what went out made from a photo, by the print of the copy, which photo it is. It comes back, and it is not another one. `pictures`: the prints of the pictures that each view had, given or received. */
export interface Row { guid: string; kept?: Kept; known: Known[]; papers?: string[]; copies?: Record<string, string>; pictures?: Record<string, string[]> }
/** A colleague who sends one of more moments ago than these is asked instead of guessed. */
const MOST_KNOWN = 6
/** Without pictures or cameras: what matters is what was in it. */
export const bare = (t: BcfTopic): BcfTopic => ({ ...t, viewpoints: t.viewpoints.map((v) => ({ guid: v.guid, ...(v.componentGuids?.length ? { componentGuids: v.componentGuids } : {}) })) })
/** The same moment is not two. */
export function andKnown(l: readonly Known[], k: Known): Known[] {
  const key = (x: Known): string => JSON.stringify([x.gave, x.at, x.t]), next = { ...k, t: bare(k.t) }
  return [...l.filter((x) => key(x) !== key(next)), next].slice(-MOST_KNOWN)
}

async function run<T>(mode: IDBTransactionMode, f: (topics: IDBObjectStore, wholes: IDBObjectStore, out: (v: T) => void) => void): Promise<T | true | null> {
  if (typeof indexedDB === 'undefined') return null
  const d = await new Promise<IDBDatabase | null>((res) => {
    try {
      const r = indexedDB.open(BCF_DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(TOPICS, { keyPath: 'guid' }); r.result.createObjectStore(WHOLES, { keyPath: 'id' }) }
      r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
  if (!d) return null
  return new Promise((res) => {
    let value: T | true = true
    try {
      const t = d.transaction([TOPICS, WHOLES], mode); t.oncomplete = () => { d.close(); res(value) }; t.onerror = t.onabort = () => { d.close(); res(null) }
      f(t.objectStore(TOPICS), t.objectStore(WHOLES), (v) => { value = v })
    } catch { d.close(); res(null) }
  })
}

const bytes = (l: unknown): l is Piece[] => Array.isArray(l) && l.every((x) => typeof (x as Piece)?.p === 'string' && ArrayBuffer.isView((x as Piece).b))
const vers: readonly Ver[] = ['2.0', '2.1', '3.0']
const isTopic = (v: unknown): v is BcfTopic => { const t = v as BcfTopic; return !!t && typeof t.guid === 'string' && typeof t.title === 'string' && Array.isArray(t.viewpoints) && Array.isArray(t.comments) }
const isKept = (v: unknown): v is Kept => { const k = v as Kept; return !!k && typeof k.guid === 'string' && typeof k.markup === 'string' && typeof k.dir === 'string' && vers.includes(k.v) && bytes(k.files) && Array.isArray(k.left) && isTopic(k.base) }
const isWhole = (v: unknown): v is Whole => { const w = v as Whole; return !!w && typeof w.id === 'string' && vers.includes(w.v) && bytes(w.files) && Array.isArray(w.left) }
const isKnown = (v: unknown): v is Known => { const k = v as Known; return !!k && typeof k.at === 'number' && isTopic(k.t) }
/** Only the last ones: the same photo covered again and again is a copy each time. */
const copiesOf = (...l: unknown[]): { copies?: Record<string, string> } => { const all = l.flatMap((x) => (x && typeof x === 'object' ? Object.entries(x).filter((e): e is [string, string] => typeof e[1] === 'string') : [])).slice(-200); return all.length ? { copies: Object.fromEntries(all) } : {} }
const picturesOf = (...l: unknown[]): { pictures?: Record<string, string[]> } => { const out: Record<string, string[]> = {}; for (const x of l) if (x && typeof x === 'object') for (const [g, p] of Object.entries(x)) if (Array.isArray(p)) out[g] = [...new Set([...(out[g] ?? []), ...p.filter((y) => typeof y === 'string')])].slice(-12); return Object.keys(out).length ? { pictures: out } : {} }
export const andPictures = (had: Row | undefined, t: BcfTopic, prints: ReadonlyMap<string, string>): { pictures?: Record<string, string[]> } => picturesOf(had?.pictures, Object.fromEntries(t.viewpoints.flatMap((v) => { const p = prints.get(v.guid); return p ? [[v.guid, [p]]] : [] })))
export function readRow(v: unknown): Row | null {
  const r = v as Row; if (!r || typeof r.guid !== 'string') return null
  const known = Array.isArray(r.known) ? r.known.filter(isKnown).slice(-MOST_KNOWN) : []; const papers = Array.isArray(r.papers) ? r.papers.filter((x) => typeof x === 'string') : []
  return isKept(r.kept) || known.length ? { guid: r.guid, ...(isKept(r.kept) ? { kept: r.kept } : {}), known, ...(papers.length ? { papers } : {}), ...copiesOf(r.copies), ...picturesOf(r.pictures) } : null
}

/** Null: this browser did not let us read it, which is not the same as nothing kept. */
export async function rowsOf(guids: readonly string[]): Promise<{ rows: Map<string, Row>; wholes: Whole[] } | null> {
  if (!guids.length) return { rows: new Map(), wholes: [] }
  const rows = new Map<string, Row>(), wholes: Whole[] = []
  const ok = await run<true>('readonly', (t, w) => {
    const seen = new Set<string>()
    for (const g of new Set(guids)) { const r = t.get(g); r.onsuccess = () => { const x = readRow(r.result); if (!x) return; rows.set(g, x); const id = x.kept?.whole; if (id && !seen.has(id)) { seen.add(id); const q = w.get(id); q.onsuccess = () => { if (isWhole(q.result)) wholes.push(q.result) } } } }
  })
  return ok ? { rows, wholes } : null
}

/** What there is, without reading it. Null: this browser did not let us. */
export async function bcfNames(): Promise<{ topics: Set<string>; wholes: Set<string> } | null> {
  const topics = new Set<string>(), wholes = new Set<string>()
  if (typeof indexedDB === 'undefined') return { topics, wholes }
  const ok = await run<true>('readonly', (t, w) => { const a = t.getAllKeys(), b = w.getAllKeys(); a.onsuccess = () => { for (const k of a.result) topics.add(String(k)) }; b.onsuccess = () => { for (const k of b.result) wholes.add(String(k)) } })
  return ok ? { topics, wholes } : null
}

/** What nobody uses goes: the lists of a file whose issues are all gone. */
function sweep(t: IDBObjectStore, w: IDBObjectStore): void {
  const all = t.getAll(); all.onsuccess = () => { const used = new Set((all.result as Row[]).map((r) => r.kept?.whole)), ids = w.getAllKeys(); ids.onsuccess = () => { for (const id of ids.result.map(String)) if (!used.has(id)) w.delete(id) } }
}
/** False: there was no room. Nothing of it is half kept. */
export const putRows = async (rows: readonly Row[], wholes: readonly Whole[] = []): Promise<boolean> => !rows.length || (await run('readwrite', (t, w) => { for (const x of wholes) { const r = w.get(x.id); r.onsuccess = () => { w.put(isWhole(r.result) ? joinWhole(x, r.result) : x) } } for (const r of rows) t.put(r); sweep(t, w) })) !== null
/** `guids`: the issues that are gone. */
export const dropRows = async (guids: readonly string[]): Promise<boolean> => !guids.length || (await run('readwrite', (t, w) => { for (const g of guids) t.delete(g); sweep(t, w) })) !== null
/** The fields as they went out: what comes back is looked at against them. */
export const saySent = async (topics: readonly BcfTopic[], at: ReadonlyMap<string, number>, papers: ReadonlyMap<string, readonly string[]> = new Map(), copies: ReadonlyMap<string, Readonly<Record<string, string>>> = new Map(), prints: ReadonlyMap<string, string> = new Map()): Promise<boolean> =>
  !topics.length || (await run('readwrite', (t) => { for (const x of topics) { const r = t.get(x.guid); r.onsuccess = () => { const had = readRow(r.result), l = [...new Set([...(had?.papers ?? []), ...(papers.get(x.guid) ?? [])])]; t.put({ guid: x.guid, ...(l.length ? { papers: l } : {}), ...copiesOf(had?.copies, copies.get(x.guid)), ...andPictures(had ?? undefined, x, prints), ...(had?.kept ? { kept: had.kept } : {}), known: andKnown(had?.known ?? [], { at: at.get(x.guid) ?? 0, gave: true, t: x }) } satisfies Row) } } })) !== null
/** The documents that came in with each one. */
export const sayPapers = async (papers: ReadonlyMap<string, readonly string[]>): Promise<boolean> =>
  !papers.size || (await run('readwrite', (t) => { for (const [g, l] of papers) { const r = t.get(g); r.onsuccess = () => { const had = readRow(r.result); if (had) t.put({ ...had, papers: [...new Set([...(had.papers ?? []), ...l])] } satisfies Row) } } })) !== null
/** The ones of issues that are not here any more go too. `here`: all the issues there are. */
export const tidyBcf = async (here: ReadonlySet<string>): Promise<void> => {
  // With none nothing is opened: opening it would make it.
  if (typeof indexedDB === 'undefined' || !(await indexedDB.databases?.().catch(() => null))?.some((d) => d.name === BCF_DB)) return
  await run('readwrite', (t, w) => { const k = t.getAllKeys(); k.onsuccess = () => { for (const g of k.result.map(String)) if (!here.has(g)) t.delete(g); sweep(t, w) } })
}

// ── In the full copy, and in what a company shares ───────────────────────────

const pack = (v: { files: Piece[] }, rest: object): Uint8Array => zipSync({ 'k.json': strToU8(JSON.stringify({ ...rest, names: v.files.map((f) => f.p) })), ...Object.fromEntries(v.files.map((f, i) => [`f${i}`, f.b])) }, { level: 6, mtime: new Date(2026, 0, 1) })
function unpack(b: Uint8Array): (Record<string, unknown> & { files: Piece[] }) | null {
  try { const z = unzipSync(b), { names, ...v } = JSON.parse(strFromU8(z['k.json'])) as { names?: unknown }; return Array.isArray(names) ? { ...v, files: names.flatMap((p, i) => (typeof p === 'string' && z[`f${i}`] ? [{ p, b: z[`f${i}`] }] : [])) } : null } catch { return null }
}
/** The documents that these issues name, and no other one: the rest are of issues that do not go with them. */
const itsOwn = (rows: Iterable<Row>, wholes: readonly Whole[]): Whole[] => { const n = namedIn([...rows].flatMap((r) => (r.kept ? [[{ p: 'markup.bcf', b: strToU8(r.kept.markup) }, ...r.kept.files]] : []))); return wholes.map((w) => onlyNamed(w, n)) }
/** `bcf/<issue>` and `bcf-lists/<print>`. Null: this browser did not let us read them. `clean`: without what was deleted here (../issues/papers). */
export async function bcfOut(guids: readonly string[], clean?: (rows: Map<string, Row>, wholes: readonly Whole[]) => Promise<Map<string, Row>>): Promise<Array<[string, Blob]> | null> {
  const all = await rowsOf(guids); if (!all) return typeof indexedDB === 'undefined' ? [] : null
  const rows = clean ? await clean(all.rows, all.wholes) : all.rows, got = { rows, wholes: itsOwn(rows.values(), all.wholes) }
  return [...[...got.rows.values()].map((r): [string, Blob] => { const { files, ...kept } = r.kept ?? { files: [] }; return [`bcf/${encodeURIComponent(r.guid)}`, new Blob([pack({ files }, { ...r, ...(r.kept ? { kept } : {}) }) as BlobPart])] }), ...got.wholes.map((w): [string, Blob] => { const { files, ...rest } = w; return [`bcf-lists/${encodeURIComponent(w.id)}`, new Blob([pack({ files }, rest) as BlobPart])] })]
}
const lastAt = (r: Row): number => Math.max(0, ...r.known.map((k) => k.at))
/** After the issues. How many could not be kept. */
export async function bcfIn(entries: ReadonlyMap<string, () => Promise<Blob>>, guids: ReadonlySet<string>): Promise<number> {
  const mine = [...entries].filter(([n]) => n.startsWith('bcf/') && guids.has(decodeURIComponent(n.slice(4)))); if (!mine.length) return 0
  const here = await rowsOf(mine.map(([n]) => decodeURIComponent(n.slice(4)))), rows: Row[] = [], wholes: Whole[] = []; let lost = 0
  const read = async (get: () => Promise<Blob>): Promise<ReturnType<typeof unpack>> => get().then(async (b) => unpack(new Uint8Array(await b.arrayBuffer()))).catch(() => null)
  for (const [n, get] of mine) {
    const g = decodeURIComponent(n.slice(4)), mine = here?.rows.get(g)
    const v = await read(get), r = v && readRow({ ...v, ...(v.kept ? { kept: { ...(v.kept as object), files: v.files } } : {}) }); if (!r || r.guid !== g) { lost++; continue }
    // The one that knows the latest moment: two computers that share it end with the same one.
    if (mine && (lastAt(mine) > lastAt(r) || (lastAt(mine) === lastAt(r) && (!!mine.kept || !r.kept)))) continue
    const papers = [...new Set([...(mine?.papers ?? []), ...(r.papers ?? [])])]; rows.push({ ...r, ...(r.kept || !mine?.kept ? {} : { kept: mine.kept }), known: r.known, ...(papers.length ? { papers } : {}), ...copiesOf(mine?.copies, r.copies), ...picturesOf(mine?.pictures, r.pictures) }); const id = r.kept?.whole; if (id && !wholes.some((w) => w.id === id)) { const f = entries.get(`bcf-lists/${encodeURIComponent(id)}`), w = f && await read(f); if (isWhole(w)) wholes.push(w) }
  }
  return await putRows(rows, wholes) ? lost : lost + rows.length
}
