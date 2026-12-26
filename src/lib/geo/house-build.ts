// ─── house-build ──────────────────────────────────────────────────────────────
// One house with a pitched roof: how high its walls stand and what is on top of them.
// Takes the family's guess (house-families) and what the survey says, works the slopes out
// (roof-form) and dresses them (roof-build, dutch-gable).
//
// PURE: metres round the building's centre, up from its ground.

import type { P2, RGB, Soup } from './building-soup'
import { DUTCH_GABLES, dutchGable } from './dutch-gable'
import { hashId, variate } from './feature-variation'
import type { HouseRoof } from './house-families'
import type { RoofShape } from './osm-features'
import { chimney, dormers, roofAt, roofSoup, skylights, wallNormals } from './roof-build'
import { roofForm, type RoofForm, type RoofFormShape } from './roof-form'

const FORMS: Partial<Record<RoofShape, RoofFormShape>> = {
  gabled: 'gabled', hipped: 'hipped', 'half-hipped': 'half-hipped', gambrel: 'gambrel', mansard: 'mansard',
  truncated: 'truncated', barrel: 'barrel', skillion: 'skillion', saltbox: 'saltbox',
}
/** Whether this shape is one the slopes are worked out for. A dome and a pyramid have their own. */
export const isPitchedForm = (s: RoofShape): boolean => FORMS[s] !== undefined

export interface HousePlanInput {
  id: string
  /** Counter-clockwise. */
  ring: ReadonlyArray<P2>
  shape: RoofShape
  house: HouseRoof
  /** Top of the building over its ground as the data has it, and its foot. */
  heightM: number
  footM: number
  /** The height is a count of storeys: the roof stands on top of them. */
  onTop: boolean
  /** Surveyed height of the roof alone, or its angle. */
  riseM?: number
  angleDeg?: number
  /** Unit vector along the ridge where the survey says so, and the way a single slope falls. */
  ridge?: P2
  downhill?: P2
  party?: (a: P2, b: P2) => boolean
  /** Middle of the wall that looks at the street and its outward normal. */
  front?: { at: P2; n: P2 }
  wall: RGB
  roof: RGB
  trims: boolean
  /** Chimneys, dormers and skylights too: not where another kit stands them. */
  extras: boolean
}

export interface HousePlan { eaveM: number; ridgeM: number; soup: Soup; form: RoofForm }

/** A pitch goes with the way in it has: a deep house has a flatter roof, never one as tall as a tower. */
function wantedRise(i: HousePlanInput, form: RoofForm): number {
  if (i.riseM !== undefined && i.riseM > 0) return i.riseM
  if (i.angleDeg !== undefined && i.angleDeg > 0) return Math.min(12, Math.tan((Math.min(75, i.angleDeg) * Math.PI) / 180) * form.runM)
  switch (i.shape) {
    case 'mansard': return Math.min(3.6, form.runM * 1.6)
    case 'gambrel': return Math.min(4.6, form.runM * 0.95)
    case 'barrel': return Math.min(6, form.runM * 0.6)
    case 'truncated': return Math.min(3.4, form.runM * 0.6)
    case 'skillion': return Math.min(2.6, form.runM * 0.18)
    default: return Math.min(5.2, Math.tan((i.house.pitchDeg * Math.PI) / 180) * form.runM)
  }
}

export function housePlan(i: HousePlanInput): HousePlan | null {
  const shape = FORMS[i.shape]
  if (!shape) return null
  const { house } = i
  const canal = house.family === 'canal-nl', row = house.family === 'row-us'
  // Narrow houses of a canal or a hill turn their gable to the street.
  const ridge = i.ridge ?? ((canal || row) && i.front ? i.front.n : undefined)
  const form = roofForm({ ring: i.ring, shape, party: i.party, ridge, downhill: i.downhill })
    ?? (shape === 'hipped' ? null : roofForm({ ring: i.ring, shape: 'hipped' }))
  if (!form) return null
  const n = form.ring.length, wallM = i.heightM - i.footM
  let rise = wantedRise(i, form)
  if (!i.onTop) rise = Math.min(rise, Math.max(wallM * 0.28, Math.min(wallM * 0.5, wallM - 2.5)))
  if (!(rise > 0.15)) return null
  const eaveM = i.onTop ? i.heightM : i.heightM - rise
  const party = form.ring.map((p, k) => i.party?.(p, form.ring[(k + 1) % n]) ?? false)
  const [r, w] = [i.roof, i.wall]
  const soup = roofSoup(form, {
    eaveM, riseM: rise, roof: r, wall: w, board: house.board, under: [house.board[0] * 0.7, house.board[1] * 0.7, house.board[2] * 0.7],
    overhangM: house.overhangM, rakeM: house.rakeM, thickM: house.family === 'house-us' || house.family === 'house-jp' ? 0.2 : 0.16,
    party, upstandM: house.upstandM || undefined, trims: i.trims,
    ridge: shape === 'barrel' || shape === 'skillion' ? undefined : [r[0] * 0.82, r[1] * 0.82, r[2] * 0.82],
  })
  if (!i.trims) return { eaveM, ridgeM: eaveM + rise, soup, form }

  const nor = wallNormals(form.ring)
  const side = (k: number): number => { const a = form.ring[k], b = form.ring[(k + 1) % n]; return Math.hypot(b.x - a.x, b.y - a.y) }
  // The wall of the roof's own outline that is the front.
  let front = -1
  if (i.front) {
    let best = Infinity
    for (let k = 0; k < n; k++) {
      if (nor[k].x * i.front.n.x + nor[k].y * i.front.n.y < 0.8) continue
      const a = form.ring[k], b = form.ring[(k + 1) % n], d = Math.hypot((a.x + b.x) / 2 - i.front.at.x, (a.y + b.y) / 2 - i.front.at.y)
      if (d < best) { best = d; front = k }
    }
  }
  const trim: RGB = [0.62, 0.60, 0.55]
  if (canal && front >= 0 && form.gables[front] && side(front) > 3.2 && side(front) < 11 && rise > 1.2) {
    dutchGable(soup, form.ring[front], form.ring[(front + 1) % n], eaveM, rise, DUTCH_GABLES[hashId(`${i.id}#gable`) % DUTCH_GABLES.length], w, trim)
  } else for (let k = 0; k < n; k++) {
    // A window in the triangle of the gable, where there is a room behind.
    const g = form.gables[k], l = side(k)
    if (!g || party[k] || l < 4.2 || rise < 1.9 || g.every((p) => p[2] < 0.7)) continue
    const top = g.reduce((p, q) => (q[2] > p[2] ? q : p)), u = { x: -nor[k].y, y: nor[k].x }
    const hw = Math.min(0.6, l * 0.09), z0 = eaveM + rise * 0.12, z1 = Math.min(z0 + 1.35, eaveM + rise * (1 - (hw * 2.4) / (l / 2)) - 0.2)
    if (z1 - z0 < 0.6) continue
    const q = (x: number, z: number, out: number): [number, number, number] => [top[0] + u.x * x + nor[k].x * out, top[1] + u.y * x + nor[k].y * out, z]
    const pane = (h: number, lo: number, hi: number, out: number, t: RGB): void => soup.quad(q(-h, lo, out), q(h, lo, out), q(h, hi, out), q(-h, hi, out), t)
    pane(hw + 0.1, z0 - 0.1, z1 + 0.1, 0.03, house.board); pane(hw, z0, z1, 0.045, [0.028, 0.034, 0.04])
    pane(0.03, z0, z1, 0.055, house.board)
  }
  if (!i.extras) return { eaveM, ridgeM: eaveM + rise, soup, form }

  // ── Dormers and windows in the slope ────────────────────────────────────────
  const open = Array.from({ length: n }, (_, k) => k).filter((k) => !form.gables[k] && !party[k] && side(k) > 3).sort((p, q) => (q === front ? 99 : side(q)) - (p === front ? 99 : side(p)))
  const haus = house.family === 'haussmann'
  if (house.dormers > 0 && rise > 2 && open.length) dormers(soup, form, eaveM, rise, haus ? open : open.slice(0, 1), haus
    ? { widthM: 1.05, heightM: 1.75, setbackM: 0.3, spacingM: 2.7, most: 9, gabled: false, cheek: r, frame: trim, roof: r }
    : { widthM: 1.3, heightM: 1.25, setbackM: Math.max(0.5, form.runM * 0.25), spacingM: 3, most: house.dormers, gabled: house.family !== 'canal-nl' && variate(i.id, 71) < 0.6, cheek: r, frame: house.board, roof: r })
  else if (house.skylights > 0 && open.length) skylights(soup, form, eaveM, rise, open[0], house.skylights)

  // ── Chimneys: by the ridge, against the wall two houses share ───────────────
  if (house.chimneys > 0) {
    const ridges = form.creases.filter((c) => c.kind === 'ridge' && Math.abs(c.a[2] - c.b[2]) < 0.05 && c.a[2] > 0.9)
      .sort((p, q) => Math.hypot(q.a[0] - q.b[0], q.a[1] - q.b[1]) - Math.hypot(p.a[0] - p.b[0], p.a[1] - p.b[1]))
    const c = ridges[0]
    if (c) {
      const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]), u = { x: (c.b[0] - c.a[0]) / L, y: (c.b[1] - c.a[1]) / L }
      const gb = house.family === 'terrace-gb', first = hashId(`${i.id}#chi`) % 2
      for (let k = 0; k < Math.min(house.chimneys, L > 7 ? 2 : 1); k++) {
        const end = (k + first) % 2, inn = Math.min(L / 2, 0.42), off = gb ? 0 : 0.55
        const at = { x: (end ? c.b[0] : c.a[0]) + u.x * (end ? -inn : inn) - u.y * off, y: (end ? c.b[1] : c.a[1]) + u.y * (end ? -inn : inn) + u.x * off }
        const h = roofAt(form, at.x, at.y)
        if (!h) continue
        const brick: RGB = gb || canal || house.family === 'house-us' ? [0.24, 0.125, 0.085] : [w[0] * 0.95, w[1] * 0.95, w[2] * 0.95]
        // Long across the ridge, as a row of flues is.
        chimney(soup, at, { x: -u.y, y: u.x }, gb ? 1.7 : 0.75, 0.55, eaveM + rise * h.h - 0.7, eaveM + rise + (gb ? 1.15 : 0.8), brick, gb ? 4 : 1)
      }
    }
  }
  return { eaveM, ridgeM: eaveM + rise, soup, form }
}
