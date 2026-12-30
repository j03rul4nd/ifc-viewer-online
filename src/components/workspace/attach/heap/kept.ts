// What came in together, kept so that it can be looked at and undone after the
// page is loaded again. Only what the summary says of each thing and where it
// went: the files are in their places. In the small notes of what is being done
// (round/doing), one row for each time.

import { evidenceOf, fileOf } from '../../../../lib/evidence/store'
import type { Thing } from '../../../../lib/workspace/heap/gather'
import type { Row } from '../../../../lib/workspace/heap/work'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { doing } from '../../sections/round/doing'
import { heapOf, heapsNow, onHeaps, put, type Heap } from './state'

const MARK = '#heap:'
/** Of each project: what came long ago is undone from its documents, one by one. */
const MOST = 12
export interface KeptHeap { id: string; projectId: string; since: string; /** The ZIP or the folder, when it was one. */ name: string; n: number; /** Its summary was closed by somebody: it does not come back by itself. */ closed?: true; heap: Heap }

/** The ZIP or the folder that all of it was in. */
export function nameOf(rows: readonly Pick<Row, 'path'>[]): string {
  const first = new Set(rows.map((r) => (r.path.includes('/') ? r.path.slice(0, r.path.indexOf('/')) : ''))), one = [...first][0]
  return first.size === 1 && one ? one : rows.length === 1 ? rows[0].path : ''
}
/** A model that was still being read when the page went is told by the queue of versions, that remembers it. */
const bare = (h: Heap): Heap => ({ ...h, at: null, state: 'done', rows: h.rows.map(({ thing: _, ...r }) => ({ ...r, thing: null, ...(r.line !== undefined ? { line: undefined, left: true as const } : {}) })) })
const mine = (projectId: string) => (x: KeptHeap): boolean => typeof x?.id === 'string' && x.id.startsWith(MARK) && x.projectId === projectId && typeof x.since === 'string' && Array.isArray(x.heap?.rows)
export async function keptOf(projectId: string): Promise<KeptHeap[]> {
  const all = (await doing<KeptHeap[]>('readonly', (os) => os.getAll())) ?? []
  return all.filter(mine(projectId)).sort((a, b) => b.since.localeCompare(a.since))
}
const drop = (ids: readonly string[]): Promise<unknown> => doing('readwrite', (os) => { for (const id of ids) os.delete(id) })
export const dropHeaps = async (projectId: string): Promise<void> => { const l = await keptOf(projectId); if (l.length) await drop(l.map((x) => x.id)) }

/** Something of it can still be taken back. */
const undoable = (h: Heap): boolean => h.rows.some((r) => !r.out && (r.put?.fresh || (r.version && 'deliveryId' in r.version && !r.version.had)))
let turn: Promise<unknown> = Promise.resolve()
const last = new Map<string, Heap>()
async function write(projectId: string, h: Heap, closed: boolean): Promise<void> {
  const id = `${MARK}${projectId}:${h.since}`
  if (h.state === 'undone' || !undoable(h)) { await drop([id]); return }
  await doing('readwrite', (os) => os.put({ id, projectId, since: h.since!, name: nameOf(h.rows), n: h.rows.length + h.junk, ...(closed ? { closed: true as const } : {}), heap: bare(h) } satisfies KeptHeap))
  const old = (await keptOf(projectId)).slice(MOST); if (old.length) await drop(old.map((x) => x.id))
}
/** Follows the heaps of this page. Called once, by whoever brings the first one or finds one kept. */
let on = false
export function keepHeaps(): void {
  if (on) return
  on = true
  onHeaps(() => {
    const now = heapsNow()
    for (const [p, h] of now) if (h.since && h !== last.get(p) && (h.state === 'done' || h.state === 'undone')) { last.set(p, h); turn = turn.then(() => write(p, h, false)).catch(() => undefined) }
    for (const [p, h] of [...last]) if (!now.has(p)) { last.delete(p); if (h.state !== 'undone') turn = turn.then(() => write(p, h, true)).catch(() => undefined) }
  })
}
/** For the tests, and for whoever asks right after. */
export const settled = (): Promise<unknown> => turn

/** Its file again, from where it is kept: what is a document here can still be laid as a plan, used as rules or put in another place. */
const again = (r: Row): Thing | null => {
  if (!r.put || r.place !== 'document') return null
  const { id } = r.put, open = async (): Promise<File> => { const b = await fileOf(id, 'original'); if (!b) throw new Error('gone'); return new File([b], r.name, { type: r.type ?? b.type }) }
  return { path: r.path, name: r.name, size: 1, head: async (n) => new Uint8Array(await (await open()).slice(0, n).arrayBuffer()), open }
}
/** Puts it back on the page of its project, as things are now: what somebody deleted since is not counted as if it was here. False when another one is on its way there. */
export async function bringBack(x: KeptHeap): Promise<boolean> {
  const e = await evidenceOf(x.projectId), here = new Set([...e.proofs, ...e.papers].map((p) => p.id)), versions = new Set(loadProjects().flatMap((p) => p.deliveries.map((d) => d.id)))
  if (!e.ok) return false
  const gone = (r: Row): boolean => (!!r.put && !here.has(r.put.id)) || (!!r.version && 'deliveryId' in r.version && !versions.has(r.version.deliveryId))
  const rows = x.heap.rows.map((r) => (gone(r) ? { ...r, put: undefined, version: undefined, out: true as const } : { ...r, thing: again(r) })), now = heapOf(x.projectId)
  if (now && (now.state === 'working' || now.state === 'undoing')) return false
  keepHeaps(); put(x.projectId, { ...x.heap, since: x.since, rows }); return true
}
/** Of the ones that nobody closed, the last one, while it is news. */
const NEWS_MS = 2 * 86_400_000
export async function comeBack(projectId: string, asked: string | null): Promise<void> {
  if (!asked && heapOf(projectId)) return
  const l = await keptOf(projectId), x = asked ? l.find((y) => y.since === asked) : !l[0]?.closed && l[0] && Date.now() - Date.parse(l[0].since) < NEWS_MS ? l[0] : undefined
  if (x && (asked ? heapOf(projectId)?.since !== asked : !heapOf(projectId))) await bringBack(x)
}
