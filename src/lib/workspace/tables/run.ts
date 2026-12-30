// ─── Asking for a table from a screen ─────────────────────────────────────────
// Brings the bytes from this browser and asks the desk, in its own thread. One
// minute after the last question it goes, and what it had in memory with it.

import { fileOf } from '../../evidence/store'
import { getSnapshotBlob } from '../round/store'
import type { ChangesAsk, Desk, Difference, FileRef, Look, LookAsk, RowsAsk, RowsOfElement, Why } from './desk'
import type { Leaf, LeafAsk } from './leaf'

type What = 'look' | 'lost' | 'rows' | 'changes' | 'leaf'
interface Given { what: 'file' | 'copy'; id: string; blob: Blob | null }
export interface Job { what: What; ask: LookAsk | RowsAsk | ChangesAsk | LeafAsk; given: Given[] }
export type Answer<T> = { ok: true; value: T } | { ok: false; why: Why }
interface Runner { ask: (j: Job) => Promise<Answer<unknown>>; had: Set<string>; stop: () => void }

const IDLE_MS = 60_000
let runner: Promise<Runner> | null = null, timer: ReturnType<typeof setTimeout> | undefined, busy = 0

async function here(): Promise<Runner> {
  const { createDesk, whyOf } = await import('./desk'), desk = createDesk()
  return { had: new Set(), stop: () => undefined, ask: async ({ what, ask, given }) => { for (const g of given) desk.give(g.what, g.id, g.blob); try { return { ok: true, value: await (desk[what] as (a: unknown) => ReturnType<Desk[What]>)(ask) } } catch (e) { return { ok: false, why: whyOf(e) } } } }
}
/** Null: the browser does not give it, or its file did not arrive. */
function apart(): Runner | null {
  if (typeof Worker === 'undefined') return null
  let w: Worker; try { w = new Worker(new URL('../../../workers/tables.worker.ts', import.meta.url), { type: 'module', name: 'tables' }) } catch { return null }
  const waiting = new Map<number, (a: Answer<unknown> | null) => void>(); let n = 0
  const fell = (): void => { const all = [...waiting.values()]; waiting.clear(); for (const f of all) f(null) }
  w.onmessage = (e: MessageEvent<Answer<unknown> & { n?: number }>) => { const { n: of } = e.data; if (of === undefined) { fell(); return } waiting.get(of)?.(e.data); waiting.delete(of) }
  w.onerror = fell
  return { had: new Set(), stop: () => w.terminate(), ask: async (j) => {
    const a = await new Promise<Answer<unknown> | null>((res) => { waiting.set(++n, res); w.postMessage({ ...j, n }) })
    if (a) return a
    // It fell, or it never came: the same is done here, slower for the page but done.
    w.terminate(); const r = await here(); runner = Promise.resolve(r); return r.ask({ ...j, given: await bring(j, new Set()) })
  } }
}
const start = async (): Promise<Runner> => apart() ?? here()
export function forgetTables(): void { clearTimeout(timer); void runner?.then((r) => r.stop()); runner = null }

const filesIn = ({ what, ask }: Pick<Job, 'what' | 'ask'>): string[] => (what === 'changes' ? [(ask as ChangesAsk).before.id, (ask as ChangesAsk).after.id] : [(ask as LookAsk | RowsAsk).file.id])
const copiesIn = ({ what, ask }: Pick<Job, 'what' | 'ask'>): readonly string[] => (what === 'leaf' ? [] : what === 'rows' ? [(ask as RowsAsk).copy] : (ask as LookAsk | ChangesAsk).copies)
/** What the desk does not have yet. One that was not here is looked for again: it may have come. */
async function bring(j: Pick<Job, 'what' | 'ask'>, had: Set<string>): Promise<Given[]> {
  const want = [...filesIn(j).map((id) => ({ what: 'file' as const, id })), ...copiesIn(j).map((id) => ({ what: 'copy' as const, id }))].filter((x) => !had.has(`${x.what}|${x.id}`))
  const got = await Promise.all(want.map(async (x): Promise<Given> => ({ ...x, blob: await (x.what === 'file' ? fileOf(x.id, 'original') : getSnapshotBlob(x.id)).catch(() => null) })))
  for (const g of got) if (g.blob) had.add(`${g.what}|${g.id}`)
  return got.filter((g) => g.blob)
}
async function ask<T>(what: What, a: Job['ask']): Promise<Answer<T>> {
  clearTimeout(timer); busy++
  try { const r = await (runner ??= start()); return (await r.ask({ what, ask: a, given: await bring({ what, ask: a }, r.had) })) as Answer<T> } finally { if (!--busy) timer = setTimeout(forgetTables, IDLE_MS) }
}

export const lookAt = (a: LookAsk): Promise<Answer<Look>> => ask('look', a)
export const lostRows = (a: LookAsk): Promise<Answer<string[][]>> => ask('lost', a)
export const rowsOfElement = (a: RowsAsk): Promise<Answer<RowsOfElement | null>> => ask('rows', a)
export const changesBetween = (a: ChangesAsk): Promise<Answer<Difference | 'no-sheet' | 'no-column'>> => ask('changes', a)
export const leafAt = (a: LeafAsk): Promise<Answer<Leaf>> => ask('leaf', a)
export type { FileRef }
