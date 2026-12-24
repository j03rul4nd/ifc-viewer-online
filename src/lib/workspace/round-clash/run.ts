// ─── The clashes of a round ──────────────────────────────────────────────────
// The version whose round asks, and the latest of every other discipline, from
// the files kept on this device. One file at a time, each in a worker that is
// closed when it ends. A file that cannot be measured is named in `notChecked`;
// the others are measured all the same.

import type { RoundClashIn, RoundClashOut } from '../../../workers/round-clash.worker'
import { isSiteOn } from '../../evidence/flag'
import { localCdeStore } from '../cde/store'
import { officialOf, officialStreams } from '../projects/lines'
import { latestIn, streamOf, type Delivery, type Project } from '../projects/model'
import { keptFile } from '../projects/store'
import { MAX_FLOATS, TOLERANCE } from './basics'
import type { Seen } from './follow'
import { joined } from './pairs'
import { sameSigns } from './place'
import type { ReadFile } from './read'
import { keepClashRun } from './store'
import { CLASH_RUN_VERSION, type ClashRun, type ClashSeat, type ClashSide } from './types'

export { dropClashRuns, loadClashRun } from './store'

/** web-ifc needs several times the file, and a tab has 4 GB of WASM at the very most. */
export const MAX_FILE = 300 * 1024 * 1024
/** Opening a big file says nothing for minutes; longer than this it is not coming back. */
const SILENCE_MS = 300_000

/** Per cent of the reading that goes to seeing whether they fit together. */
const SEATS = 35

class Failed extends Error { constructor(readonly why: 'too-big' | 'unreadable', message: string) { super(message) } }
const stopped = (): DOMException => new DOMException('aborted', 'AbortError')

function work<K extends 'read' | 'crossed'>(msg: RoundClashIn, move: Transferable[], want: K, signal: AbortSignal | undefined, on: (m: RoundClashOut) => void): Promise<Extract<RoundClashOut, { type: K }>> {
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
export const isOfNow = (r: ClashRun, want: readonly string[], signs: ReadonlyMap<string, string>): boolean => {
  const has = [...r.sides, ...r.notChecked.map((x) => x.side)]
  return has.length === want.length && has.every((s) => want.includes(s.deliveryId)) && sameSigns(r, signs)
}

/**
 * Whether each model is where it goes, by delivery. Null with the site off:
 * then nobody has looked, and nothing is said of it. The facts of a file are
 * read once and kept; the first time it is a whole file more.
 */
async function seatsFor(project: Project, l: readonly Delivery[], signal: AbortSignal | undefined, say: (f: number, name: string) => void): Promise<Map<string, ClashSeat & { withId?: string }> | null> {
  if (!isSiteOn() || l.length < 2) return null
  try {
    const [{ inPlace, seatsNow }, { siteModelOf }] = await Promise.all([import('../../evidence/seats'), import('../../evidence/site-model')]); let n = 0
    const { seats, moves } = await seatsNow(project, l, async (d) => {
      const m = await siteModelOf(d.id, async () => { const k = await keptFile(d.fileId); return k ? localCdeStore.getBlob(k.id) : null }, { ...(signal ? { signal } : {}), tell: (f) => say((n + f) / l.length, d.fileName) })
      n++; return m
    })
    return new Map(seats.map((s) => {
      const { fit: f } = s, p = moves.get(streamOf(s.d)), m = f?.move, by = f?.far ?? (m ? Math.hypot(m.dx, m.dy, m.dz) : undefined)
      return [s.d.id, { ok: inPlace(s), say: f?.say ?? 'unknown', ...(p ? { p: { dx: p.dx, dy: p.dy, dz: p.dz, turnDeg: p.turnDeg, pivot: p.pivot } } : {}), ...(f?.likely ? { likely: true } : {}), ...(s.with ? { withId: s.with.id } : {}), ...(f?.turn ? { turn: f.turn } : {}), ...(by ? { by } : {}) }] as const
    }))
  } catch (e) { if (signal?.aborted) throw e; return new Map() }
}

export async function runRoundClash(i: {
  project: Project; deliveryId: string; signal?: AbortSignal
  /** What was in the files, to follow the issues made from clashes. */
  onSeen?: (s: Seen) => void
  onProgress?: (p: { step: 'read' | 'cross' | 'group'; pct: number; name?: string }) => void
}): Promise<ClashRun> {
  const from = Date.now(), say = i.onProgress ?? ((): void => {})
  const notChecked: ClashRun['notChecked'] = [], found: Array<{ side: ClashSide; blob: Blob; file?: ReadFile }> = []
  for (const d of sidesOf(i.project, i.deliveryId)) {
    const side: ClashSide = { deliveryId: d.id, stream: streamOf(d), label: d.label, fileName: d.fileName }
    const kept = await keptFile(d.fileId), blob = kept ? await localCdeStore.getBlob(kept.id) : null
    if (!blob) notChecked.push({ side, why: 'no-file' })
    else if (blob.size > MAX_FILE) notChecked.push({ side, why: 'too-big' })
    else found.push({ side, blob })
  }

  const seats = await seatsFor(i.project, found.map((f) => i.project.deliveries.find((d) => d.id === f.side.deliveryId)!), i.signal, (f, name) => say({ step: 'read', pct: Math.round(f * SEATS), name })), start = seats ? SEATS : 0

  // The small ones first: one that is too big must not leave the others without room.
  const order = [...found].sort((p, q) => p.blob.size - q.blob.size), bytes = order.reduce((n, f) => n + f.blob.size, 0) || 1
  let done = 0, room = MAX_FLOATS
  for (const f of order) {
    const at = (x: number): void => say({ step: 'read', pct: Math.round(start + ((done + f.blob.size * x) / bytes) * (100 - start)), name: f.side.fileName })
    at(0)
    try {
      f.file = (await work({ type: 'read', blob: f.blob, maxFloats: room }, [], 'read', i.signal, (m) => { if (m.type === 'progress') at(m.f) })).file
      room -= f.file.positions.length
    } catch (e) {
      if (!(e instanceof Failed)) throw e
      notChecked.push({ side: f.side, why: e.why })
    }
    done += f.blob.size
    at(0)
  }

  const steel = found.filter((f) => f.file).flatMap((f, d) => (f.file!.steel ? [{ d, n: f.file!.steel.length }] : []))
  const read = found.filter((f): f is typeof f & { file: ReadFile } => !!f.file), sides = read.map((f) => f.side), bare = read.flatMap((f) => f.file.noShape), noShapeOf: Record<string, number> = {}, normal = new Set<string>()
  for (const x of bare) noShapeOf[x.c] = (noShapeOf[x.c] ?? 0) + 1
  let clashes: ClashRun['clashes'] = [], causes: ClashRun['causes'] = [], total = 0, byDesign: ClashRun['byDesign'], apart: ClashRun['apart']
  const seated = seats && sides.map((s): ClashSeat => { const { withId, ...x } = seats.get(s.deliveryId) ?? { ok: false, say: 'unknown' as const, withId: undefined }, w = sides.findIndex((y) => y.deliveryId === withId); return { ...x, ...(w >= 0 ? { with: w } : {}) } }), places = sides.map((_, d) => seated?.[d].p)
  if (read.length) {
    say({ step: 'cross', pct: 0 })
    const files = read.map((f) => f.file)
    const r = await work({ type: 'cross', files, sides, ...(places.some(Boolean) ? { places } : {}) }, files.flatMap((f) => [f.positions.buffer, f.offsets.buffer, f.origins.buffer]), 'crossed', i.signal, (m) => {
      if (m.type === 'progress') say({ step: 'cross', pct: Math.round(m.f * 100) }); else if (m.type === 'grouping') say({ step: 'group', pct: 0 })
    })
    ;({ causes, total } = r); ({ clashes, byDesign, apart } = r.crossed)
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
      for (const g of [...[...file.elements, ...file.noShape].map((e) => e.g), ...(file.steel ?? [])]) if (g) times.set(g, (times.get(g) ?? 0) + 1)
      return [side.stream, { times, noShape: new Set(file.noShape.map((e) => e.g)), ...(file.steel ? { out: new Set(file.steel) } : {}) }]
    })),
    normal,
  }
  i.onSeen?.(seen)
  await keepClashRun(run, seen)
  say({ step: 'group', pct: 100 })
  return run
}
