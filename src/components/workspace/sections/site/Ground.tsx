// The ground under the plan: tiles on a canvas of its own, turned by the north
// of the project. It never empties while the new ones come: what it had, bigger
// or smaller, is seen until then. Names are written on top, always straight.

import { useEffect, useLayoutEffect, useRef } from 'react'
import { tilesFor, type GroundTile } from '../../../../lib/evidence/ground'
import { pictureOf, type GroundSource, type Name, type Picture } from '../../../../lib/evidence/ground-paint'
import type { Frame } from '../../../../lib/evidence/frame'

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
      const names: Array<{ n: Name; x: number; y: number; angle: number; room: number }> = []
      for (const t of tiles) {
        // Its own piece, or the part of a bigger one that covers it.
        let more = 0, p: Picture | null | undefined
        for (; more <= 6 && t.z - more >= 0; more++) { p = pieces.get(keyOf(t.z - more, t.x >> more, t.y >> more))?.pic; if (p) break }
        if (!p) continue
        if (!more) keep(keyOf(t.z, t.x, t.y), pieces.get(keyOf(t.z, t.x, t.y))!)
        const [a, b, e, d, x, y] = t.lay, X = (u: number, v: number): number => (x + a * u + e * v - cx) * k + w / 2, Y = (u: number, v: number): number => h / 2 - (y + b * u + d * v - cy) * k
        const parts = 2 ** more, side = p.side / parts, over = 0.6 / Math.max(1, Math.hypot(a, b) * k * dpr), row = t.y % parts, s = p.flip ? -1 : 1
        c.setTransform(a * k * dpr, -b * k * dpr, s * e * k * dpr, -s * d * k * dpr, X(0, p.flip ? 1 : 0) * dpr, Y(0, p.flip ? 1 : 0) * dpr)
        c.drawImage(p.image, (t.x % parts) * side, (p.flip ? parts - 1 - row : row) * side, side, side, -over, -over, 1 + 2 * over, 1 + 2 * over)
        if (!more) for (const q of p.names) {
          const px = X(q.u, q.v), py = Y(q.u, q.v), tx = q.to ? X(q.to.u, q.to.v) : px, ty = q.to ? Y(q.to.u, q.to.v) : py
          let angle = Math.atan2(ty - py, tx - px); if (Math.abs(angle) > Math.PI / 2) angle += Math.PI
          names.push({ n: q, x: (px + tx) / 2, y: (py + ty) / 2, angle: q.to ? angle : 0, room: q.to ? Math.hypot(tx - px, ty - py) : Infinity })
        }
      }
      write(n, names, dpr, w, h, dark)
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

/** The most important first, none over another one, and a street once in each piece of screen. */
function write(c: CanvasRenderingContext2D, names: Array<{ n: Name; x: number; y: number; angle: number; room: number }>, dpr: number, w: number, h: number, dark: boolean): void {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
  const put: Array<{ x: number; y: number; r: number; text: string }> = []
  for (const { n, x, y, angle, room } of [...names].sort((a, b) => b.n.rank - a.n.rank)) {
    if (x < 8 || y < 8 || x > w - 8 || y > h - 8) continue
    const size = Math.min(15, Math.max(11, n.size)); c.font = `500 ${size}px Geist, sans-serif`
    const wide = c.measureText(n.text).width
    if (wide > room + 12) continue
    const r = wide / 2, turned = Math.abs(Math.sin(angle)), hx = Math.abs(Math.cos(angle)) * r + turned * size, hy = turned * r + Math.abs(Math.cos(angle)) * size
    if (put.some((q) => (q.text === n.text && Math.hypot(q.x - x, q.y - y) < 260) || (Math.abs(q.x - x) < hx + q.r && Math.abs(q.y - y) < hy + 9))) continue
    put.push({ x, y, r: hx, text: n.text })
    c.setTransform(dpr * Math.cos(angle), dpr * Math.sin(angle), -dpr * Math.sin(angle), dpr * Math.cos(angle), x * dpr, y * dpr)
    c.strokeStyle = dark ? '#16181a' : '#fff'; c.lineWidth = 3.5; c.strokeText(n.text, 0, 0); c.fillStyle = dark ? '#c9cdd0' : '#4a4f52'; c.fillText(n.text, 0, 0)
  }
}
