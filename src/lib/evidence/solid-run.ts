// ─── The models of a project, open to be asked ───────────────────────────────
// What is at a point of a photo, which corner is under the pointer, what a photo
// sees. Reading them again takes seconds, so the last ones stay open a while.

import type { SolidAsk, SolidFile, SolidLeft, SolidOut } from '../../workers/solid.worker'
import type { CameraPair, PhotoCamera, Pose } from './camera'
import type { Placing } from './fit'
import type { Corner, moved, Pressed, sightIn } from './solid'

export interface Open {
  /** How many pieces came, and which versions did not. */
  ready: Promise<{ pieces: number; left: Array<SolidLeft | { d: string; why: 'no-file' }> }>
  press(camera: PhotoCamera, u: number, v: number): Promise<Pressed | null>
  corner(view: Pose, u: number, v: number, reach: [number, number]): Promise<Corner | null>
  /** Some that can be pressed there. */
  corners(view: Pose, apart: [number, number]): Promise<Array<{ u: number; v: number }>>
  sight(camera: PhotoCamera): Promise<ReturnType<typeof sightIn>>
  /** The GlobalId of all they have. */
  pieces(): Promise<string[]>
  moved(pairs: readonly CameraPair[]): Promise<ReturnType<typeof moved>>
  close(): void
}
export interface ToOpen { d: string; blob: () => Promise<Blob | null>; move: Placing | null }

/** `tell`: how much of it was read, from 0 to 1. */
export function openSolid(files: readonly ToOpen[], tell?: (f: number) => void): Open {
  const w = new Worker(new URL('../../workers/solid.worker.ts', import.meta.url), { type: 'module', name: 'solid' }), waiting = new Map<number, (v: unknown) => void>(), gone: Array<{ d: string; why: 'no-file' }> = []
  let n = 0, done: (v: Awaited<Open['ready']>) => void = () => undefined, over = false
  const ready = new Promise<Awaited<Open['ready']>>((res) => { done = res })
  const close = (): void => { over = true; w.terminate(); done({ pieces: 0, left: [] }); for (const f of waiting.values()) f(null); waiting.clear() }
  w.onmessage = (e: MessageEvent<SolidOut>) => { const m = e.data; if (m.type === 'progress') tell?.(m.f); else if (m.type === 'open') done({ pieces: m.pieces, left: [...m.left, ...gone] }); else { waiting.get(m.id)?.(m.value); waiting.delete(m.id) } }
  w.onerror = (e) => { e.preventDefault(); const why = /memory/i.test(e.message ?? '') ? 'too-big' as const : 'unreadable' as const; done({ pieces: 0, left: files.map(({ d }) => ({ d, why })) }); close() }
  void (async () => {
    const got: SolidFile[] = []
    for (const { d, blob, move } of files) { const b = await blob().catch(() => null); if (b) got.push({ d, blob: b, move: move && { ...move } }); else gone.push({ d, why: 'no-file' }) }
    if (!over) w.postMessage({ type: 'open', files: got })
  })()
  const ask = async <T>(a: SolidAsk, none: T): Promise<T> => { await ready; if (over) return none; const id = ++n; return new Promise((res) => { waiting.set(id, (v) => res((v as T | null) ?? none)); w.postMessage({ type: 'ask', id, ask: a }) }) }
  return { ready, close, press: (camera, u, v) => ask({ what: 'press', camera, u, v }, null), corner: (view, u, v, reach) => ask({ what: 'corner', view, u, v, reach }, null), corners: (view, apart) => ask({ what: 'corners', view, apart }, []), sight: (camera) => ask({ what: 'sight', camera }, []), pieces: () => ask({ what: 'pieces' }, []), moved: (pairs) => ask({ what: 'moved', pairs: [...pairs] }, []) }
}

/** With nobody looking at them any more. */
const REST_MS = 120_000
let kept: { key: string; open: Open; users: number; timer: ReturnType<typeof setTimeout> | null; f: number; hear: Set<(f: number) => void>; /** Nothing came: the next one that asks begins again. */ bad?: boolean } | null = null
/** The same ones are shared, and others take their place. */
export function borrowSolid(key: string, files: () => ToOpen[], tell: (f: number) => void): { open: Open; back: () => void } {
  if (kept?.key !== key || kept.bad) { kept?.open.close(); if (kept?.timer) clearTimeout(kept.timer); const k: NonNullable<typeof kept> = { key, users: 0, timer: null, f: 0, hear: new Set(), open: null as unknown as Open }; k.open = openSolid(files(), (f) => { k.f = f; for (const h of k.hear) h(f) }); void k.open.ready.then((g) => { if (!g.pieces) k.bad = true }); kept = k }
  const k = kept; k.users++; k.hear.add(tell); tell(k.f); if (k.timer) { clearTimeout(k.timer); k.timer = null }
  return { open: k.open, back: () => { k.hear.delete(tell); if (--k.users <= 0 && kept === k) k.timer = setTimeout(() => { k.open.close(); if (kept === k) kept = null }, REST_MS) } }
}
