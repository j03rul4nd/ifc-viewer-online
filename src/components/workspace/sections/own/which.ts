// Which of the photos of the ground is seen at a point, looking at its own dots:
// where one has nothing, the one under it is seen.

import { partAt, seenAt } from '../../../../lib/evidence/own/days'
import type { OnPlan } from '../../../../lib/evidence/own/seat'
import type { Sheet } from '../site/PlanView'

/** One that was put by hand has the same step to the side and down. */
const seatOf = (s: Sheet): OnPlan => { if (s.seat) return s.seat; const p = s.placement, c = Math.cos(p.rotation) * p.scale, n = Math.sin(p.rotation) * p.scale; return { a: { x: c, y: n }, d: { x: n * s.tall, y: -c * s.tall }, o: { x: p.x, y: p.y }, twist: 0 } }
/** Is there something in that part of the picture? When it cannot be read, there is: it is what is drawn. */
async function solid(url: string, u: number, v: number): Promise<boolean> {
  try {
    const i = new Image(); i.src = url; await i.decode()
    const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d')!, w = i.naturalWidth, h = i.naturalHeight
    x.drawImage(i, Math.min(w - 1, Math.floor(u * w)), Math.min(h - 1, Math.floor(v * h)), 1, 1, 0, 0, 1, 1); return x.getImageData(0, 0, 1, 1).data[3] > 25
  } catch { return true }
}
/** `sheets` from the lowest. A drawing of lines covers nothing. Null: none of them has anything there. */
export async function whichAt(sheets: readonly Sheet[], p: { x: number; y: number }, has: typeof solid = solid): Promise<string | null> {
  const l = sheets.flatMap((s) => (s.url && !s.ink ? [{ id: s.id, url: s.url, seat: seatOf(s), cut: s.cut ?? null }] : [])), there = new Set<string>()
  await Promise.all(l.map(async (s) => { const at = partAt(s.seat, p, s.cut); if (at && await has(s.url, ...at)) there.add(s.id) }))
  return seenAt(l, p, (s) => there.has(s.id))?.id ?? null
}
