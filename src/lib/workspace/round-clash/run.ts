// ─── The clashes of a round ──────────────────────────────────────────────────
// The version whose round asks, and the latest of every other discipline, from
// the files kept on this device. One file at a time, each in a worker that is
// closed when it ends. A file that cannot be measured is named in `notChecked`;
// the others are measured all the same.

import type { SeatIn } from '../../evidence/seats'
import type { RoundClashIn, RoundClashOut } from '../../../workers/round-clash.worker'
import { isSiteOn } from '../../evidence/flag'
import { localCdeStore } from '../cde/store'
import { lostIn } from '../issues/model'
import { allIssues } from '../issues/store'
import { isOption, officialOf, officialStreams, partName, tradeOf } from '../projects/lines'
import { latestIn, previous, streamOf, type Delivery, type Project } from '../projects/model'
import { keptFile } from '../projects/store'
import { MAX_AFFECTED, type Affected } from '../round-affected/types'
import { MAX_FLOATS, TOLERANCE } from './basics'
import type { Seen } from './follow'
import { joined } from './pairs'
import { buffersOf, sameSigns } from './place'
import type { ReadFile } from './read'
import { chainDiscipline, strangerName } from '../round/intake'
import { keepClashRun } from './store'
import { CLASH_RUN_VERSION, type ClashRun, type ClashSeat, type ClashSide } from './types'

export { dropClashRuns, loadClashRun } from './store'

/** web-ifc needs several times the file, and a tab has 4 GB of WASM at the very most. */
export const MAX_FILE = 300 * 1024 * 1024
/** Opening a big file says nothing for minutes; longer than this it is not coming back. */
const SILENCE_MS = 300_000

export interface FoundFile { side: ClashSide; blob: Blob; file?: ReadFile }
export type Step = 'read' | 'cross' | 'group' | 'holes' | 'affected'
type Tell = (p: { step: Step; pct: number; name?: string }) => void

/** Per cent of the reading that goes to seeing whether they fit together. */
const SEATS = 35

export class Failed extends Error { constructor(readonly why: 'too-big' | 'unreadable', message: string) { super(message) } }
export const stopped = (): DOMException => new DOMException('aborted', 'AbortError')

export function work<K extends 'read' | 'crossed' | 'holes' | 'affected'>(msg: RoundClashIn, move: Transferable[], want: K, signal: AbortSignal | undefined, on: (m: RoundClashOut) => void): Promise<Extract<RoundClashOut, { type: K }>> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(stopped()); return }
    const w = new Worker(new URL('../../../workers/round-clash.worker.ts', import.meta.url), { type: 'module', name: 'round-clash' })
    let timer: ReturnType<typeof setTimeout>
    const end = (f: () => void): void => { clearTimeout(timer); signal?.removeEventListener('abort', stop); w.terminate(); f() }
    const stop = (): void => end(() => reject(stopped()))
    const wait = (): void => { clearTimeout(timer); timer = setTimeout(() => end(() => reject(new Failed('too-big', 'no answer'))), SILENCE_MS) }
    signal?.addEventListener('abort', stop, { once: true })
    w.onmessage = (e: MessageEvent<RoundClashOut>) => {
      const m = e.data
      wait()
      if (m.type === want) end(() => resolve(m as Extract<RoundClashOut, { type: K }>))
      else if (m.type === 'error') end(() => reject(new Failed(m.why, m.message)))
      else on(m)
    }
    w.onerror = (e) => { e.preventDefault(); end(() => reject(new Failed(/memory/i.test(e.message ?? '') ? 'too-big' : 'unreadable', e.message || 'worker'))) }
    wait()
    w.postMessage(msg, move)
  })
}

/**
 * Who is crossed with whom. In its own discipline, the version that asks and
 * not a newer one: the round of v3 must not talk about v5.
 */
export function sidesOf(project: Project, deliveryId: string): Delivery[] {
  const own = project.deliveries.find((d) => d.id === deliveryId)
  // An option takes the place of the current version it competes with, and only in its own round.
  const place = own && officialOf(streamOf(own)), streams = [...new Set([...officialStreams(project), ...(place === undefined ? [] : [place])])].sort()
  return streams.map((s) => (place === s ? own : latestIn(project, s))).filter((d): d is Delivery => !!d)
}

/**
 * The search that crossed exactly these versions, whoever asked for it: four
 * disciplines that arrive together are one search and not four, and what was
 * found from one of them is not "nobody has looked" in the others.
 * `signs`: where the models are moved to today (lib/evidence/seats). What was
 * measured with one of them in another place is of another moment.
 */
export const isOfNow = (r: ClashRun, want: readonly string[], signs: ReadonlyMap<string, string>): boolean => crossed(r, want) && sameSigns(r, signs)
/** The very same versions, wherever they were then. */
export function crossed(r: ClashRun, want: readonly string[]): boolean {
  const has = [...r.sides, ...r.notChecked.map((x) => x.side)]
  return has.length === want.length && has.every((s) => want.includes(s.deliveryId))
}

/**
 * Whether each model is where it goes, by delivery. Null with the site off:
 * then nobody has looked, and nothing is said of it. The facts of a file are
 * read once and kept; the first time it is a whole file more.
 */
export async function seatsFor(project: Project, l: readonly Delivery[], signal: AbortSignal | undefined, say: (f: number, name: string) => void): Promise<Map<string, SeatIn> | null> {
  if (!isSiteOn() || l.length < 2) return null
  try {
    const [{ seatIn, seatsNow }, { siteModelOf }] = await Promise.all([import('../../evidence/seats'), import('../../evidence/site-model')]); let n = 0
    const { seats, moves } = await seatsNow(project, l, async (d) => {
      const m = await siteModelOf(d.id, async () => { const k = await keptFile(d.fileId); return k ? localCdeStore.getBlob(k.id) : null }, { ...(signal ? { signal } : {}), tell: (f) => say(Math.min(1, (n + f) / l.length), d.fileName) })
      n++; return m
    })
    return new Map(seats.map((s) => [s.d.id, seatIn(s, moves.get(streamOf(s.d)))] as const))
  } catch (e) { if (signal?.aborted) throw e; return new Map() }
}

/** A version as one side of a search, called as the project calls it: a part that stands beside the first model is of its discipline, unless nobody knows what it is. */
export function sideOf(p: Project, d: Delivery): ClashSide {
  const s = streamOf(d), stranger = strangerName(p, s), t = tradeOf(s) || stranger ? 'X' : chainDiscipline(p), name = stranger || partName(p, s)
  return { deliveryId: d.id, stream: s, label: d.label, fileName: d.fileName, ...(t !== 'X' ? { t } : {}), ...(name ? { name } : {}) }
}

/** The files of these versions, one after another, each in its worker. The ones that could not be read are named. `look`: with whom each one is seated; all of them if nothing is said. */
export async function readAll(project: Project, versions: readonly Delivery[], say: Tell, signal: AbortSignal | undefined, look: readonly Delivery[] = versions): Promise<{ found: FoundFile[]; notChecked: ClashRun['notChecked']; seats: Awaited<ReturnType<typeof seatsFor>> }> {
  const notChecked: ClashRun['notChecked'] = [], found: FoundFile[] = [], voids = isSiteOn() ? { voids: true as const } : {}
  for (const d of versions) {
    const side = sideOf(project, d)
    const kept = await keptFile(d.fileId), blob = kept ? await localCdeStore.getBlob(kept.id) : null
    if (!blob) notChecked.push({ side, why: 'no-file' })
    else if (blob.size > MAX_FILE) notChecked.push({ side, why: 'too-big' })
    else found.push({ side, blob })
  }

  const seats = await seatsFor(project, look.filter((d) => found.some((f) => f.side.deliveryId === d.id)), signal, (f, name) => say({ step: 'read', pct: Math.round(f * SEATS), name })), start = seats ? SEATS : 0

  // A model a thousand times smaller is all in one point, and there everything crosses everything and is drawn twice.
  const odd = new Set([...(seats?.values() ?? [])].flatMap((s) => s.odd ?? []))
  for (const f of [...found]) if (odd.has(f.side.deliveryId)) { notChecked.push({ side: f.side, why: 'units' }); found.splice(found.indexOf(f), 1) }

  // The small ones first: one that is too big must not leave the others without room.
  const order = [...found].sort((p, q) => p.blob.size - q.blob.size), bytes = order.reduce((n, f) => n + f.blob.size, 0) || 1
  let done = 0, room = MAX_FLOATS
  for (const f of order) {
    const at = (x: number): void => say({ step: 'read', pct: Math.round(start + ((done + f.blob.size * x) / bytes) * (100 - start)), name: f.side.fileName })
    at(0)
    try {
      f.file = (await work({ type: 'read', blob: f.blob, maxFloats: room, ...voids }, [], 'read', signal, (m) => { if (m.type === 'progress') at(m.f) })).file
      room -= f.file.positions.length
    } catch (e) {
      if (!(e instanceof Failed)) throw e
      notChecked.push({ side: f.side, why: e.why })
    }
    done += f.blob.size
    at(0)
  }
  return { found, notChecked, seats }
}

export async function runRoundClash(i: {
  project: Project; deliveryId: string; signal?: AbortSignal
  /** What was in the files, to follow the issues made from clashes. */
  onSeen?: (s: Seen) => void
  onProgress?: (p: { step: Step; pct: number; name?: string }) => void
}): Promise<ClashRun> {
  const from = Date.now(), say = i.onProgress ?? ((): void => {})
  const { found, notChecked, seats } = await readAll(i.project, sidesOf(i.project, i.deliveryId), say, i.signal)

  const steel = found.filter((f) => f.file).flatMap((f, d) => (f.file!.steel ? [{ d, n: f.file!.steel.length }] : []))
  const read = found.filter((f): f is typeof f & { file: ReadFile } => !!f.file), sides = read.map((f) => f.side), bare = read.flatMap((f) => f.file.noShape), noShapeOf: Record<string, number> = {}, normal = new Set<string>()
  for (const x of bare) noShapeOf[x.c] = (noShapeOf[x.c] ?? 0) + 1
  const arrived = arrivedIn(i.project, i.deliveryId, sides), again = arrived.length > 0 || isSiteOn()
  let placed: ReadFile[] | undefined
  let clashes: ClashRun['clashes'] = [], causes: ClashRun['causes'] = [], total = 0, byDesign: ClashRun['byDesign'], apart: ClashRun['apart']
  const seated = seats && sides.map((s): ClashSeat => { const { withId, odd: _odd, ...x } = seats.get(s.deliveryId) ?? { ok: false, say: 'unknown' as const, withId: undefined, odd: undefined }, w = sides.findIndex((y) => y.deliveryId === withId); return { ...x, ...(w >= 0 ? { with: w } : {}) } }), places = sides.map((_, d) => seated?.[d].p)
  if (read.length) {
    say({ step: 'cross', pct: 0 })
    const files = read.map((f) => f.file)
    const r = await work({ type: 'cross', files, sides, ...(places.some(Boolean) ? { places } : {}), ...(again ? { back: true as const } : {}) }, buffersOf(files), 'crossed', i.signal, (m) => {
      if (m.type === 'progress') say({ step: 'cross', pct: Math.round(m.f * 100) }); else if (m.type === 'grouping') say({ step: 'group', pct: 0 })
    })
    ;({ causes, total, files: placed } = r); ({ clashes, byDesign, apart } = r.crossed)
    for (const [a, g, b, h] of r.crossed.normal) if (g && h) normal.add(joined(`${sides[a].stream}|${g}`, `${sides[b].stream}|${h}`))
  }
  const run: ClashRun = {
    v: CLASH_RUN_VERSION, id: i.deliveryId, projectId: i.project.id, at: new Date().toISOString(), sides, ...(seated ? { seats: seated } : {}), clashes, total, ...(total > clashes.length ? { cut: true } : {}),
    causes, notChecked, noShape: bare.length, ...(bare.length ? { noShapeOf } : {}), ...(byDesign && Object.keys(byDesign).length ? { byDesign } : {}), ...(apart?.length ? { apart } : {}), ...(steel.length ? { steel } : {}), tolerance: TOLERANCE, ms: Date.now() - from,
  }
  if (i.signal?.aborted) throw stopped()
  const seen: Seen = {
    files: new Map(read.map(({ side, file }) => {
      const times = new Map<string, number>()
      for (const g of [...[...file.elements, ...file.noShape].map((e) => e.g), ...(file.steel ?? []), ...asksOf(file)]) if (g) times.set(g, (times.get(g) ?? 0) + 1)
      return [side.stream, { times, noShape: new Set(file.noShape.map((e) => e.g)), ...(file.steel || asksOf(file).length ? { out: new Set([...(file.steel ?? []), ...asksOf(file)]) } : {}) }]
    })),
    normal,
  }
  i.onSeen?.(seen)
  await keepClashRun(run, seen)
  // The clashes are kept already: whatever happens from here on, nobody loses them.
  if (placed && isSiteOn()) {
    const files = placed.map((file, d) => ({ d, stream: sides[d].stream, file }))
    // Nobody waits for it to have the clashes, and without it they are the same.
    try { run.holes = (await work({ type: 'holes', files }, arrived.length ? [] : buffersOf(placed), 'holes', i.signal, (m) => { if (m.type === 'progress') say({ step: 'holes', pct: Math.round(m.f * 100) }) })).holes } catch (e) { if (i.signal?.aborted || !(e instanceof Failed)) throw i.signal?.aborted ? stopped() : e }
    run.ms = Date.now() - from
    await keepClashRun(run, seen)
  }
  if (placed && arrived.length) {
    run.affected = await whoIs(i.project, arrived, sides, placed, say, i.signal)
    if (i.signal?.aborted) throw stopped()
    run.ms = Date.now() - from
    await keepClashRun(run, seen)
  }
  say({ step: 'group', pct: 100 })
  return run
}

/** What asks for a hole is in the file, and is not measured: an issue made of it is not told that it has been deleted. */
const asksOf = (f: ReadFile): string[] => (f.voids?.list ?? []).flatMap((h) => (h.asked ? [h.g] : []))

/** Versions that came less than this apart are one arrival: one search looks at all of them. */
const TOGETHER_MS = 3_600_000
interface Came { d: number; before: Delivery }
/** An option is measured against the version it would take the place of: that is what somebody has to decide. */
export const beforeOf = (p: Project, d: Delivery): Delivery | undefined => (isOption(streamOf(d)) && latestIn(p, officialOf(streamOf(d)))) || previous(p, d.id)
/** The sides that have just arrived over another version: the one that asks and the ones that came with it. */
export function arrivedIn(project: Project, deliveryId: string, sides: readonly ClashSide[]): Came[] {
  const own = project.deliveries.find((d) => d.id === deliveryId)
  if (!isSiteOn() || !own || sides.length < 2) return []
  return sides.flatMap((s, d) => {
    const it = project.deliveries.find((x) => x.id === s.deliveryId), before = it && beforeOf(project, it)
    return before && (it === own || Math.abs(Date.parse(it.at) - Date.parse(own.at)) < TOGETHER_MS) ? [{ d, before }] : []
  })
}

/** What each version that arrived did to the others. One that cannot be compared says why, and the rest go on. */
async function whoIs(project: Project, arrived: readonly Came[], sides: readonly ClashSide[], files: ReadFile[], say: Tell, signal: AbortSignal | undefined): Promise<Affected[]> {
  const out: Affected[] = []
  for (const { d, before } of arrived) {
    const from = { deliveryId: before.id, label: before.label, fileName: before.fileName }
    const tell = (f: number): void => say({ step: 'affected', pct: Math.round(((out.length + f) / arrived.length) * 100) })
    tell(0)
    let failed: Affected['failed']
    const waiting = lostIn(await allIssues().catch(() => []), project.id)
    try {
      // The version before goes where it went then: with the others of today, and what was said of its discipline.
      const versions = sides.flatMap((s, k) => (k === d ? [before] : project.deliveries.find((x) => x.id === s.deliveryId) ?? []))
      const kept = await keptFile(before.fileId), blob = kept ? await localCdeStore.getBlob(kept.id) : null, room = MAX_FLOATS - files.reduce((n, f) => n + f.positions.length, 0)
      if (!blob) failed = 'no-file'
      else if (blob.size > MAX_FILE) failed = 'too-big'
      else {
        const seats = await seatsFor(project, versions, signal, (f) => tell(f * 0.2)), place = seats?.get(before.id)?.p
        const old = (await work({ type: 'read', blob, maxFloats: room, voids: true }, [], 'read', signal, (m) => { if (m.type === 'progress') tell(0.2 + m.f * 0.4) })).file
        // Copied and not given away: another version that arrived needs them too, and a worker that dies takes nothing with it.
        const { measured } = await work({ type: 'affected', arrived: { d, stream: sides[d].stream, now: files[d], old }, others: files.flatMap((file, k) => (k === d ? [] : [{ d: k, stream: sides[k].stream, file }])), ...(place ? { place } : {}), ...(waiting.length ? { waiting } : {}) }, [], 'affected', signal, (m) => { if (m.type === 'progress') tell(0.6 + m.f * 0.4) })
        out.push({ d, from, ...(place ? { p: place } : {}), ...measured, items: measured.items.slice(0, MAX_AFFECTED), total: measured.items.length })
        continue
      }
    } catch (e) {
      if (signal?.aborted) throw stopped()
      failed = e instanceof Failed ? e.why : 'unreadable'
    }
    out.push({ d, from, failed, items: [], total: 0, counts: [], changed: 0 })
  }
  return out
}
