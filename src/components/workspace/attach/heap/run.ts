// ─── The heap of a project, while it goes in and after ───────────────────────
// It does not live in a page: going to another one stops nothing, and coming
// back finds it as it was. One for each project; what is dropped while one is
// working waits its turn and is told with it.

import { dropProofs, evidenceOf } from '../../../../lib/evidence/store'
import { gather, type Gathered } from '../../../../lib/workspace/heap/gather'
import { openedBy, usedOf } from '../../../../lib/workspace/heap/used'
import { keepPaper, keepPhotos, sortHeap, type Place, type Put, type Row } from '../../../../lib/workspace/heap/work'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import type { Grabbed } from '../../sections/round/grab'
import { session, type Line } from '../../sections/round/session'
import { keepHeaps, settled } from './kept'
import { change, heapOf, heapsNow, onHeaps, put, type Heap } from './state'
import { hasFolder, takeOut, takeVersions } from './versions'

export { tallyOf } from '../../../../lib/workspace/heap/tally'
export { heapOf, onHeaps, type Heap } from './state'

keepHeaps()
const stops = new Map<string, AbortController>(), turn = new Map<string, Promise<void>>()
export const closeHeap = (projectId: string): void => { const h = heapOf(projectId); if (h && h.state !== 'working' && h.state !== 'undoing') put(projectId, null) }
export const stopHeap = (projectId: string): void => stops.get(projectId)?.abort()

// ── Bringing it in ───────────────────────────────────────────────────────────

/** `got`: what the browser gave, or what was already read of it. */
export function bringHeap(got: Grabbed | Gathered, projectId: string): Promise<void> {
  // Read now: the browser forgets what was dropped.
  const read = 'junk' in got ? Promise.resolve(got) : gather(got), was = heapOf(projectId)
  if (was?.state === 'undoing') return new Promise<void>((res) => { const off = onHeaps(() => { if (heapOf(projectId)?.state !== 'undoing') { off(); res() } }) }).then(() => read).then((g) => bringHeap(g, projectId))
  // Told with the one before while that one has something on its way: it would be left with nobody to tell it.
  const queued = was?.state === 'working' || !!was?.rows.some((x) => x.line !== undefined)
  if (was?.state !== 'working') { stops.set(projectId, new AbortController()); put(projectId, queued ? { ...was!, state: 'working', at: null } : { state: 'working', at: null, rows: [], junk: 0, bare: false, since: new Date().toISOString() }) }
  const { signal } = stops.get(projectId)!
  // What was in when something broke: without it, that could not be undone.
  let broke = (): Partial<Heap> => ({})
  const next = (turn.get(projectId) ?? Promise.resolve()).then(async () => {
    const g = await read, before = queued ? heapOf(projectId) : null, first = before?.rows ?? [], base = first.length
    if (g.more) { change(projectId, { state: 'done', at: null, more: true }); return }
    const bare = before && base ? before.bare : !(await hasFolder(projectId)), show = (rows: readonly Row[]): Row[] => [...first, ...rows.map((r) => ({ ...r, id: r.id + base }))]
    change(projectId, { state: 'working', bare })
    const { rows, junk } = await sortHeap(g, { projectId, by: loadPerson(), lang: typeof document === 'undefined' ? '' : document.documentElement.lang, signal, tell: (rows, at) => { broke = () => ({ rows: show(rows.map((r) => (r.put || r.no || r.of ? r : { ...r, left: true as const }))) }); change(projectId, { at }) } }), all = show(rows)
    broke = () => ({})
    change(projectId, { rows: all, junk: (before?.junk ?? 0) + junk })
    await giveVersions(projectId, all.slice(base).filter((r) => r.place === 'version' && !r.no && !r.of && !r.left).map((r) => r.id), signal)
    change(projectId, { state: 'done', at: null })
  }).catch(() => change(projectId, { ...broke(), state: 'done', at: null, stuck: true }))
  turn.set(projectId, next)
  return next
}

// ── Its models, that go on in the queue of versions ──────────────────────────

const set = (projectId: string, id: number, p: Partial<Row>): void => { const h = heapOf(projectId); if (h) put(projectId, { ...h, rows: h.rows.map((r) => (r.id === id ? { ...r, ...p } : r)) }) }

async function giveVersions(projectId: string, ids: readonly number[], signal?: AbortSignal): Promise<void> {
  const rows = heapOf(projectId)!.rows.filter((r) => ids.includes(r.id)); if (!rows.length) return
  for (const { row, line } of await takeVersions(projectId, rows, signal)) set(projectId, row.id, line === null ? (signal?.aborted ? { left: true } : { no: 'damaged' }) : { line, version: undefined })
  watch()
}
let watching = false
const ending = new Set<number>()
function watch(): void { if (!watching) { watching = true; session.subscribe(look) } look() }
/** One that is here already is not asked about: with sixty things, that is not a question. */
const twinOf = (l: Line): Line['result'] => { const p = l.state === 'asking' ? l.opened?.proposal : undefined; return p?.kind === 'twin' ? { projectId: p.projectId, deliveryId: p.deliveryId, kept: true } : undefined }
function look(): void {
  const lines = new Map(session.get().map((l) => [l.id, l]))
  for (const [projectId, h] of heapsNow()) for (const r of h.rows) {
    if (r.line === undefined || ending.has(r.line)) continue
    const l = lines.get(r.line), twin = l && twinOf(l); if (l && l.state !== 'done' && l.state !== 'failed' && !twin) continue
    const line = r.line; ending.add(line); void ended(projectId, r, l, twin).finally(() => ending.delete(line))
    // What could be kept only in part is also said there, with what to do.
    if (l && l.result?.kept !== false && l.trouble !== 'no-round') queueMicrotask(() => session.close(line))
  }
}
async function ended(projectId: string, r: Row, l: Line | undefined, twin: Line['result']): Promise<void> {
  const v = twin ?? l?.result, had = !!twin || l?.trouble === 'twin' || !!v?.filled
  // Whoever hears that it ended asks whether it is of a heap: until then it is.
  await Promise.resolve()
  const own = v && !had ? await openedBy(v.deliveryId).catch(() => []) : []
  // It was a document until it was a version.
  if (v && r.put?.fresh) await dropProofs(projectId, [r.put.id])
  const back = !v && r.put
  set(projectId, r.id, { line: undefined, ...(back ? { place: 'document' } : { put: undefined }), version: v ? { projectId: v.projectId, deliveryId: v.deliveryId, ...(had ? { had: true as const } : {}), ...(own.length ? { issues: own } : {}) } : back ? undefined : { said: l?.trouble ?? 'stopped' } })
}

/** The models that are still being read: what is waiting is taken out, and the one that is being made ends first, because it cannot be known if it was born. */
async function settle(projectId: string): Promise<void> {
  for (const r of heapOf(projectId)?.rows ?? []) { const l = session.get().find((x) => x.id === r.line); if (l && (l.state === 'waiting' || l.state === 'asking')) session.close(l.id) }
  await new Promise<void>((res) => { const free = (): boolean => !heapOf(projectId)?.rows.some((r) => r.line !== undefined); if (free()) { res(); return } const off = onHeaps(() => { if (free()) { off(); res() } }) })
}

// ── Undo ─────────────────────────────────────────────────────────────────────

const freshOf = (rows: readonly Row[]): Row[] => rows.filter((r) => r.put?.fresh)
/** Takes away what was not here before, and nothing else. Gives the names of what stays because somebody has used it since. */
export async function undoHeap(projectId: string): Promise<string[]> {
  if (heapOf(projectId)?.state !== 'done') return []
  change(projectId, { state: 'undoing', stuck: undefined, undid: true })
  try {
    await settle(projectId)
    const h = heapOf(projectId)!, stay: string[] = []; let stuck = false
    // The last one first: the one before it has nothing after it then.
    for (const r of h.rows.filter((x) => x.version && 'deliveryId' in x.version && !x.version.had).sort((a, b) => lateness(b) - lateness(a))) {
      const x = await takeOut(r.version as { projectId: string; deliveryId: string }, !h.bare).catch(() => 'failed' as const)
      if (x === 'used') stay.push(r.name); else if (x === 'failed') stuck = true; else set(projectId, r.id, { version: undefined, out: true })
    }
    const mine = freshOf(h.rows), linked = await usedOf(projectId, mine.map((r) => r.put!.id)), used = linked && new Set([...linked, ...mine.flatMap((r) => (h.used?.includes(r.id) ? [r.put!.id] : []))]), go = used ? mine.filter((r) => !used.has(r.put!.id)) : []
    if (!used) stuck = true; else stay.push(...mine.filter((r) => used.has(r.put!.id)).map((r) => r.name))
    if (go.length && !(await dropProofs(projectId, go.map((r) => r.put!.id)))) stuck = true
    else { const gone = new Set(go.map((r) => r.id)); change(projectId, { rows: heapOf(projectId)!.rows.map((r) => (gone.has(r.id) ? { ...r, put: undefined, out: true } : r)) }) }
    change(projectId, stuck ? { state: 'done', stuck: true } : { state: 'undone', stay })
    await settled()
    return stay
  } catch { change(projectId, { state: 'done', stuck: true }); return [] }
}
const lateness = (r: Row): number => { const v = r.version as { projectId: string; deliveryId: string }; return loadProjects().find((p) => p.id === v.projectId)?.deliveries.findIndex((d) => d.id === v.deliveryId) ?? -1 }

// ── Put right ────────────────────────────────────────────────────────────────

/** Where a thing can go. The rest was not of it, or nobody would know what to do with it there. */
export function placesFor(r: Row): Place[] {
  if (r.of || r.left || !r.thing || !r.thing.size || r.line !== undefined || (r.put && !r.put.fresh) || (r.version && 'had' in r.version)) return []
  return [...(r.kind === 'model' ? ['version' as const] : []), ...(r.kind === 'photo' || r.kind === 'picture' ? ['photo' as const] : []), 'document', 'none']
}
/** Each one to where somebody says. Gives the names of the ones that could not be moved: they stay where they were. */
export async function putRight(projectId: string, to: ReadonlyMap<number, Place>): Promise<string[]> {
  const bad: string[] = [], by = loadPerson(), models: number[] = []
  for (const [id, place] of to) {
    const h = heapOf(projectId), r = h?.rows.find((x) => x.id === id); if (!h || !r || !placesFor(r).includes(place) || (r.place === place && !r.out && !r.no && !(r.version && 'said' in r.version))) continue
    const e = await evidenceOf(projectId), had = new Set([...e.proofs, ...e.papers].map((p) => p.id)), keep = async (p: Place): Promise<Put | null> => { const x = p === 'photo' ? (await keepPhotos(projectId, [r], by, had))[0] : await keepPaper(projectId, r, by, had); return x && typeof x === 'object' ? x : null }
    if (r.put) {
      // What somebody has said of it would go with it.
      if (!e.ok || h.used?.includes(id) || (await usedOf(projectId, [r.put.id]))?.has(r.put.id) !== false) { bad.push(r.name); continue }
      if (place === 'version') { models.push(id); continue }
      if (!(await r.thing!.open().then(() => true, () => place === 'none')) || !(await dropProofs(projectId, [r.put.id]))) { bad.push(r.name); continue }
      had.delete(r.put.id)
      const x = place === 'none' ? null : await keep(place), back = !x && place !== 'none' ? await keep(r.place) : null
      if (back) bad.push(r.name)
      set(projectId, id, back ? { put: back } : place === 'none' ? { put: undefined, place, out: true } : x ? { put: x, place } : { put: undefined, no: 'no-room' })
      continue
    }
    if (place === 'version') { models.push(id); continue }
    const v = r.version && 'deliveryId' in r.version ? r.version : null, x = place === 'none' ? null : await keep(place)
    if (place !== 'none' && !x) { bad.push(r.name); continue }
    if (v && (await takeOut(v, !h.bare).catch(() => 'failed')) !== 'ok') { if (x?.fresh) await dropProofs(projectId, [x.id]); bad.push(r.name); continue }
    set(projectId, id, { place, version: undefined, no: undefined, out: place === 'none' ? true : undefined, ...(x ? { put: x } : {}) })
  }
  if (models.length) { const h = heapOf(projectId)!; put(projectId, { ...h, rows: h.rows.map((r) => (models.includes(r.id) ? { ...r, place: 'version' as const, out: undefined, no: undefined } : r)) }); await giveVersions(projectId, models) }
  return bad
}
