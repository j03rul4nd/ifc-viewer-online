// ─── The parts of a copy, coming back ────────────────────────────────────────
// All at once or one after another, in any order. What each part has is joined
// into one, and at the end the list of the copy is looked at against what is here
// now: what is not is said by its name, and why.

import { bcfNames } from '../../bcf/store'
import { siteModelKept, sizesOf as proofSizes, type Size } from '../../../evidence/store'
import type { CdeStore } from '../../cde/store'
import { clashRows } from '../../round-clash/store'
import { keptRows, roundRows } from '../../round/store'
import { MANY, ONE, PART, PART_KIND, THINGS, type Line, type PartInfo } from './parts'
import { keyOf, SORTS, type Named } from './things'
import { bytesOf, Damaged, gunzip, openZip, unzipped, type Entries } from './zip'

export interface Came {
  /** Null: a copy made before it was in parts, or its card is damaged. */ info: PartInfo | null
  entries: Entries
  /** What the whole copy has. Null: nobody knows. */ lines: Line[] | null
  /** The parts that are here. */ parts: ReadonlySet<number>
  /** Files that could not be opened, by name. */ shut: string[]
  /** The list of a ZIP is damaged, and there is no list of ours to say what was in it. */ cut: boolean
}

const isInfo = (v: unknown): v is PartInfo => { const p = v as PartInfo; return !!p && typeof p === 'object' && p.kind === PART_KIND && typeof p.copy === 'string' && [p.part, p.of].every((n) => Number.isSafeInteger(n) && n > 0) && p.part <= p.of }
const isLine = (v: unknown): v is Line => Array.isArray(v) && typeof v[0] === 'string' && !!SORTS[v[1] as number] && typeof v[2] === 'number' && typeof v[3] === 'string' && Number.isSafeInteger(v[4])
const nameOf = (z: Blob): string => (z as { name?: string }).name ?? ''

/** Files that are all of a copy of ours. Only the lists of the ZIPs are read. */
export async function isCopy(files: readonly File[]): Promise<boolean> {
  if (!files.length || !files.every((f) => /\.zip$/i.test(f.name))) return false
  for (const f of files) { const z = await openZip(f).catch(() => null); if (!z || (!z.entries.has(MANY.rest) && !z.entries.has(ONE.rest))) return false }
  return true
}

export async function gatherParts(files: readonly Blob[]): Promise<Came | 'not-a-backup' | 'two-copies'> {
  const open: Array<{ info: PartInfo | null; parts: boolean; entries: Entries; cut: boolean }> = [], shut: string[] = []
  for (const f of files) {
    const z = await openZip(f).catch(() => null)
    if (!z) { shut.push(nameOf(f)); continue }
    const v = await z.entries.get(PART)?.().then(async (b) => JSON.parse(await b.text()) as unknown).catch(() => null)
    // A ZIP that is nobody's copy is not opened with the others.
    if (!z.entries.has(MANY.rest) && !z.entries.has(ONE.rest)) { shut.push(nameOf(f)); continue }
    open.push({ info: isInfo(v) ? v : null, parts: z.entries.has(PART), ...z })
  }
  if (!open.length) return 'not-a-backup'
  // One that does not say which copy it is of was made before, and is a copy by itself.
  if (new Set(open.flatMap((o, i) => (o.info ? [o.info.copy] : o.parts ? [] : [`#${i}`]))).size > 1) return 'two-copies'
  const all = new Map<string, Array<() => Promise<Blob>>>()
  for (const o of open) for (const [n, get] of o.entries) { const l = all.get(n); if (l) l.push(get); else all.set(n, [get]) }
  // What is in several parts is taken from the first one where it is whole.
  const entries = new Map([...all].map(([n, l]) => [n, async () => { for (const get of l) try { return await get() } catch { /* the next one */ } throw new Damaged(n) }]))
  for (const k of ['projects', 'rest'] as const) { const packed = entries.get(MANY[k]); if (packed) { entries.delete(MANY[k]); entries.set(ONE[k], async () => new Blob([gunzip(await bytesOf(await packed()))])) } }
  const list = await entries.get(THINGS)?.().then(async (b) => unzipped(await bytesOf(b))).catch(() => null), lines = Array.isArray(list) ? list.filter(isLine) : null
  for (const n of [PART, THINGS]) entries.delete(n)
  const info = open.find((o) => o.info)?.info ?? null
  return { info, entries, lines, parts: new Set(open.flatMap((o) => (o.info ? [o.info.part] : []))), shut, cut: !lines && open.some((o) => o.cut) }
}

/** Of these things, the ones that are in this browser. Nothing is opened. */
async function here(lines: readonly Line[], store: CdeStore, came: (part: number) => boolean): Promise<Set<string>> {
  const out = new Set<string>(), by = new Map<string, Line[]>()
  for (const l of lines) { const dir = l[0].split('/')[0], had = by.get(dir); if (had) had.push(l); else by.set(dir, [l]) }
  const mark = (dir: string, is: (id: string, l: Line) => boolean): void => { for (const l of by.get(dir) ?? []) if (is(decodeURIComponent(l[0].slice(dir.length + 1).replace(/\.gz$/, '')), l)) out.add(l[0]) }
  for (const dir of ['files', 'views']) for (const l of by.get(dir) ?? []) if (await store.getBlob(l[0].split('/')[1])) out.add(l[0])
  if (by.has('photos')) {
    const at = (n: string): [string, Size] => { const [, id, size] = n.split('/'); return [decodeURIComponent(id), size as Size] }, sizes = await proofSizes(by.get('photos')!.map((l) => at(l[0])[0]))
    for (const l of by.get('photos')!) { const [id, size] = at(l[0]); if (!sizes || sizes.get(id)?.[size] !== undefined) out.add(l[0]) }
  }
  if (by.has('rounds') || by.has('shots')) { const { rounds, shots } = await roundRows(), r = new Set(rounds), s = new Set(shots); mark('rounds', (k) => r.has(k)); mark('shots', (k) => s.has(k)) }
  if (by.has('clashes')) { const s = new Set(await clashRows()); mark('clashes', (k) => s.has(k)) }
  if (by.has('rules') || by.has('ids') || by.has('snapshots')) { const k = await keptRows(); mark('rules', (x) => k.rules.includes(x)); mark('ids', (x) => k.ids.includes(x)); mark('snapshots', (x) => k.snapshots.includes(x)) }
  for (const l of by.get('plans') ?? []) if (await siteModelKept(decodeURIComponent(l[0].slice(6, -3)))) out.add(l[0])
  if (by.has('bcf') || by.has('bcf-lists')) { const b = await bcfNames(); mark('bcf', (k) => !b || b.topics.has(k)); mark('bcf-lists', (k) => !b || b.wholes.has(k)) }
  // The site work of the viewer has no name of its own that can be asked for: it is here if its part came.
  mark('viewer', (_, l) => came(l[4]))
  return out
}

export interface Short extends Named { /** Damaged in the copy, or it could not be put here. Without it, the copy came without its file. */ why: 'damaged' | 'not-kept' | 'not-in-copy' }
export interface Lacks { part: number; of: number; things: Named[] }

/** The names a person knows, each once: a photo is not three files. */
const once = (l: readonly Line[]): Named[] => { const m = new Map<string, Named>(); for (const [n, s, size, name] of l) { const k = n.startsWith('photos/') ? n.split('/')[1] : n, had = m.get(k); if (had) had.size += size; else m.set(k, { sort: SORTS[s], name, size }) } return [...m.values()] }
const CAME = 'ifc:workspace-copy-came'
/** Which parts of the last copy have come, for the few things that cannot be asked for. */
function remember(info: PartInfo, now: ReadonlySet<number>): Set<number> {
  let had: { copy?: unknown; parts?: unknown } | null = null
  try { had = JSON.parse(localStorage.getItem(CAME) ?? 'null') } catch { /* it was not ours */ }
  const all = new Set([...(had?.copy === info.copy && Array.isArray(had.parts) ? had.parts.filter((x): x is number => typeof x === 'number') : []), ...now])
  try { if (all.size < info.of) localStorage.setItem(CAME, JSON.stringify({ copy: info.copy, parts: [...all].sort((a, b) => a - b) })); else localStorage.removeItem(CAME) } catch { /* then it is only not remembered */ }
  return all
}
/** What is not here of all that the copy has: by the part it is in, when that part has not come, or by itself. */
export async function lacksOf(c: Came, store: CdeStore, damaged: ReadonlySet<string>): Promise<{ lacks: Lacks[]; short: Short[] }> {
  if (!c.info) return { lacks: [], short: [] }
  const came = remember(c.info, c.parts)
  // Without the list it is known which parts are missing, and not what was in them.
  if (!c.lines) return { lacks: Array.from({ length: c.info.of }, (_, i) => i + 1).flatMap((part) => (came.has(part) ? [] : [{ part, of: c.info!.of, things: [] }])), short: [] }
  const is = await here(c.lines, store, (p) => came.has(p)), out = c.lines.filter((l) => !is.has(l[0])), of = c.info.of, lacks: Lacks[] = []
  for (let part = 1; part <= of; part++) { const l = c.parts.has(part) ? [] : out.filter((x) => x[4] === part); if (l.length) lacks.push({ part, of, things: once(l) }) }
  // The lists that a damaged topic came with are not kept without it: the topic is named, once.
  const topic = [...damaged].some((n) => n.startsWith('bcf/')), bad = out.filter((l) => c.parts.has(l[4]) && !(topic && l[0].startsWith('bcf-lists/'))), why = (l: readonly Line[], w: Short['why']): Short[] => once(l).map((n) => ({ ...n, why: w }))
  return { lacks, short: [...why(bad.filter((l) => damaged.has(l[0])), 'damaged'), ...why(bad.filter((l) => !damaged.has(l[0])), 'not-kept')] }
}
/** Names that are in a part that has not come. */
export const awaitedOf = (c: Came): Set<string> => new Set((c.lines ?? []).flatMap((l) => (c.parts.has(l[4]) ? [] : [keyOf(l[0])])))
