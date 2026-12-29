// The models of today, open to be pressed. They are read when somebody asks for
// it, and shared by what asks for the same ones.

import { useEffect, useMemo, useRef, useState } from 'react'
import type { PhotoCamera } from '../../../../lib/evidence/camera'
import type { Placing } from '../../../../lib/evidence/fit'
import { signOf } from '../../../../lib/evidence/positions'
import type { Sight3 } from '../../../../lib/evidence/sees'
import { borrowSolid, type Open, type ToOpen } from '../../../../lib/evidence/solid-run'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { streamOf, type Delivery } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'

export const toOpen = (versions: readonly Delivery[], move: (stream: string) => Placing | null): ToOpen[] => versions.map((d) => ({ d: d.id, move: move(streamOf(d)), blob: async () => { const k = await keptFile(d.fileId); return k ? localCdeStore.getBlob(k.id) : null } }))
const keyOf = (versions: readonly Delivery[], move: (stream: string) => Placing | null): string => versions.map((d) => { const p = move(streamOf(d)); return `${d.id}~${p ? signOf(p) : ''}` }).join()
export interface Solids { open: Open | null; /** Null: they are still being read. */ got: Awaited<Open['ready']> | null; /** How much of them, from 0 to 1. */ f: number }

/** `on`: from when they are needed. */
export function useSolid(versions: readonly Delivery[], move: (stream: string) => Placing | null, on: boolean): Solids {
  const key = useMemo(() => keyOf(versions, move), [versions, move]), now = useRef({ versions, move }); now.current = { versions, move }
  const [state, set] = useState<Solids & { key: string }>({ key: '', open: null, got: null, f: 0 })
  useEffect(() => {
    if (!on || !key) return
    let live = true; const { open, back } = borrowSolid(key, () => toOpen(now.current.versions, now.current.move), (f) => { if (live) set((s) => ({ ...s, f })) })
    set((s) => ({ ...s, key, open, got: null })); void open.ready.then((got) => { if (live) set((s) => ({ ...s, got })) })
    return () => { live = false; back() }
  }, [key, on])
  return state.key === key ? state : { open: null, got: null, f: 0 }
}

export interface ToSee { id: string; camera: PhotoCamera; /** The versions it is looked at with. */ files: readonly Delivery[] }
/** What was worked out of each camera with each set of models: it does not change. */
const had = new Map<string, Sight3 | null>()
/** What each photo laid over the model has in sight. Without it: still being looked at. Null: some of its models could not be read. */
export function useSights(list: readonly ToSee[], move: (stream: string) => Placing | null, on: boolean): { of: ReadonlyMap<string, Sight3 | null>; /** From 0 to 1 of the models that are being read; null when there is nothing left. */ f: number | null } {
  const [n, tick] = useState(0), [f, setF] = useState<number | null>(null)
  const all = useMemo(() => list.map((x) => { const files = keyOf(x.files, move); return { ...x, files: x.files, with: files, key: `${files}|${JSON.stringify(x.camera)}` } }), [list, move]), sign = all.map((x) => x.key).join('\n'), now = useRef({ all, move }); now.current = { all, move }
  useEffect(() => {
    if (!on) return
    let live = true, back: (() => void) | null = null
    void (async () => {
      // Those of the same models together: only one set of them is open.
      for (const files of new Set(now.current.all.filter((x) => !had.has(x.key)).map((x) => x.with))) {
        const mine = now.current.all.filter((x) => x.with === files && !had.has(x.key)), b = borrowSolid(files, () => toOpen(mine[0].files, now.current.move), (v) => { if (live) setF(v) }); back = b.back
        const got = await b.open.ready, whole = got.pieces > 0 && !got.left.length, has = whole ? new Set(await b.open.pieces()) : null
        for (const x of mine) { if (!live) return; const l = has && await b.open.sight(x.camera); if (!live) return; if (had.size > 400) had.clear(); had.set(x.key, has && l && { has, seen: new Map(l.map((s) => [s.g, { sight: s.sight, metres: s.metres, d: s.d }])) }); tick((v) => v + 1) }
        b.back(); back = null
      }
      if (live) setF(null)
    })()
    return () => { live = false; back?.() }
  }, [sign, on])
  const of = useMemo(() => new Map(all.flatMap((x) => { const s = had.get(x.key); return s === undefined ? [] : [[x.id, s] as const] })), [all, n]) // eslint-disable-line react-hooks/exhaustive-deps
  return { of, f: on ? f : null }
}
