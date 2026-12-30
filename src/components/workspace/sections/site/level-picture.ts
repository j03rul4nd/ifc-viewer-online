// The plan of a level, small, with the photos of a visit as numbers: who reads
// the report of the night has to know where on a platform of seventy metres.

import type { Plan } from '../../../../lib/evidence/plan'
import { GLASS, STRUCTURE } from './draw'
import type { Sheet } from './PlanView'

export interface Numbered { n: number; x: number; y: number; deg: number | null }
export interface Area { x0: number; y0: number; x1: number; y1: number }
const AROUND_M = 12, LEAST_M = 40, MOST_TALL = 0.75
/** What is shown: around the photos, and never a corner so small that nobody knows it, nor more than there is drawn. */
export function areaOf(points: ReadonlyArray<{ x: number; y: number }>, drawn: Area | null): Area {
  const side = (pick: (p: { x: number; y: number }) => number, a: number | undefined, b: number | undefined): [number, number] => {
    let lo = Math.min(...points.map(pick)) - AROUND_M, hi = Math.max(...points.map(pick)) + AROUND_M; const more = LEAST_M - (hi - lo)
    if (more > 0) { lo -= more / 2; hi += more / 2 }
    // What is drawn ends before: the photos stay inside, with a little around them.
    if (a !== undefined && b !== undefined) { lo = Math.min(Math.max(lo, a - 1), Math.min(...points.map(pick)) - 2); hi = Math.max(Math.min(hi, b + 1), Math.max(...points.map(pick)) + 2) }
    return [lo, hi]
  }
  const [x0, x1] = side((p) => p.x, drawn?.x0, drawn?.x1), [y0, y1] = side((p) => p.y, drawn?.y0, drawn?.y1)
  return { x0, y0, x1, y1 }
}
/** The supports of a bridge, each with its name in its middle: "A00", "P03". */
export function supportsOf(plan: Plan | null): Array<{ text: string; x: number; y: number }> {
  if (!plan?.each) return []
  const at = new Map<string, Area>()
  for (let i = 0; i < plan.of.length; i++) {
    const e = plan.elements[plan.of[i]]; if (!e.pk || !e.part) continue
    let b = at.get(e.part); if (!b) at.set(e.part, b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity })
    for (const k of [0, 2]) { const x = plan.lines[i * 4 + k], y = plan.lines[i * 4 + k + 1]; b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y) }
  }
  return [...at].map(([text, b]) => ({ text, x: (b.x0 + b.x1) / 2 + plan.origin[0], y: (b.y0 + b.y1) / 2 + plan.origin[1] }))
}
/** What is drawn on a level: its lines, and the sheets laid on it. */
export function drawnArea(plan: Plan | null, sheets: readonly Sheet[]): Area | null {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }, add = (x: number, y: number): void => { b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y) }
  if (plan) for (let i = 0; i < plan.lines.length; i += 2) add(plan.lines[i] + plan.origin[0], plan.lines[i + 1] + plan.origin[1])
  for (const { placement: p, tall } of sheets) { const c = Math.cos(p.rotation) * p.scale, s = Math.sin(p.rotation) * p.scale; for (const [x, y] of [[0, 0], [1, 0], [1, -tall], [0, -tall]]) add(c * x - s * y + p.x, s * x + c * y + p.y) }
  return b.x1 > b.x0 ? b : null
}

/** Empty: there is nothing drawn, or nowhere to draw it. */
export async function levelPicture(plan: Plan | null, sheets: readonly Sheet[], points: readonly Numbered[], names: ReadonlyArray<{ text: string; x: number; y: number }>, wide = 1400): Promise<string> {
  const drawn = drawnArea(plan, sheets); if (!points.length || !drawn) return ''
  await document.fonts?.ready
  const a = areaOf(points, drawn), k = Math.min(wide / (a.x1 - a.x0), (wide * MOST_TALL) / (a.y1 - a.y0)), e = document.createElement('canvas'); e.width = Math.round((a.x1 - a.x0) * k); e.height = Math.round((a.y1 - a.y0) * k)
  const c = e.getContext('2d'); if (!c) return ''
  const X = (x: number): number => (x - a.x0) * k, Y = (y: number): number => (a.y1 - y) * k
  // theme-allow-color: a printed report is always on white paper
  const PAPER = '#fff', INK = '#1c1f20', DIM = '#5b6265', FAINT = '#a3a9ac', MARK = '#00696A'
  c.fillStyle = PAPER; c.fillRect(0, 0, e.width, e.height)
  for (const s of sheets) {
    const q = s.placement, u = (Math.cos(q.rotation) * q.scale) / 1000, v = (Math.sin(q.rotation) * q.scale) / 1000, lay = (): void => { c.setTransform(k, 0, 0, -k, X(0), Y(0)); c.transform(u, v, v, -u, q.x, q.y) }
    let pic: HTMLImageElement | null = null; if (s.url) { const i = new Image(); i.src = s.url; try { await i.decode(); pic = i } catch { /* its lines, if it has them */ } }
    lay(); c.globalAlpha = 0.75
    if (pic) { c.globalCompositeOperation = s.ink ? 'multiply' : 'source-over'; c.drawImage(pic, 0, 0, 1000, 1000 * s.tall); c.globalCompositeOperation = 'source-over' }
    else { c.beginPath(); for (let i = 0; i < s.lines.length; i += 4) { c.moveTo(s.lines[i] * 1000, -s.lines[i + 1] * 1000); c.lineTo(s.lines[i + 2] * 1000, -s.lines[i + 3] * 1000) } c.setTransform(1, 0, 0, 1, 0, 0); c.strokeStyle = DIM; c.lineWidth = 1; c.stroke() }
    c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0)
  }
  c.lineCap = 'round'
  if (plan) for (const [which, colour, w] of [[(x: string) => !GLASS.test(x) && !STRUCTURE.test(x), FAINT, 1], [(x: string) => GLASS.test(x), DIM, 1.2], [(x: string) => STRUCTURE.test(x), INK, 2]] as const) {
    const L = plan.lines, [ox, oy] = plan.origin; c.beginPath()
    for (let i = 0; i < plan.of.length; i++) if (which(plan.elements[plan.of[i]].c)) { c.moveTo(X(L[i * 4] + ox), Y(L[i * 4 + 1] + oy)); c.lineTo(X(L[i * 4 + 2] + ox), Y(L[i * 4 + 3] + oy)) }
    c.strokeStyle = colour; c.lineWidth = w; c.stroke()
  }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
  for (const n of names) { c.font = '500 19px Geist, sans-serif'; c.strokeStyle = PAPER; c.lineWidth = 6; c.strokeText(n.text, X(n.x), Y(n.y)); c.fillStyle = INK; c.fillText(n.text, X(n.x), Y(n.y)) }
  // Two photos from the same spot: side by side, each one with its number to be read.
  const R = 17, put: Array<{ x: number; y: number }> = []
  for (const p of points) {
    const x0 = X(p.x), y0 = Y(p.y); let x = x0, y = y0
    for (let i = 0; i < 40 && put.some((q) => Math.hypot(q.x - x, q.y - y) < R * 2); i++) { const turn = i * 0.9, r = R * (1.6 + i * 0.12); x = x0 + Math.cos(turn) * r; y = y0 + Math.sin(turn) * r }
    x = Math.min(e.width - R - 2, Math.max(R + 2, x)); y = Math.min(e.height - R - 2, Math.max(R + 2, y)); put.push({ x, y })
    if (x !== x0 || y !== y0) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.strokeStyle = MARK; c.lineWidth = 2; c.stroke(); c.beginPath(); c.arc(x0, y0, 4, 0, 7); c.fillStyle = MARK; c.fill() }
    if (p.deg !== null) { const g = (p.deg * Math.PI) / 180, at = (r: number, s: number): [number, number] => [x + Math.sin(g) * r + Math.cos(g) * s, y - Math.cos(g) * r + Math.sin(g) * s]; c.beginPath(); c.moveTo(...at(R + 14, 0)); c.lineTo(...at(R - 2, -10)); c.lineTo(...at(R - 2, 10)); c.closePath(); c.fillStyle = MARK; c.fill() }
    c.beginPath(); c.arc(x, y, R, 0, 7); c.fillStyle = MARK; c.fill(); c.strokeStyle = PAPER; c.lineWidth = 2; c.stroke(); c.font = `600 ${p.n > 99 ? 14 : 18}px Geist, sans-serif`; c.fillStyle = PAPER; c.fillText(String(p.n), x, y + 1)
  }
  return e.toDataURL('image/jpeg', 0.85)
}

/** The lines of the plans laid on a level, in metres of the project; null when they are only pictures. */
export function linesLaid(name: string, sheets: readonly Sheet[]): { name: string; lines: number[]; origin: readonly [number, number] } | null {
  const lines = sheets.flatMap(({ placement: p, lines: l }) => { const c = Math.cos(p.rotation) * p.scale, n = Math.sin(p.rotation) * p.scale, out: number[] = []; for (let i = 0; i < l.length; i += 2) out.push(c * l[i] - n * l[i + 1] + p.x, n * l[i] + c * l[i + 1] + p.y); return out })
  return lines.length ? { name, lines, origin: [0, 0] } : null
}
