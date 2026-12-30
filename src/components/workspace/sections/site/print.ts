// The plan on a page: what is on the screen, at a scale that a ruler can check,
// with its north, its date and whose map it is. Always light: it is for paper.

import { scaleBar, tilesFor } from '../../../../lib/evidence/ground'
import { pictureOf, type GroundSource, type Picture } from '../../../../lib/evidence/ground-paint'
import { pageFor, type Page } from '../../../../lib/evidence/page'
import type { Frame } from '../../../../lib/evidence/frame'
import type { Plan } from '../../../../lib/evidence/plan'
import type { Place } from '../../../../lib/evidence/rooms'
import { cone, CONE, gather, GLASS, landNames, layTiles, STRUCTURE, writeNames } from './draw'
import type { LandOn } from './Lands'
import type { Mark, OverMap, Seen, Sheet } from './PlanView'

export interface Print {
  plan: Plan; marks: readonly Mark[]; places: readonly Place[]; room: string | null; wall: string | null; sheets: readonly Sheet[]; lands: readonly LandOn[]; /** Over the ground, the lowest first. */ maps?: readonly OverMap[]
  seen: Seen; frame: Frame | null; source: GroundSource | null; opacity: number; paper: Page['name']; lang: string
  title: string; under: string; date: string
  /** Under the plan, each in its own lines. The scale is known when the page is made. */
  notes: (scale: string, missing: number, ground: boolean) => string[]
  north: string; noNorth: string; metres: (m: number) => string
}
export interface Printed { canvas: HTMLCanvasElement; page: Page; /** Pieces of the ground and sheets that did not come. */ missing: number }

const DPI = 200, MM = DPI / 25.4, CSS = 96 / 25.4, INK = '#1c1f20', DIM = '#5b6265', FAINT = '#a3a9ac', ACCENT = '#00696A', LAND = '#2F6FB0'
const sheetOf = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const e = document.createElement('canvas'); e.width = Math.round(w); e.height = Math.round(h); const c = e.getContext('2d'); if (!c) throw new Error('no canvas'); return [e, c] }
const loaded = async (url: string): Promise<HTMLImageElement | null> => { const i = new Image(); i.src = url; try { await i.decode(); return i } catch { return null } }

export async function printPlan(p: Print): Promise<Printed> {
  // The names are measured before they are written: their letters have to be here.
  await document.fonts?.ready
  const page = pageFor(p.seen.w, p.seen.h, p.paper), w = page.box.w * CSS, h = page.box.h * CSS, k = (1000 / page.scale) * CSS, { cx, cy } = p.seen, dpr = DPI / 96, look = { cx, cy, k, w, h, dpr }
  const [map, c] = sheetOf(w * dpr, h * dpr), X = (x: number): number => (x - cx) * k + w / 2, Y = (y: number): number => h / 2 - (y - cy) * k, plain = (): void => c.setTransform(dpr, 0, 0, dpr, 0, 0)
  let missing = 0, came = false
  c.fillStyle = '#fff'; c.fillRect(0, 0, map.width, map.height)

  for (const under of p.frame ? [...(p.source ? [{ source: p.source, opacity: p.opacity }] : []), ...(p.maps ?? [])] : []) {
    const tiles = tilesFor(p.frame!, { x0: cx - w / 2 / k, x1: cx + w / 2 / k, y0: cy - h / 2 / k, y1: cy + h / 2 / k }, k, under.source), pics = new Map<string, Picture>(), rest = [...tiles]
    // Six at a time: it is somebody else's server.
    await Promise.all(Array.from({ length: 6 }, async () => { for (let t = rest.pop(); t; t = rest.pop()) { const pic = await pictureOf(under.source, t, dpr, p.lang); if (pic) { pics.set(t.key, pic); came = true } else missing++ } }))
    const [ground, g] = sheetOf(map.width, map.height), names = layTiles(g, tiles, (t) => { const pic = pics.get(t.key); return pic ? { pic, more: 0 } : null }, look)
    c.globalAlpha = under.opacity; c.drawImage(ground, 0, 0); c.globalAlpha = Math.min(1, under.opacity + 0.2); writeNames(c, names, dpr, w, h, false, false); c.globalAlpha = 1
    for (const { image } of pics.values()) if (image instanceof ImageBitmap) image.close()
  }
  const [ox, oy] = p.plan.origin
  for (const s of p.sheets) {
    const pic = s.url ? await loaded(s.url) : null; if (s.url && !pic) { missing++; continue }
    const q = s.placement, a = (Math.cos(q.rotation) * q.scale) / 1000, n = (Math.sin(q.rotation) * q.scale) / 1000
    const H = 1000 * s.tall, z = s.seat, u = s.cut
    c.save(); plain(); c.transform(k, 0, 0, -k, X(0), Y(0)); if (z) c.transform(z.a.x / 1000, z.a.y / 1000, z.d.x / H, z.d.y / H, z.o.x, z.o.y); else c.transform(a, n, n, -a, q.x, q.y)
    if (u) { c.beginPath(); c.rect(u[0] * 1000, u[1] * H, (1 - u[0] - u[2]) * 1000, (1 - u[1] - u[3]) * H); c.clip() }
    c.globalAlpha = s.opacity
    if (pic) { c.globalCompositeOperation = s.ink ? 'multiply' : 'source-over'; c.drawImage(pic, 0, 0, 1000, 1000 * s.tall); c.globalCompositeOperation = 'source-over' }
    else { c.beginPath(); for (let i = 0; i < s.lines.length; i += 4) { c.moveTo(s.lines[i] * 1000, -s.lines[i + 1] * 1000); c.lineTo(s.lines[i + 2] * 1000, -s.lines[i + 3] * 1000) } plain(); c.strokeStyle = '#b45309'; c.lineWidth = 1; c.stroke() }
    c.restore(); c.globalAlpha = 1
  }

  c.lineJoin = 'round'
  for (const l of p.lands) {
    const at = new DOMMatrix([k, 0, 0, -k, X(ox), Y(oy)]), path = (d: string): Path2D => { const q = new Path2D(); q.addPath(new Path2D(d), at); return q }, areas = path(l.areas), all = path(l.areas + l.lines)
    plain(); if (p.source) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 4; c.stroke(all) }
    c.globalAlpha = 0.05; c.fillStyle = LAND; c.fill(areas, 'evenodd'); c.globalAlpha = 1; c.strokeStyle = LAND; c.lineWidth = 1.6; c.stroke(all)
  }
  plain(); c.lineCap = 'round'
  const L = p.plan.lines, lines = (which: (e: Plan['elements'][number]) => boolean, colour: string, wide: number): void => { c.beginPath(); for (let i = 0; i < p.plan.of.length; i++) if (which(p.plan.elements[p.plan.of[i]])) { c.moveTo(X(L[i * 4] + ox), Y(L[i * 4 + 1] + oy)); c.lineTo(X(L[i * 4 + 2] + ox), Y(L[i * 4 + 3] + oy)) } c.strokeStyle = colour; c.lineWidth = wide; c.stroke() }
  if (p.source || p.sheets.length) lines((e) => GLASS.test(e.c) || STRUCTURE.test(e.c), 'rgba(255,255,255,.8)', 4)
  lines((e) => !GLASS.test(e.c) && !STRUCTURE.test(e.c), FAINT, 0.6); lines((e) => GLASS.test(e.c), DIM, 0.8); lines((e) => STRUCTURE.test(e.c), INK, 1.3)
  if (p.wall) lines((e) => e.g === p.wall, ACCENT, 4)

  const say = (text: string, x: number, y: number, bold = false, colour = DIM): void => { c.font = `${bold ? 600 : 400} 11px Geist, sans-serif`; c.textAlign = 'center'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeText(text, x, y); c.fillStyle = colour; c.fillText(text, x, y) }
  for (const l of p.lands) {
    for (const q of l.points) { const x = X(q.x), y = Y(q.y); c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 5); c.lineTo(x - 5, y); c.closePath(); c.fillStyle = LAND; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke() }
    for (const n of landNames(l, X, Y, k, { w, h })) say(n.text, n.x, n.y, false, LAND)
  }
  for (const q of p.places) {
    const on = q.id === p.room
    if (q.hand || on) { c.beginPath(); for (let i = 0; i < q.ring.length; i += 2) (i ? c.lineTo : c.moveTo).call(c, X(q.ring[i]), Y(q.ring[i + 1])); c.closePath(); c.globalAlpha = on ? 0.14 : 0.05; c.fillStyle = ACCENT; c.fill(); c.globalAlpha = 1; c.strokeStyle = ACCENT; c.lineWidth = on ? 1.8 : 1.1; c.setLineDash(q.hand ? [6, 4] : []); c.stroke(); c.setLineDash([]) }
    const wide = q.heart.wide * k - 8; c.font = '400 11px Geist, sans-serif'
    const name = q.hand || c.measureText(q.name).width <= wide ? q.name : q.code && c.measureText(q.code).width <= wide ? q.code : ''
    if (q.hand) say(name, X(q.heart.x), Math.min(...q.ring.flatMap((v, i) => (i % 2 ? [Y(v)] : []))) - 5, on, on ? INK : DIM); else if (name && q.heart.room * k > 8) say(name, X(q.heart.x), Y(q.heart.y) + 4, on, on ? INK : DIM)
  }
  for (const { x, y, list } of gather(p.marks, X, Y, null)) {
    const many = list.length > 1
    for (const m of list.length > 6 ? [] : list) if (m.deg !== null) {
      const at = new Path2D(cone(x, y, m.deg, m.byHand ? m.field : Math.min(170, m.field + 40), m.byHand ? CONE * 0.7 : CONE * 0.95))
      if (m.byHand) { c.fillStyle = 'rgba(0,105,106,.2)'; c.fill(at); c.strokeStyle = ACCENT; c.lineWidth = 1; c.stroke(at) }
      else { const g = c.createRadialGradient(x, y, 0, x, y, CONE * 0.95); g.addColorStop(0, 'rgba(0,105,106,.55)'); g.addColorStop(1, 'rgba(0,105,106,0)'); c.fillStyle = g; c.fill(at) }
    }
    const ring = !many && list[0].deg === null
    c.beginPath(); c.arc(x, y, many ? 10 : 4.5, 0, 7); c.fillStyle = ring ? '#fff' : ACCENT; c.fill(); c.strokeStyle = ring ? ACCENT : '#fff'; c.lineWidth = 1.5; c.stroke()
    if (many) { c.font = '600 10.5px Geist, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(String(list.length), x, y + 3.7) }
  }

  const [out, o] = sheetOf(page.wide * MM, page.high * MM), { box } = page
  o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height); o.drawImage(map, box.x * MM, box.y * MM, box.w * MM, box.h * MM)
  o.scale(MM, MM); o.strokeStyle = FAINT; o.lineWidth = 0.2; o.strokeRect(box.x, box.y, box.w, box.h)
  const put = (text: string, x: number, y: number, size: number, colour = INK, weight = 400, align: CanvasTextAlign = 'left', most = box.w): void => { o.textAlign = align; o.fillStyle = colour; o.font = `${weight} ${size}px Geist, sans-serif`; const wide = o.measureText(text).width; if (wide > most) o.font = `${weight} ${(size * most) / wide}px Geist, sans-serif`; o.fillText(text, x, y) }
  put(p.date, box.x + box.w, 15, 3.4, DIM, 400, 'right'); const right = o.measureText(p.date).width + 6
  put(p.title, box.x, 15, 5, INK, 600, 'left', box.w - right); put(p.under, box.x, 21.5, 3.2, DIM)

  const foot = box.y + box.h + 6, bar = scaleBar(k, 45 * CSS), long = bar.px / CSS
  o.strokeStyle = INK; o.lineWidth = 0.35; o.beginPath(); o.moveTo(box.x, foot + 2.5); o.lineTo(box.x, foot + 5); o.lineTo(box.x + long, foot + 5); o.lineTo(box.x + long, foot + 2.5); o.stroke()
  put(p.metres(bar.metres), box.x, foot + 1.2, 3); put(`1:${page.scale.toLocaleString(p.lang)}`, box.x, foot + 10, 4, INK, 600)
  const nx = box.x + 56, ny = foot + 6
  if (p.frame) {
    // The way of the north on the page: clockwise from the top.
    const a = (p.frame.northDeg * Math.PI) / 180, d = (r: number, s: number): [number, number] => [nx + Math.sin(a) * r + Math.cos(a) * s, ny - Math.cos(a) * r + Math.sin(a) * s]
    o.beginPath(); o.moveTo(...d(5, 0)); o.lineTo(...d(-4, 2.4)); o.lineTo(...d(-2.4, 0)); o.lineTo(...d(-4, -2.4)); o.closePath(); o.fillStyle = INK; o.fill()
    const [tx, ty] = d(7.4, 0); put(p.north, tx, ty + 1.1, 3.2, INK, 600, 'center')
  }
  const tx = box.x + 72, most = box.w - 72; let y = foot + 1
  for (const text of [...(p.frame ? [] : [p.noNorth]), ...p.notes(`1:${page.scale.toLocaleString(p.lang)}`, missing, came)]) for (const l of wrap(o, text, most, 2.6)) { put(l, tx, y, 2.6, DIM); y += 3.5 }
  return { canvas: out, page, missing }
}

/** By words, and by letters where there are none between spaces. */
function wrap(c: CanvasRenderingContext2D, text: string, most: number, size: number): string[] {
  c.font = `400 ${size}px Geist, sans-serif`
  const out: string[] = []; let line = ''
  for (const w of text.match(/[\u0e00-\u9fff\uff00-\uffef]|[^\s\u0e00-\u9fff\uff00-\uffef]+\s*|\s+/g) ?? []) { if (line && c.measureText((line + w).trimEnd()).width > most) { out.push(line.trimEnd()); line = '' } line += w }
  if (line.trim()) out.push(line.trimEnd())
  return out
}
