// ─── The faces that a screen asks for ────────────────────────────────────────
// First the ones that are kept, all in one reading; then the ones that are not,
// one after another, away from the page. Two tabs do not make the same one twice:
// only the one that has the turn makes them, and looks again before each one.

import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { fileOf } from '../../evidence/store'
import { FACE_LOOK, makeFace, type Face, type Made } from './face'
import { faceKey, facesKept, keepFace, keepText, type KeptFace } from './faces-store'
import type { Text } from './texts'

export interface Asked { id: string; name: string }
const known = new Map<string, KeptFace>(), subs = new Set<() => void>(), waiting = new Map<string, Asked>()
let turn = 0, going = false, worker: Worker | null = null, quiet: ReturnType<typeof setTimeout> | undefined, count = 0, full = false
let told = false
/** Several that come together are told once, and with many on their way, a few times in a second: each time the page draws them. */
const tell = (): void => { if (told) return; told = true; setTimeout(() => { told = false; turn++; subs.forEach((f) => f()) }, waiting.size > 8 ? 400 : 30) }
/** More than this for one paper, and the next one goes on without it. */
const MOST_MS = 45_000

const fell = (w: Worker): void => { w.terminate(); if (worker === w) worker = null }
/** In its thread. `text`: only its words, of a long one. */
export function apart(blob: Blob, name: string): Promise<Made | null | 'slow' | 'no'>
export function apart(blob: Blob, name: string, text: true): Promise<Text | null | 'slow' | 'no'>
export function apart(blob: Blob, name: string, text?: true): Promise<unknown> {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.resolve('no')
  try { worker ??= new Worker(new URL('../../../workers/faces.worker.ts', import.meta.url), { type: 'module', name: 'faces' }) } catch { return Promise.resolve('no') }
  const w = worker, n = ++count
  return new Promise((res) => {
    const end = (x: unknown): void => { clearTimeout(t); w.removeEventListener('message', got); w.removeEventListener('error', bad); res(x) }
    const got = (e: MessageEvent<{ n: number; made: unknown }>): void => { if (e.data.n === n) end(e.data.made) }, bad = (): void => { fell(w); end('no') }
    const t = setTimeout(() => { fell(w); end('slow') }, MOST_MS)
    w.addEventListener('message', got); w.addEventListener('error', bad); w.postMessage({ n, blob, name, text })
  })
}
const nothing = (why: Face['why']): Made => ({ face: { look: FACE_LOOK, is: 'none', why } })
async function one(a: Asked): Promise<void> {
  const k = faceKey(a.id, a.name), had = (await facesKept([k])).get(k); if (had) { known.set(k, had); tell(); return }
  const blob = await fileOf(a.id, 'original') ?? await fileOf(a.id, 'work')
  // One that is not here may come later: nothing is kept of it.
  if (!blob) { known.set(k, (await facesKept([k], true)).get(k) ?? nothing('gone')); absent.set(k, a); look(); tell(); return }
  let made = await apart(blob, a.name)
  if (made === 'no' || made === null) made = await makeFace(blob, a.name)
  const { text, ...got } = made === 'slow' ? nothing('slow') : made ?? nothing('broken')
  if (text) await keepText(a.id, a.name, text)
  known.set(k, got); tell()
  // What opens it did not come: it is asked for again in a while, and nothing is kept.
  if (got.face.why === 'net') { late.set(k, a); wait(); return }
  if (!(await keepFace(k, got))) full = true
}
/** Shared by somebody, its line comes before its file: looked for while there is a page that shows it. */
const absent = new Map<string, Asked>(), LOOK_MS = 4000
let looks: ReturnType<typeof setTimeout> | undefined
function look(): void {
  if (looks !== undefined || !absent.size) return
  looks = setTimeout(() => { looks = undefined; void (async () => { if (subs.size) for (const [k, a] of [...absent]) if (await fileOf(a.id, 'original') ?? await fileOf(a.id, 'work')) { absent.delete(k); again(a) } })().finally(look) }, LOOK_MS)
}
const late = new Map<string, Asked>()
let tries = 0, waits: ReturnType<typeof setTimeout> | undefined
function wait(): void {
  clearTimeout(waits); if (tries > 5) return
  waits = setTimeout(() => { tries++; const l = [...late.values()]; late.clear(); if (worker) fell(worker); for (const a of l) { known.delete(faceKey(a.id, a.name)); waiting.set(faceKey(a.id, a.name), a) } void run() }, 3000 * (tries + 1))
}
async function run(): Promise<void> {
  if (going) return
  going = true; clearTimeout(quiet)
  const all = async (): Promise<void> => { while (waiting.size) { const [k, a] = waiting.entries().next().value!; try { if (!known.has(k)) await one(a) } catch { known.set(k, nothing('broken')); tell() } waiting.delete(k) } }
  try { if (typeof navigator !== 'undefined' && navigator.locks) await navigator.locks.request('ifc-paper-faces', all); else await all() } finally { going = false; tell(); quiet = setTimeout(() => { if (worker && !going) fell(worker) }, 20_000) }
}
async function ask(l: readonly Asked[]): Promise<void> {
  const want = l.filter((a) => !known.has(faceKey(a.id, a.name))); if (!want.length) return
  for (const [k, v] of await facesKept(want.map((a) => faceKey(a.id, a.name)))) known.set(k, v)
  for (const a of want) { const k = faceKey(a.id, a.name); if (!known.has(k)) waiting.set(k, a) }
  tell(); if (waiting.size) void run()
}
/** Tried again: the file came back, or there is network now. */
export const again = (a: Asked): void => { known.delete(faceKey(a.id, a.name)); void ask([a]) }
/** There are faces on their way: what can wait, waits. */
export const making = (): boolean => going || waiting.size > 0
/** One without waiting for a screen. */
export async function faceOf(a: Asked): Promise<KeptFace | null> { await ask([a]); const k = faceKey(a.id, a.name); while (waiting.has(k)) await new Promise((r) => setTimeout(r, 40)); return known.get(k) ?? null }

export interface Faces { of: (a: Asked) => KeptFace | null; /** Still to be made. */ left: number; /** They could not be kept, and will be made again the next time. */ full: boolean; turn: number }
export function useFaces(list: readonly Asked[]): Faces {
  const n = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => turn, () => 0), key = useMemo(() => list.map((a) => faceKey(a.id, a.name)).join(), [list])
  useEffect(() => { void ask(list) // eslint-disable-next-line react-hooks/exhaustive-deps -- by what is asked, not by which list it came in
  }, [key])
  return useMemo(() => ({ of: (a) => known.get(faceKey(a.id, a.name)) ?? null, left: list.filter((a) => !known.has(faceKey(a.id, a.name))).length, full, turn: n }), [list, n])
}
const urls = new Map<Blob, string>()
/** One address for each picture, as long as the page is open: they are small, and the same one is seen in several places. */
export function urlOf(b: Blob): string { let u = urls.get(b); if (!u) urls.set(b, u = URL.createObjectURL(b)); return u }
export const forgetFaces = (): void => { known.clear(); waiting.clear(); absent.clear() }
