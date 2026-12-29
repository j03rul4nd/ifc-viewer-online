// ─── A copy, whole or in parts ───────────────────────────────────────────────
// Each part is a ZIP that is valid alone: it says which copy it is of, which part
// and how many there are, and has the list of all that is in all of them, so that
// with one missing it is known by name what is missing. The texts of the projects
// go in every part, and not only in the first one: whichever of them is lost, the
// work that is written is not.

import { excelText } from '../../../evidence/excel'
import { newId } from '../../cde/model'
import { localCdeStore, type CdeStore } from '../../cde/store'
import type { Lacking } from '../backup'
import { collect, filesOf, projectsHere, SORTS, type Collected, type Files, type Named, type Sort, type Thing } from './things'
import { MAX_ENTRIES, MAX_FULL_BYTES, roomOf, writeZip, zipped } from './zip'

export const PART = 'part.json', THINGS = 'things.gz', LEFT = 'left.csv', PART_KIND = 'ifc-viewer-online/part'
/** In a copy that is one file they have the names of always, and any version of the app opens it. In parts they have others: an older version would take one part for all of it. */
export const ONE = { projects: 'projects.json', rest: 'workspace.json' } as const, MANY = { projects: 'text/projects.gz', rest: 'text/workspace.gz' } as const
/** What a person can ask for, in bytes. */
export const PART_SIZES = [MAX_FULL_BYTES, 2e9, 650e6] as const

/** Why something stays out. `asked`: the originals of the photos, by whoever makes it. `not-here`: this browser has not got it. */
export type Why = 'asked' | 'not-here' | 'too-big' | 'unread'
export interface Left extends Named { why: Why; /** The whole of a kind that this browser did not let us read. */ all?: Lacking }
export interface PartInfo { kind: typeof PART_KIND; v: 1; copy: string; at: string; part: number; of: number }
/** Name in the ZIP, what it is, how big, how it is called, and in which part. */
export type Line = [name: string, sort: number, size: number, label: string, part: number]

export interface Count { /** Things, as a person counts them: a photo is one and not three files. */ n: number; bytes: number }
export interface Sizes { by: Record<Exclude<Sort, 'rest'>, Count>; /** The originals of the photos that could stay out. */ spare: Count; /** Without the texts. */ bytes: number }
export function sizesOf(things: readonly Thing[]): Sizes {
  const count = (l: readonly Thing[]): Count => ({ n: new Set(l.map((t) => t.of ?? t.name)).size, bytes: l.reduce((n, t) => n + t.size, 0) }), of = (s: Sort): Count => count(things.filter((t) => t.sort === s))
  return { by: { model: of('model'), photo: of('photo'), document: of('document'), heavy: of('heavy') }, spare: count(things.filter((t) => t.spare)), bytes: things.reduce((n, t) => n + (t.sort === 'rest' ? 0 : t.size), 0) }
}
/** For the window, at once: nothing is opened. The texts are not counted yet: `prepareCopy` does. `unread`: this browser did not let us look at the photos. */
export async function quickSizes(one?: string, store: CdeStore = localCdeStore): Promise<Sizes & { hollow: Named[]; bare: Named[]; unread: boolean }> {
  const f: Files = await filesOf(store, projectsHere(one), one)
  return { ...sizesOf(f.things), hollow: f.hollow, bare: f.proofs?.bare ?? [], unread: !f.proofs }
}

/** In the first one where it fits. What goes together is not cut, unless it does not fit in any ZIP. One that is bigger than what was asked goes alone. */
export function share(things: readonly Thing[], most: number, base: number): { parts: Thing[][]; big: Thing[] } {
  const groups = new Map<string, Thing[]>(), parts: Array<{ l: Thing[]; free: number; n: number }> = [], big: Thing[] = []
  const size = (l: readonly Thing[]): number => l.reduce((n, t) => n + t.size + roomOf(t.name), 0), all = MAX_FULL_BYTES - base
  for (const t of things) { if (t.size + roomOf(t.name) > all) { big.push(t); continue } const k = t.of ?? t.name, g = groups.get(k); if (g) g.push(t); else groups.set(k, [t]) }
  const put = (g: readonly Thing[]): void => {
    const s = size(g); let p = parts.find((x) => x.free >= s && x.n + g.length <= MAX_ENTRIES)
    if (!p) { p = { l: [], free: Math.max(0, most - base), n: 0 }; parts.push(p) }
    p.l.push(...g); p.free -= s; p.n += g.length
  }
  for (const s of [...SORTS].sort((a, b) => ORDER[a] - ORDER[b])) for (const g of [...groups.values()].filter((x) => x[0].sort === s).sort((a, b) => size(b) - size(a))) if (size(g) > all) g.forEach((t) => put([t])); else put(g)
  return { parts: parts.length ? parts.map((p) => p.l) : [[]], big }
}
/** All that is text first: the first part has it. */
const ORDER: Record<Sort, number> = { rest: 0, model: 1, document: 2, photo: 3, heavy: 4 }

export interface Options { store?: CdeStore; /** One project alone, to give it to somebody. */ one?: string; /** Bytes of each part. */ most?: number; /** Without the originals of the photos: their working picture always goes. */ light?: boolean; /** The words of `left.csv`, in the language of whoever makes it. */ words?: Words }
export interface Words { head: readonly [name: string, kind: string, size: string, why: string]; sort: Record<Sort, string>; why: Record<Why, string>; lacking: Record<Lacking, string>; /** Of who opens it: Excel cuts the columns where their language says. */ lang?: string }
const PLAIN: Words = {
  head: ['Name', 'Kind', 'Size (bytes)', 'Why it is not in the copy'],
  sort: { model: 'Model', photo: 'Photo', document: 'Document', heavy: 'Video or scan', rest: 'Other' },
  why: { asked: 'The original was left out. The picture you see in the app is in the copy.', 'not-here': 'Its file is not in the browser where the copy was made.', 'too-big': 'It is too big for a ZIP.', unread: 'The browser did not let it be read.' },
  lacking: { projects: 'All the projects', issues: 'Issues', work: 'Tasks and conversations', problems: 'Problems of each version', rounds: 'Comparisons', decisions: 'Decisions', clashes: 'Clashes', files: 'Files', photos: 'Photos and documents' },
}
export const leftCsv = (left: readonly Left[], w: Words = PLAIN): string => excelText([w.head, ...left.map((l) => [l.all ? w.lacking[l.all] : l.name, w.sort[l.sort], l.all ? '' : String(l.size), w.why[l.why]])], w.lang ?? 'en')

export interface Copy {
  id: string; at: string
  /** `size`: of what goes in it. `big`: one thing alone, bigger than what was asked for. */
  parts: Array<{ part: number; size: number; big?: string }>
  sizes: Sizes; /** All of it, texts too. */ bytes: number
  left: Left[]; missing: Lacking[]
  /** `tell`: from 0 to 1. What went away since it was counted is added to `left`. */
  make: (part: number, tell?: (f: number) => void) => Promise<Blob>
}
export async function prepareCopy(o: Options = {}): Promise<Copy> { return planOf(await collect(o.store ?? localCdeStore, o.one), o) }

export function planOf(got: Collected, { most = MAX_FULL_BYTES, light = false, words }: Options = {}): Copy {
  const id = newId('copy'), at = got.projects.at, going = got.things.filter((t) => !(light && t.spare))
  const left: Left[] = [
    ...got.missing.map((m): Left => ({ sort: 'rest', name: m, size: 0, why: 'unread', all: m })), ...got.hollow.map((h): Left => ({ ...h, why: 'not-here' })), ...(got.proofs?.bare ?? []).map((h): Left => ({ ...h, why: 'not-here' })),
    ...(light ? got.things.filter((t) => t.spare).map((t): Left => ({ sort: t.sort, name: t.label, size: t.size, why: 'asked' })) : []),
  ]
  const packed: Array<[string, Blob]> = [[MANY.projects, zipped(got.projects)], [MANY.rest, zipped(got.rest)]], plain = [[ONE.projects, new Blob([JSON.stringify(got.projects)])], [ONE.rest, new Blob([JSON.stringify(got.rest)])]] as Array<[string, Blob]>
  const weigh = (l: ReadonlyArray<[string, Blob]>): number => l.reduce((n, [name, b]) => n + b.size + roomOf(name), 0), site = weigh(got.base)
  // The list is made when it is known in which part each thing is: this is a little more than it takes.
  const list = 2000 + going.reduce((n, t) => n + 90 + t.label.length, 0) + left.length * 200
  const whole = share(going, most, site + weigh(plain) + list), single = whole.parts.length === 1, { parts, big } = single ? whole : share(going, most, site + weigh(packed) + list)
  const texts = single ? plain : packed, base = site + weigh(texts)
  left.push(...big.map((t): Left => ({ sort: t.sort, name: t.label, size: t.size, why: 'too-big' })))
  const sums = parts.map((l) => l.reduce((n, t) => n + t.size + roomOf(t.name), 0)), lines = parts.flatMap((l, i) => l.map((t): Line => [t.name, SORTS.indexOf(t.sort), t.size, t.label, i + 1]))
  return {
    id, at, sizes: sizesOf(got.things), bytes: base + sums.reduce((a, b) => a + b, 0), left, missing: got.missing,
    parts: parts.map((l, i) => { const one = parts.length > 1 && sums[i] + base > most ? [...l].sort((a, b) => b.size - a.size)[0] : undefined; return { part: i + 1, size: base + sums[i], ...(one ? { big: one.label } : {}) } }),
    make: async (part, tell) => {
      const info: PartInfo = { kind: PART_KIND, v: 1, copy: id, at, part, of: parts.length }, l = parts[part - 1], by = new Map(l.map((t) => [t.name, t])), whole = base + sums[part - 1] || 1
      const blob = (name: string, b: Blob): [string, () => Promise<Blob>] => [name, async () => b]
      return writeZip([
        blob(PART, new Blob([JSON.stringify(info)])), blob(THINGS, zipped(lines)), ...[...texts, ...got.base].map(([n, b]) => blob(n, b)),
        ...l.map((t): [string, () => Promise<Blob | null>] => [t.name, t.get]),
        // At the end: what went away while it was being made is in it.
        [LEFT, async () => (part === 1 && left.length ? new Blob([leftCsv(left, words)]) : null)],
      ], tell && ((n) => tell(Math.min(1, n / whole))), (name) => { const t = by.get(name); if (t) left.push({ sort: t.sort, name: t.label, size: t.size, why: 'not-here' }) })
    },
  }
}
