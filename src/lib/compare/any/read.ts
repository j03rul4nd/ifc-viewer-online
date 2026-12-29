// ─── Each version is read once ───────────────────────────────────────────────
// What was read stays while the page is open, so going from one version to
// another, or comparing again, reads nothing. Reading starts when the question
// opens, before anybody has answered it.

import { readIfcHeader } from '../../ifc-header'
import { createIfcConvertPool, type IfcConvertPool } from '../../loading/ifc-convert-pool'
import { hasHoles, isCutShort, readProjectGid } from '../../workspace/round/facts'
import { snapshotIfc } from '../snapshot-runner'
import type { ModelSnapshot } from '../types'
import { skim, type Skim } from './skim'
import type { Version } from './version'

/** Why a version could not be read. The first three are of the file; the last one, of the computer. */
export type Unread = 'no-file' | 'not-ifc' | 'cut-short' | 'unreadable' | 'too-big'
export class UnreadError extends Error { constructor(readonly why: Unread) { super(why) } }

export interface Look { skim: Skim; gid: string | null; /** What the file says of when it was made. */ made?: string }

const MB = 1024 * 1024
const memory = (): number => (typeof navigator === 'undefined' ? 8 : (navigator as { deviceMemory?: number }).deviceMemory ?? 8)
/** Bytes of IFC opened at once: each one takes several times its size. */
const atOnce = (): number => (memory() >= 8 ? 200 * MB : 60 * MB)
/** Over this, or with little memory, the 3D waits for a button. */
export const isHeavy = (size: number): boolean => size > (memory() >= 8 ? 100 : 40) * MB

// ── A lane for what fills the memory ─────────────────────────────────────────

let open = 0
const waiting: Array<{ size: number; go: () => void }> = []
const next = (): void => { while (waiting.length && (open === 0 || open + waiting[0].size <= atOnce())) { const w = waiting.shift()!; open += w.size; w.go() } }
async function lane<T>(size: number, f: () => Promise<T>): Promise<T> {
  await new Promise<void>((go) => { waiting.push({ size, go }); next() })
  try { return await f() } finally { open -= size; next() }
}

// ── What was read ────────────────────────────────────────────────────────────

/** A failure is not kept: the file may be there the next time. */
function kept<T>(m: Map<string, Promise<T>>, k: string, f: () => Promise<T>, max = 8): Promise<T> {
  const had = m.get(k)
  if (had) { m.delete(k); m.set(k, had); return had }
  const p = f()
  m.set(k, p)
  p.catch(() => { if (m.get(k) === p) m.delete(k) })
  for (const old of m.keys()) { if (m.size <= max) break; m.delete(old) }
  return p
}
const looks = new Map<string, Promise<Look>>(), models = new Map<string, Promise<ModelSnapshot>>(), shapes = new Map<string, Promise<Uint8Array>>()
const progress = new Map<string, Set<(n: number) => void>>()
const tell = (k: string, n: number): void => progress.get(k)?.forEach((f) => f(n))
function hear(k: string, f?: (n: number) => void): () => void {
  if (!f) return () => {}
  const s = progress.get(k) ?? new Set(); s.add(f); progress.set(k, s)
  return () => { s.delete(f); if (!s.size) progress.delete(k) }
}

async function bytesOf(v: Version): Promise<Uint8Array> {
  const b = await v.bytes().catch(() => null)
  if (!b?.byteLength) throw new UnreadError('no-file')
  if (!/ISO-10303-21/.test(new TextDecoder('latin1').decode(b.subarray(0, 2048)))) throw new UnreadError('not-ifc')
  if (isCutShort(b)) throw new UnreadError('cut-short')
  return b
}

/** A fraction of a second, whatever its size. Throws UnreadError. */
export const lookOf = (v: Version): Promise<Look> => kept(looks, v.key, async () => {
  const b = await bytesOf(v), when = readIfcHeader(b)?.name?.timestamp ?? ''
  return { skim: skim(b), gid: readProjectGid(b), ...(/^(19|20)\d\d-\d\d-\d\dT\d\d:\d\d/.test(when) ? { made: when.slice(0, 19) } : {}) }
})

const jobs = new Set<AbortController>()
/** Stops what is being read. What was read stays. */
export function stopReading(): void { for (const j of jobs) j.abort(); jobs.clear() }
async function job<T>(f: (s: AbortSignal) => Promise<T>): Promise<T> { const c = new AbortController(); jobs.add(c); try { return await f(c.signal) } finally { jobs.delete(c) } }

/** All its elements, with their shape measured. Throws UnreadError, or AbortError. */
export async function modelOf(v: Version, onPct?: (n: number) => void): Promise<ModelSnapshot> {
  const off = hear(v.key, onPct)
  try {
    return await kept(models, v.key, () => job((signal) => lane(v.size, async () => {
      if (signal.aborted) throw new DOMException('aborted', 'AbortError')
      const have = await v.snapshot?.(signal, (n) => tell(v.key, n)).catch((e) => { if (signal.aborted) throw e; return null })
      // Read before units were: read again from its file, when it is here.
      if (have?.unit) return have
      const b = have ? await v.bytes().catch(() => null) : await bytesOf(v)
      if (!b) return have!
      let s: ModelSnapshot
      try { s = await snapshotIfc({ fileName: v.fileName, buffer: b, exact: true }, (n) => tell(v.key, n), signal) } catch (e) {
        if (signal.aborted) throw e
        const said = e instanceof Error ? e.message : String(e)
        throw new UnreadError(hasHoles(b) ? 'cut-short' : /memory|alloc|abort\(|timeout|unreachable|out of bounds|array buffer/i.test(said) ? 'too-big' : 'unreadable')
      }
      if (!s.elements.length) throw new UnreadError('unreadable')
      return s
    })))
  } finally { off() }
}

let pool: IfcConvertPool | null = null
/** What the viewer draws. Three versions at most: they are the size of the file. */
export async function shapesOf(v: Version, onPct?: (n: number) => void): Promise<Uint8Array> {
  const k = `3d:${v.key}`, off = hear(k, onPct)
  try {
    return await kept(shapes, v.key, async () => {
      // Already made by the viewer: it costs nothing and waits for nobody.
      const have = await v.fragments?.().catch(() => null)
      if (have?.byteLength) return have
      return job((signal) => lane(v.size, async () => {
        if (signal.aborted) throw new DOMException('aborted', 'AbortError')
        const b = await bytesOf(v)
        pool ??= createIfcConvertPool()
        const r = await pool.convert({ file: new Blob([b as BlobPart]), fileName: v.fileName, signal, onProgress: (p) => tell(k, Math.round(p.fraction * 100)) })
        // Written before it is drawn: who draws takes the memory away with it.
        await v.keep?.({ fragments: r.fragments, ...(r.undrawn ? { undrawn: r.undrawn } : {}) }).catch(() => undefined)
        return new Uint8Array(r.fragments)
      }))
    }, 6)
  } finally { off() }
}
export const has3d = (v: Version): boolean => shapes.has(v.key)
/** For the tests. */
export function forgetAll(): void { stopReading(); looks.clear(); models.clear(); shapes.clear() }
