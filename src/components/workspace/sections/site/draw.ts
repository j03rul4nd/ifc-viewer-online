// What the plan on the screen and the plan on paper draw the same way.

import type { GroundTile } from '../../../../lib/evidence/ground'
import type { Name, Picture } from '../../../../lib/evidence/ground-paint'
import type { Drawn } from '../../../../lib/evidence/land'

export const RAD = Math.PI / 180
/** Length of what a photo looks at, and how near two photos are one mark: in pixels. */
export const CONE = 46, JOIN = 22
export const GLASS = /^IFCWINDOW/, STRUCTURE = /^IFC(WALL|COLUMN|CURTAINWALL|PLATE|MEMBER)/
export const cone = (x: number, y: number, deg: number, field: number, r: number): string => {
  const p = (a: number): string => `${(x + Math.sin(a * RAD) * r).toFixed(1)} ${(y - Math.cos(a * RAD) * r).toFixed(1)}`, half = Math.min(170, field) / 2
  return `M${x.toFixed(1)} ${y.toFixed(1)}L${p(deg - half)}A${r} ${r} 0 ${field > 180 ? 1 : 0} 1 ${p(deg + half)}Z`
}

/** What is looked at: its middle in metres of the project, pixels in a metre, its size in pixels, and how many real ones each of them is. */
export interface Look { cx: number; cy: number; k: number; w: number; h: number; dpr: number }
export interface Written { n: Name; x: number; y: number; angle: number; room: number }

/** Lays the tiles where they go, and gives back the names to write over them. `pieceOf`: its picture, or the one of a tile `more` levels over it. */
export function layTiles(c: CanvasRenderingContext2D, tiles: readonly GroundTile[], pieceOf: (t: GroundTile) => { pic: Picture; more: number } | null, { cx, cy, k, w, h, dpr }: Look): Written[] {
  const names: Written[] = []
  for (const t of tiles) {
    const got = pieceOf(t); if (!got) continue
    const { pic: p, more } = got, [a, b, e, d, x, y] = t.lay, X = (u: number, v: number): number => (x + a * u + e * v - cx) * k + w / 2, Y = (u: number, v: number): number => h / 2 - (y + b * u + d * v - cy) * k
    const parts = 2 ** more, side = p.side / parts, over = 0.6 / Math.max(1, Math.hypot(a, b) * k * dpr), row = t.y % parts, s = p.flip ? -1 : 1
    c.setTransform(a * k * dpr, -b * k * dpr, s * e * k * dpr, -s * d * k * dpr, X(0, p.flip ? 1 : 0) * dpr, Y(0, p.flip ? 1 : 0) * dpr)
    c.drawImage(p.image, (t.x % parts) * side, (p.flip ? parts - 1 - row : row) * side, side, side, -over, -over, 1 + 2 * over, 1 + 2 * over)
    if (!more) for (const q of p.names) {
      const px = X(q.u, q.v), py = Y(q.u, q.v), tx = q.to ? X(q.to.u, q.to.v) : px, ty = q.to ? Y(q.to.u, q.to.v) : py
      let angle = Math.atan2(ty - py, tx - px); if (Math.abs(angle) > Math.PI / 2) angle += Math.PI
      names.push({ n: q, x: (px + tx) / 2, y: (py + ty) / 2, angle: q.to ? angle : 0, room: q.to ? Math.hypot(tx - px, ty - py) : Infinity })
    }
  }
  return names
}

/** Marks that would be one over another are one, with its number. The chosen one is always alone. */
export function gather<M extends { id: string; at: { x: number; y: number }; /** The ones of one place are one mark, there. */ place?: { id: string; at: { x: number; y: number } } }>(marks: readonly M[], X: (x: number) => number, Y: (y: number) => number, chosen: string | null): Array<{ x: number; y: number; list: M[] }> {
  const out: Array<{ x: number; y: number; list: M[] }> = [], places = new Map<string, M[]>()
  for (const m of marks) if (m.place) { const l = places.get(m.place.id); if (l) l.push(m); else places.set(m.place.id, [m]) }
  // The bigger ones first: what is small and falls on them is counted in them, and they do not move.
  for (const l of [...places.values()].sort((a, b) => b.length - a.length)) { const x = X(l[0].place!.at.x), y = Y(l[0].place!.at.y), g = out.find((o) => Math.hypot(o.x - x, o.y - y) < JOIN); if (g) g.list.push(...l); else out.push({ x, y, list: [...l] }) }
  for (const m of marks) {
    if (m.place) continue
    const x = X(m.at.x), y = Y(m.at.y), g = m.id === chosen ? undefined : out.find((o) => o.list[0].id !== chosen && Math.hypot(o.x - x, o.y - y) < JOIN)
    if (g) g.list.push(m); else out.push({ x, y, list: [m] })
  }
  return out
}

/** The names of the data of the land that fit, none over another one. */
export function landNames(l: Pick<Drawn, 'names'>, X: (x: number) => number, Y: (y: number) => number, k: number, { w, h }: { w: number; h: number }): Array<{ text: string; x: number; y: number }> {
  const put: Array<{ text: string; x: number; y: number; r: number }> = []
  for (const n of l.names) {
    const r = n.text.length * 3.2, x = X(n.x), y = Y(n.y) + (n.wide === Infinity ? 19 : 4)
    if (x < r || y < 8 || x > w - r || y > h - 4 || r * 2 > n.wide * k || put.some((q) => Math.abs(q.x - x) < q.r + r + 4 && Math.abs(q.y - y) < 14)) continue
    put.push({ text: n.text, x, y, r }); if (put.length >= 200) break
  }
  return put
}

/** The most important first, none over another one, and a street once in each piece of screen. */
export function writeNames(c: CanvasRenderingContext2D, names: readonly Written[], dpr: number, w: number, h: number, dark: boolean, clear = true): void {
  if (clear) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height) }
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
    // theme-allow-color: a canvas cannot read the tokens; it is told which theme it is in
    c.strokeStyle = dark ? '#16181a' : '#fff'; c.lineWidth = 3.5; c.strokeText(n.text, 0, 0); c.fillStyle = dark ? '#c9cdd0' : '#4a4f52'; c.fillText(n.text, 0, 0)
  }
}
