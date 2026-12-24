// The ground under the plan: tiles on a canvas of its own, turned by the north
// of the project. It never empties while the new ones come: what it had, bigger
// or smaller, is seen until then. Names are written on top, always straight.

import { useEffect, useLayoutEffect, useRef } from 'react'
import { tilesFor, type GroundTile } from '../../../../lib/evidence/ground'
import { pictureOf, type GroundSource, type Picture } from '../../../../lib/evidence/ground-paint'
import type { Frame } from '../../../../lib/evidence/frame'
import { layTiles, writeNames } from './draw'

export type GroundState = 'coming' | 'there' | 'offline' | 'silent'
interface Piece { pic: Picture | null; ok: boolean | null; /** When it failed: it is asked again later, and not all the time. */ at: number }

const KEPT = 160, AGAIN_MS = 20_000, WAIT_MS = 140
/** In the order they were last drawn. */
const pieces = new Map<string, Piece>()
function keep(key: string, p: Piece): void {
  pieces.delete(key); pieces.set(key, p)
  for (const [k, q] of pieces) { if (pieces.size <= KEPT) break; if (q.ok === null) continue; if (q.pic?.image instanceof ImageBitmap) q.pic.image.close(); pieces.delete(k) }
}

export default function Ground({ frame, source, opacity, dark, lang, cx, cy, k, w, h, onState }: { frame: Frame; source: GroundSource; opacity: number; dark: boolean; lang: string; /** Middle of the screen, in metres of the project. */ cx: number; cy: number; /** Pixels in a metre. */ k: number; w: number; h: number; onState: (s: GroundState) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null), draw = useRef<() => void>(() => undefined), told = useRef(onState)
  told.current = onState
  useLayoutEffect(() => {
    const el = canvas.current, up = top.current, c = el?.getContext('2d'), n = up?.getContext('2d'); if (!el || !up || !c || !n || !w || !h) return
    const dpr = Math.min(2, devicePixelRatio || 1), see = { x0: cx - w / 2 / k, x1: cx + w / 2 / k, y0: cy - h / 2 / k, y1: cy + h / 2 / k }
    const tiles = tilesFor(frame, see, k, source), keyOf = (z: number, x: number, y: number): string => `${source.id}|${dpr}|${z}/${x}/${y}`
    draw.current = () => {
      for (const e of [el, up]) if (e.width !== Math.round(w * dpr) || e.height !== Math.round(h * dpr)) { e.width = Math.round(w * dpr); e.height = Math.round(h * dpr) }
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height)
      // Its own piece, or the part of a bigger one that covers it.
      const names = layTiles(c, tiles, (t) => {
        for (let more = 0; more <= 6 && t.z - more >= 0; more++) { const key = keyOf(t.z - more, t.x >> more, t.y >> more), p = pieces.get(key); if (p?.pic) { if (!more) keep(key, p); return { pic: p.pic, more } } }
        return null
      }, { cx, cy, k, w, h, dpr })
      writeNames(n, names, dpr, w, h, dark)
    }
    draw.current()
    const tell = (): void => {
      const all = tiles.map((t) => pieces.get(keyOf(t.z, t.x, t.y))?.ok)
      told.current(!tiles.length || all.some((x) => x) ? 'there' : all.every((x) => x === false) ? (navigator.onLine ? 'silent' : 'offline') : 'coming')
    }
    tell()
    let on = true, frameId = 0
    const ask = (t: GroundTile): void => {
      const key = keyOf(t.z, t.x, t.y), had = pieces.get(key)
      if (had && (had.ok !== false || Date.now() - had.at < AGAIN_MS)) return
      const p: Piece = { pic: null, ok: null, at: 0 }
      keep(key, p)
      void pictureOf(source, t, dpr, lang).then((pic) => { p.pic = pic; p.ok = !!pic; p.at = Date.now(); if (!on) return; cancelAnimationFrame(frameId); frameId = requestAnimationFrame(() => draw.current()); tell() })
    }
    // Passing by a size on the way to another one asks for nothing.
    const timer = setTimeout(() => tiles.forEach(ask), WAIT_MS)
    const back = (): void => { for (const [u, p] of pieces) if (p.ok === false) pieces.delete(u); tiles.forEach(ask) }
    addEventListener('online', back)
    return () => { on = false; clearTimeout(timer); cancelAnimationFrame(frameId); removeEventListener('online', back) }
  }, [frame, source, cx, cy, k, w, h, dark, lang])
  useEffect(() => () => { draw.current = () => undefined }, [])
  return <>
    <canvas ref={canvas} aria-hidden data-testid="site-ground" className="absolute inset-0 block pointer-events-none" style={{ width: w, height: h, opacity }} />
    <canvas ref={top} aria-hidden className="absolute inset-0 block pointer-events-none" style={{ width: w, height: h, opacity: Math.min(1, opacity + 0.2) }} />
  </>
}
