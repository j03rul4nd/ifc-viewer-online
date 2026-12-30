// ─── The picture of one thing ─────────────────────────────────────────────────
// Three questions in one look: which piece it is, where it is, what is wrong.
// There are three ways to show a piece, and each one is tried small:
//
//   outside  as it is seen from the street or from the air, with nothing taken away
//   cut      the floor it is on, open like a doll's house at the height that suits it
//   through  the building whole, and the piece seen through it
//
// The one from which most of it is seen wins. The finished picture is looked at
// too (`judge`): if it does not say what it should, the next way is tried.

import { boxOf, centreOf, cornersOf, cutPoints, diagonal, falls, fit, fromAfar, heartOf, inflate, isBox, lightFor, sizeOf, touch, type Box, type Pose, type V3, type Way } from './camera'
import { judge, NOTE, uncovered, type Note } from './measure'
import { ARC, cameraPath } from './motion'
import { RICH, SPACE } from './read'
import { coloursOf, rimOf, type Stage } from './stage'
import { empty, now, upright, type How, type Job, type Painted, type Shot, type Tools } from './shoot'
import { rimOfTheme, type Inset, type Marks, type Paint } from './studio'

const TRIAL = { w: 128, h: 80 }, AIR = { air: 0.04, floor: 0 }
/** The one of a row: 72 × 45 on the page, three dots for each one. */
export const ROW = { width: 216, height: 135 }
/** The little building in a corner, in shares of the picture. */
const LITTLE = { w: 0.29, gap: 0.022 }, /** Its camera, over the horizon: low enough to see on what it stands. */ LOW = 0.3
/** Under this the next way is tried. */
const GOOD = 3.5
/** How much is seen of the big one of two that cross. */
const THROUGH = 0.45
const RAD = Math.PI / 180, clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x))
/** What stands in the way and is taken out, at the most: more, and it is not the same place any more. */
const MOST_OUT = 14

interface Plan { how: How; hidden: Set<number>; lid: number | null; /** It is under the floor: seen through it, and the floor stays. */ under?: boolean; about: Box; points: Float64Array; ways: Way[] }
interface Try { plan: Plan; way: Way; score: number; open: number }

/** For what is big: in the full colour it would be a stain without a shape. */
export const softer = (c: V3, theme: 'light' | 'dark'): V3 => c.map((x) => (theme === 'dark' ? 0.32 + (x - 0.32) * 0.6 : 0.88 + (x - 0.88) * 0.55)) as V3

export async function detail(g: Stage, job: Job, given: Map<number, Painted>, at: V3 | undefined, t: Tools, from: number): Promise<Shot | null> {
  // A door with a column in front: what is looked at is the door, whole, and not the place where the two solids touch.
  const blocked = job.front === undefined ? [] : [...given].filter(([i, p]) => p === job.painted![job.front!] && isBox(g.items[i].box)).map(([i]) => i), inFront = blocked.length ? [...given.keys()].filter((i) => !blocked.includes(i) && isBox(g.items[i].box)) : [], face = inFront.length > 0, meet = face ? undefined : at
  /** Where one stands before it. A pipe across a stair is seen by who climbs the flight that it leaves without headroom: it may be the one under the one that it crosses. */
  function stanceOf(): Stance {
    const other = boxOf(inFront.map((i) => g.items[i].box)), rimAt = (l: number[]): Float64Array => rimOf(g.placed, g.base, new Set(l)), own = standing(rimAt(blocked), g.plan.angle, other); if (!own.stair) return own
    for (const [i, { box }] of g.items.entries()) {
      if (given.has(i) || !(g.flags[i] & RICH) || !isBox(box) || box.min[1] > other.min[1] - 1 || box.max[1] - box.min[1] < 1 || [0, 2].some((k) => box.min[k] > other.max[k] || box.max[k] < other.min[k])) continue
      // Three quarters round it: from its foot, the flight that goes back over one's head was a loose piece in the air.
      const s = standing(rimAt([i]), g.plan.angle, other); if (s.stair && s.head! > 1 && s.head! < 2.2) return { ...s, climb: i, ways: [0.7, -0.7, 0.95, -0.95].map((x) => ({ azimuth: s.ways[0].azimuth + x, up: 0.13 })) }
    }
    return own
  }
  // A flight of the same stair, that is climbed under it: the stair is seen as one.
  const stance = face ? stanceOf() : null, painted = stance?.climb === undefined ? given : new Map([...given, [stance.climb, given.get(blocked[0])!]])
  const { studio } = t, { items, base, placed } = g, aspect = job.photo.width / job.photo.height, whole = g.subject.box, asked = (i: number): boolean => painted.has(i)
  const mine = [...painted.keys()].filter((i) => isBox(items[i].box)); if (!mine.length) return empty('no-shape')
  const lost = new Set(g.subject.lost), apart = mine.every((i) => lost.has(i)), looked = !stance ? mine : stance.free ? mine : blocked, focus = stance?.climb !== undefined ? boxOf([items[stance.climb].box, overOf(items[stance.climb].box, boxOf(inFront.map((i) => items[i].box)))]) : boxOf(looked.map((i) => items[i].box)), room = mine.some((i) => g.flags[i] & SPACE)
  // Two pipes of thirty metres meet in one place, and that place is the picture.
  const thin = meet ? clamp(Math.min(...mine.map((i) => sizeOf(items[i].box).sort((x, y) => x - y)[1])) * 2 + 0.1, 0.3, 3) : 0
  /** Seen as somebody who comes to it, the place where the two touch still has its ring: the door is whole, and it says where the column is. */
  const spot = face && at ? { at, r: clamp(Math.min(...inFront.map((i) => sizeOf(items[i].box).sort((x, y) => x - y)[1])) * 1.24 + 0.06, 0.2, 1.2) } : null
  if (meet) for (let k = 0; k < 3; k++) { focus.min[k] = meet[k] - thin; focus.max[k] = meet[k] + thin }
  const size = sizeOf(focus), big = Math.max(...size), widest = Math.max(...mine.map((i) => diagonal(items[i].box))), scattered = !meet && !face && mine.length > 1 && diagonal(focus) > Math.max(12, widest * 2.5)
  // Near enough to know what it is, with enough around to know what it is next to. Where in the building, the little one says it.
  const most = diagonal(focus) / Math.max(1e-6, diagonal(whole)), pad = meet ? thin * 0.6 : Math.min(big * 0.55 + clamp(big * 0.8, 0.12, 0.32), Math.max(2, diagonal(whole) * (most > 0.5 ? 0.03 : 0.16))), rim = meet || stance?.climb !== undefined ? cornersOf([focus]) : rimOf(placed, base, new Set(looked))
  // Of a column or a door leaf there is little to see from afar.
  const lean = stance?.still ? 0.5 : !meet && [...size].sort((x, y) => x - y)[1] < big * 0.45 ? 0.72 : 1
  // Something that is half of the building is shown with the building.
  const heart = heartOf(items, g.subject), body = heart && touch(heart, focus) ? heart : null, huge = !meet && !face && !apart && (most > 0.45 || big > 0.42 * Math.max(...sizeOf(body ?? whole)))
  const trunk = (): Float64Array => (g.trunk ??= ((): Float64Array => { if (!body) return g.rim; const l = rimOf(placed, base, new Set(g.subject.keep.filter((i) => items[i].core && touch(items[i].box, body)))); return l.length < 12 ? cornersOf([body]) : l })())
  // Past the building there is only paper: the air around a long wall stops where the building does.
  const edge = apart ? null : inflate(body ?? whole, big * 0.12, big * 0.04), within = (v: number, k: number): number => (edge ? clamp(v, Math.min(edge.min[k], focus.min[k]), Math.max(edge.max[k], focus.max[k])) : v)
  const spread = (by: number, up: number): Float64Array => cornersOf(Array.from({ length: rim.length / 3 }, (_, i) => { const p: V3 = [rim[i * 3], rim[i * 3 + 1], rim[i * 3 + 2]], b = inflate({ min: p, max: p }, by, up); return { min: b.min.map(within) as V3, max: b.max.map(within) as V3 } }))
  const close = huge ? trunk() : spread(pad * lean, pad * 0.45 * lean), open = huge ? close : spread(pad * 1.45 * lean, pad * 0.45 * lean), frame = huge ? body ?? whole : boxOf([inflate(focus, pad, pad * 0.45)]), about = inflate(frame, pad * 0.5 + big * 0.1)
  const angle = g.plan.angle, around = (n: number, ups: number[]): Way[] => Array.from({ length: n }, (_, i) => i).flatMap((i) => ups.map((up) => ({ azimuth: angle + ((i + 0.5) / n) * 2 * Math.PI, up })))

  // A slab of forty metres that a drain crosses would paint all the picture and hide the drain:
  // it keeps its colour, paler, and the other is seen through it. What has to be seen is the other.
  const broad = meet ? mine.filter((i) => mine.length > 1 && sizeOf(items[i].box).sort((x, y) => x - y)[1] > thin * 6) : [], vast = new Set(broad.length < mine.length ? broad : []), key = (i: number): boolean => asked(i) && !vast.has(i)

  // ── The ways of showing it ─────────────────────────────────────────────────
  const air = new Set<number>(); g.flags.forEach((f, i) => { if (f & SPACE && !asked(i)) air.add(i) })
  for (const i of lost) if (!asked(i)) air.add(i)
  const [k0, e0] = g.of[mine[0]], m0 = placed[k0].model, level = m0.storey[e0] >= 0 ? m0.storeys[m0.storey[e0]].z - m0.origin[1] + placed[k0].move[1] : NaN
  const flat = size[1] < 0.6 && Math.min(size[0], size[2]) > size[1] * 4
  const plans = new Map<How, Plan>()
  const outside = (): Plan => ({ how: 'outside', hidden: air, lid: null, about, points: close, ways: [] })
  const cut = (): Plan => {
    const top = focus.max[1], ground = Number.isFinite(level) && level <= top + 0.3 && level > focus.min[1] - 4 ? level : focus.min[1]
    // Low things are seen in their room, with its walls at the height of a table. What reaches the ceiling, under it.
    const under = Number.isFinite(level) && !meet && top <= level + 0.12 && focus.min[1] < level - 0.3 && !flat
    // A slab with its paving on it: opened at its own face.
    const c = centreOf(focus), paved = flat && items.some((x, i) => !asked(i) && isBox(x.box) && x.box.min[1] > top - 0.1 && x.box.min[1] < top + 0.4 && x.box.max[1] - x.box.min[1] < 0.6 && [0, 2].every((k) => x.box.min[k] < c[k] && x.box.max[k] > c[k]) && Math.min(sizeOf(x.box)[0], sizeOf(x.box)[2]) > 0.3 * Math.min(size[0], size[2]))
    const lid = paved ? top + 0.02 : under ? level + 1.15 : room ? ground + 1.3 : Math.max(top + clamp(size[1] * 0.05, 0.02, 0.25), top - ground < 0.9 ? (flat ? top : ground) + (big < 1.2 ? 0.9 : 1.15) : -Infinity), hidden = new Set(air)
    items.forEach((x, i) => { if (!asked(i) && isBox(x.box) && x.box.max[1] > lid && (x.box.min[1] > lid - 0.32 || x.box.max[1] - x.box.min[1] < 0.8)) hidden.add(i) })
    return { how: 'cut', hidden, lid, under, about: inflate(about, pad * 0.4), points: huge ? cutPoints(close, { normal: [0, 1, 0], at: lid }) : open, ways: around(12, flat ? [0.75, 1.0] : [0.68, 0.95]) }
  }
  const through = (): Plan => {
    const all = body ?? whole, k = scattered ? 1.2 : 3.2, some = inflate(focus, Math.max(3, big * k), Math.max(2, big * k)), part = !apart && diagonal(all) > diagonal(some) * 1.5
    const see: Box = part ? { min: some.min.map((x, q) => Math.max(x, Math.min(all.min[q], focus.min[q]))) as V3, max: some.max.map((x, q) => Math.min(x, Math.max(all.max[q], focus.max[q]))) as V3 } : all
    return { how: 'through', hidden: air, lid: null, about: see, points: part ? cornersOf([see]) : trunk(), ways: around(12, [0.3]) }
  }
  const make = { outside, cut, through }, planOf = (h: How): Plan => { let p = plans.get(h); if (!p) { p = make[h](); plans.set(h, p) } return p }

  // The wall of a door is not in its way, nor the floor of a drain: they are what holds it.
  const holds = new Set(items.flatMap((x, i) => { const c = centreOf(focus); return !asked(i) && touch(x.box, focus) && [0, 1, 2].every((k) => x.box.min[k] - 0.02 <= c[k] && x.box.max[k] + 0.02 >= c[k]) && sizeOf(x.box).some((d, k) => d < 1.2 * size[k] + 0.3) ? [i] : [] }))
  // And what is in it: the windows of a wall go with it.
  if (!meet) items.forEach((x, i) => { if (!asked(i) && touch(x.box, focus)) { const c = centreOf(x.box); if (mine.some((j) => touch(inflate(items[j].box, 0.08), { min: c, max: c }))) holds.add(i) } })
  const own = coloursOf(g, false), out = new Set<number>()
  const dress = (p: Plan): void => studio.paint((k, e): Paint | null => {
    const i = base[k] + e, q = painted.get(i)
    if (q && vast.has(i)) return { color: softer(q.color, job.theme), alpha: THROUGH }
    if (q) return { color: q.color, asked: true, ...(g.flags[i] & SPACE ? { alpha: 0.6 } : q.alpha !== undefined ? { alpha: q.alpha } : {}) }
    return p.hidden.has(i) || out.has(i) ? { alpha: 0 } : { pale: true }
  }, own, job.theme)
  /** Only what is in the picture, or can leave a shadow in it. */
  const nearby = (p: Plan): void => { const b = inflate(p.about, sizeOf(p.about)[0] * 0.4 + sizeOf(p.about)[2] * 0.4 + 1, sizeOf(p.about)[1] * 0.5 + 2); studio.near(p.how === 'through' ? null : (i) => asked(i) || (!p.hidden.has(i) && touch(items[i].box, b))) }
  const trim = (p: Plan): void => studio.trim(p.lid === null ? null : { normal: [0, 1, 0], at: p.lid }, null, p.about)
  const eye = (p: Plan, w: Way): Pose => fit(p.points, w, aspect, AIR)
  studio.thick = m0.swell ? 0.0022 : 0
  // In the little one its floor has a tone of its own: which one it is, is seen without counting.
  const next = Number.isFinite(level) ? Math.min(...m0.storeys.map((x) => x.z - m0.origin[1] + placed[k0].move[1]).filter((z) => z > level + 1.5), level + 6) : NaN, onFloor = (i: number): boolean => { const b = items[i].box; if (!Number.isFinite(next) || !isBox(b)) return false; const y = (b.min[1] + b.max[1]) / 2; return y > level - 0.05 && y < next - 0.05 && b.max[1] - b.min[1] < (next - level) * 1.4 }
  const tone = painted.get(mine[0])!.color, lit = tone.map((x) => (job.theme === 'dark' ? 0.3 + x * 0.3 : 0.62 + x * 0.3)) as V3

  /** From each place, what is seen and what would be with nothing else there. First all of the ones, then all of the others: only what was asked for is quick. */
  const both = (p: Plan, at: Pose[], w: number, h: number): Array<{ all: Uint32Array; alone: Uint32Array }> => { const all = at.map((x) => studio.try(x, w, h, false, 'bare').ids); studio.near(key); const alone = at.map((x) => studio.try(x, w, h, false, 'asked').ids); nearby(p); return at.map((_, i) => ({ all: all[i], alone: alone[i] })) }
  // ── Which one ──────────────────────────────────────────────────────────────
  const tries: Try[] = []
  const weigh = (p: Plan, l: Way[]): void => {
    dress(p); trim(p); nearby(p)
    const got = both(p, l.map((way) => eye(p, way)), TRIAL.w, TRIAL.h).map(({ all, alone }, n) => {
      const way = l[n], u = p.under ? { share: 1 } : uncovered(alone, all, key), beside = new Set<number>()
      let mineSeen = 0, filled = 0; for (const x of all) if (x) { filled++; if (key(x - 1)) mineSeen++; else beside.add(x) }
      if (p.under) { mineSeen = 0; for (const x of alone) if (x) mineSeen++ }
      return { way, open: u.share, mineSeen, filled: filled / all.length, beside: beside.size }
    }), most = Math.max(1, ...got.map((x) => x.mineSeen)), many = Math.max(1, ...got.map((x) => x.beside))
    // From the front it is biggest; a little from the side it has a shape.
    for (const x of got) tries.push({ plan: p, way: x.way, open: x.open, score: 1.5 * x.open + 0.7 * (x.mineSeen / most) + 0.25 * Math.sqrt(x.beside / many) + 0.35 * Math.min(1, x.filled / 0.6) + (p.how === 'outside' ? 0.3 : 0) })
  }
  if (face && !job.chosen?.how) { const p = planOf('cut'); p.lid = stance!.stair ? boxOf(inFront.map((i) => items[i].box)).max[1] + 0.5 : boxOf(blocked.map((i) => items[i].box)).max[1] + 0.35; weigh(p, stance!.ways) }
  else if (job.chosen?.how) { const p = planOf(job.chosen.how); tries.push({ plan: p, way: job.chosen.way, score: 1, open: 1 }) }
  else {
    // From where it is seen with nothing taken away: looked at from far, or a wall behind the camera would not count.
    if (!scattered && !room) {
      const p = planOf('outside'); dress(p); studio.trim(null, null, inflate(whole, 1)); studio.near(null)
      const l0 = [...around(12, [0.3]), ...around(6, [0.72])], l = both(p, l0.map((way) => fromAfar(eye(p, way))), 64, 40).map((x, i) => ({ way: l0[i], open: uncovered(x.alone, x.all, key).share })), best = Math.max(...l.map((x) => x.open))
      const from = l.filter((x) => x.open >= Math.max(0.55, best - 0.15)).map((x) => x.way); if (from.length) weigh(p, from)
    }
    if (t.stopped?.()) return null
    const good = Math.max(0, ...tries.map((x) => x.open))
    if (!apart && (scattered || good < 0.85)) { if (!scattered) weigh(planOf('cut'), planOf('cut').ways); if (scattered || Math.max(0, ...tries.map((x) => x.open)) < 0.5) tries.push({ plan: planOf('through'), way: { azimuth: angle + Math.PI / 2 + 0.6, up: 0.32 }, score: scattered ? 9 : 0.5, open: 1 }) }
  }
  tries.sort((a, b) => b.score - a.score)
  // The best of each way, in order.
  const line = tries.filter((x, i) => tries.findIndex((y) => y.plan === x.plan) === i)
  if (!job.chosen && !face && !line.some((x) => x.plan.how === 'through') && !apart) line.push({ plan: planOf('through'), way: { azimuth: line[0]?.way.azimuth ?? angle + 2, up: 0.32 }, score: 0, open: 1 })
  if (!line.length) return empty('unseen')

  // ── The photo ──────────────────────────────────────────────────────────────
  let kept: Shot | null = null
  for (const [turn, { plan: p, way }] of line.slice(0, 3).entries()) {
    if (t.stopped?.()) return null
    const started = turn ? now() : from
    out.clear(); dress(p); trim(p); nearby(p)
    const see = (at: Pose, only: 'asked' | 'bare'): Uint32Array => studio.try(at, TRIAL.w, TRIAL.h, false, only).ids, seenAt = (at: Pose): ReturnType<typeof uncovered> => uncovered(see(at, 'asked'), see(at, 'bare'), key)
    // Round the side from which it goes on being seen, and only as far as it is.
    let hand = job.chosen?.hand ?? 1 as 1 | -1, arc = job.chosen?.arc ?? (stance?.still ? ARC / 2.4 : ARC)
    const clear = p.how === 'through' || !!p.under || room // Nothing is in its way: it is seen through.
    if (!job.chosen && !clear) {
      const side = ([1, -1] as const).map((h) => Math.min(...[0.5, 1].map((s) => seenAt(eye(p, { azimuth: way.azimuth + h * ARC * s, up: way.up * 0.93 })).share))); hand = side[0] >= side[1] ? 1 : -1
      if (Math.max(...side) < 0.6) arc = ARC / 2.4
    }
    const path = cameraPath(p.points, way, hand, aspect, AIR, arc), pose = path(0)
    if (!clear) for (let k = 0; k < 5 && out.size < MOST_OUT; k++) {
      let more = false
      // A whole pane of the picture that hides it, and not each corner that touches it.
      for (const s of [0, 0.25, 0.5]) { const u = seenAt(path(s)), all = u.by.reduce((n, x) => n + x[1], 0); if (u.share < 0.86) for (const [i, n] of u.by) if (n > Math.max(1, all * 0.12) && !out.has(i) && !holds.has(i) && out.size < MOST_OUT) { out.add(i); more = true } }
      if (!more) break
      dress(p)
    }
    const sun = 1 as 1 | -1, light = lightFor(way, 'block', sun)
    // ── The little one: the building from the same side, and where in it ─────
    const all = trunk(), wide = reachOf(pose, aspect), afar = (azimuth: number): Pose => fit(all, { azimuth, up: LOW }, aspect, { air: 0.08 }), little = !job.quick && !apart && wide < reachOf(afar(way.azimuth), aspect) * (p.how === 'cut' && p.hidden.size > air.size + 2 ? 1.4 : 0.6) && g.subject.keep.length > 5
    const w = Math.round(job.photo.width * LITTLE.w), h = Math.round(w / aspect)
    const place = meet ? { at: meet, r: thin * 0.62 } : null, ink = (job.theme === 'dark' ? [1, 1, 1] : [0.12, 0.11, 0.1]) as V3
    const rings = (at: Pose, least: number, most = 1, only = place): NonNullable<Marks['rings']> => (only ? [{ box: { min: only.at, max: only.at } as Box, color: ink, r: only.r }] : (scattered && mine.length <= 12 ? mine : mine.slice(0, 1)).map((i) => ({ box: mine.length > 1 && !scattered ? focus : items[i].box, color: painted.get(i)!.color, r: 0 }))).flatMap(({ box, color, r }) => {
      const f = falls(at, centreOf(box), aspect); if (!f || f.x < 0 || f.x > 1 || f.y < 0 || f.y > 1) return []
      const half = r || diagonal(box) / 2; return half * f.metre > most ? [] : [{ x: f.x, y: f.y, r: Math.max(least, half * f.metre * (r ? 1 : 1.25)), color }]
    })
    if (little) {
      const back = new Set(out); out.clear(); dress(planOf('outside')); studio.trim(null, null, inflate(whole, 0.5)); studio.near(null)
      // From the side of the street on which it is: through the building, what is on the ground of the other front looks like the floor above.
      const sides = around(8, [LOW]).map(({ azimuth }) => ({ azimuth, off: Math.abs(Math.atan2(Math.sin(azimuth - way.azimuth), Math.cos(azimuth - way.azimuth))) })), c = centreOf(focus), o = centreOf(body ?? whole)
      const got = sides.map((x) => { let n = 0; for (const i of studio.try(afar(x.azimuth), 96, 60, false, 'bare').ids) if (i && asked(i - 1)) n++; return n }), top = Math.max(...got), near = Math.max(1e-6, Math.hypot(c[0] - o[0], c[2] - o[2]))
      const from = sides.map((x, i) => ({ ...x, n: (top > 3 ? got[i] / top : ((c[0] - o[0]) * Math.cos(x.azimuth) + (c[2] - o[2]) * Math.sin(x.azimuth)) / near) - x.off * 0.08 })).sort((a, b) => b.n - a.n)[0].azimuth, total = afar(from)
      studio.paint((k, e): Paint | null => { const i = base[k] + e; return asked(i) ? { color: painted.get(i)!.color, asked: true } : air.has(i) ? { alpha: 0 } : onFloor(i) ? { color: lit } : { pale: true } }, own, job.theme)
      studio.light({ theme: job.theme, light: lightFor({ azimuth: from, up: LOW }, 'block', sun), about: inflate(whole, 0.5), floor: null, cut: null, within: null, plain: true }); studio.inside = 0; studio.ink = 0.45
      studio.sketch(total, w, h, { how: 'through', grow: 1.4, rim: 0, veil: 0.12, behind: 0.92, rings: rings(total, 0.13, 0.3).map((x) => (meet ? { ...x, color: mine.length ? painted.get(mine[0])!.color : x.color } : x)) })
      for (const i of back) out.add(i); dress(p); nearby(p)
    }
    studio.inside = p.how === 'cut' ? 1 : 0; studio.ink = 0.5
    const street = !apart && p.how !== 'cut' && about.min[1] < whole.min[1] + 0.5 && !items.some((x) => x.ground && isBox(x.box)) ? whole.min[1] : null
    studio.light({ theme: job.theme, light, about: p.about, floor: p.how === 'through' ? whole.min[1] : street, cut: p.lid === null ? null : { normal: [0, 1, 0], at: p.lid }, within: null })
    const chosen = now(); await t.breathe?.(); if (t.stopped?.()) return null
    const alone = upright(studio.try(pose, NOTE.w, NOTE.h, false, 'asked').ids, NOTE.w, NOTE.h), ids = clear ? alone : upright(studio.try(pose, NOTE.w, NOTE.h, false, 'bare').ids, NOTE.w, NOTE.h)
    let n = 0; for (const x of alone) if (x) n++
    const share = n / alone.length, corner = little ? cornerFor(alone, ids, w / job.photo.width, h / job.photo.height, LITTLE.gap / aspect, LITTLE.gap) : null
    const inset: Inset | null = corner && { x: Math.round(corner.x * job.photo.width), y: Math.round(corner.y * job.photo.height), w, h }
    // Of a pipe there is only its edge: its colour goes a little past it. Of two hundred, the line around each one would be all that is seen.
    const crowd = !meet && mine.length > 24
    const unit = job.photo.height / 600, tiny = share < 0.012 || slim(alone), marks: Marks = { how: clear ? 'through' : 'seen', rim: (crowd ? 0.7 : 2.6) * unit, grow: tiny ? 2.6 * unit : crowd ? 1.6 * unit : 0, veil: p.how === 'through' ? 0.3 : 0, behind: room ? 0.12 : p.under ? 0.66 : 0.85, rings: meet ? rings(pose, 0.05) : spot ? rings(pose, 0.05, 1, spot) : p.how === 'through' && share < 0.02 ? rings(pose, 0.06, 0.12) : [] }
    const shot: Shot = { width: job.photo.width, height: job.photo.height, shape: 'block', cut: p.how === 'cut', lost: 0, seen: 1, how: p.how, ...(little ? { little: true } : {}), ...(apart ? { apart: true } : {}), ...(p.under ? { under: true } : {}), ...(out.size ? { taken: out.size } : {}), chosen: { way, hand, how: p.how, arc }, ms: { choose: chosen - started, photo: 0, clip: 0 } }
    if (!job.noPhoto) {
      studio.shoot(pose, job.photo.width, job.photo.height, job.quick ? 2 : 3, marks, inset)
      const rgba = studio.small(NOTE.w, NOTE.h), hide = (l: Uint32Array): Uint32Array => { if (!inset) return l; const c = l.slice(); for (let y = 0; y < NOTE.h; y++) for (let x = 0; x < NOTE.w; x++) if (x >= corner!.x * NOTE.w && x < (corner!.x + w / job.photo.width) * NOTE.w && y >= corner!.y * NOTE.h && y < (corner!.y + h / job.photo.height) * NOTE.h) c[y * NOTE.w + x] = 0; return c }
      const colours = [...new Set([...painted.values()].map((x) => `${x.color}`))], see2: Pose = { ...pose, fov: (2 * Math.atan(2 * Math.tan((pose.fov * RAD) / 2))) / RAD }; studio.trim(null, null, p.about); const far = studio.try(see2, NOTE.w, NOTE.h, false, 'asked').ids; trim(p)
      const note: Note = judge({ w: NOTE.w, h: NOTE.h, rgba, ids: hide(ids), alone, wide: meet ? undefined : far, group: (i) => { const q = painted.get(i); return q ? colours.indexOf(`${q.color}`) : -1 }, line: rimOfTheme(job.theme), circled: !!marks.rings?.length && !meet && !spot, place: little ? 1 : wide > reachOf(afar(way.azimuth), aspect) * 0.5 ? 1 : new Set(ids).size > 4 ? 0.5 : 0 })
      shot.note = note; shot.seen = note.open
      if (kept?.note && note.mark <= kept.note.mark + (p.how === 'through' ? 1.5 : 0)) continue
      const image = t.photo(studio)
      if (!job.quick) {
        // In a row there is no room for the little one: nearer, and its line thicker.
        const small: Pose = { ...pose, eye: pose.target.map((c, k) => c + (pose.eye[k] - c) * (p.how === 'through' || meet || huge ? 1 : share < 0.04 ? 0.72 : 0.86)) as V3 }
        studio.shoot(small, ROW.width, ROW.height, 3, { ...marks, rim: crowd ? 0.4 : 1.5, grow: tiny || share < 0.03 ? 1.8 : crowd ? 0.9 : 0.4, rings: marks.rings?.map((x) => ({ ...x, r: Math.max(x.r, 0.16) })) ?? [], veil: marks.veil }); shot.row = await t.photo(studio)
      }
      shot.image = await image; shot.ms.photo = now() - chosen; kept = shot
      if (note.mark < GOOD && !job.quick && turn < 2) continue
      if (!job.clip) break
    } else kept = shot
    if (job.clip && !t.stopped?.()) { const c = job.clip, q = c.height / 600, s = inset && { x: inset.x * (c.width / job.photo.width), y: inset.y * (c.height / job.photo.height), w: inset.w * (c.width / job.photo.width), h: inset.h * (c.height / job.photo.height) }, at = now(); kept.clip = await t.record(studio, c, (x) => studio.shoot(path(x), c.width, c.height, 2, { ...marks, rim: (crowd ? 0.7 : 2.6) * q, grow: tiny ? 2.6 * q : crowd ? 1.6 * q : 0, rings: meet ? rings(path(x), 0.05) : spot ? rings(path(x), 0.05, 1, spot) : marks.rings?.length ? rings(path(x), 0.06, 0.12) : [] }, s)); kept.ms.clip = now() - at }
    break
  }
  studio.near(null)
  // Nothing of it in the picture is worse than no picture.
  return kept && kept.note && kept.note.size < 0.0004 ? empty('unseen') : kept
}

interface Stance { ways: Way[]; free?: boolean; still?: boolean; stair?: boolean; /** Metres from the step to what crosses over it. */ head?: number; climb?: number }
/**
 * From where one stands before what cannot be used, at the height of the eyes.
 * Something in front of a door: a little to a side, or it would hide the door.
 * `free`: there is room between them now, and only from the front is it seen.
 * A stair: from its foot, as who goes up, with what crosses it over the steps.
 */
function standing(rim: Float64Array, angle: number, other: Box): Stance {
  const c = cornersOf([other]), mid = centreOf(other), along = (a: number, l: ArrayLike<number>): [number, number] => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < l.length; i += 3) { const d = l[i] * Math.cos(a) + l[i + 2] * Math.sin(a); lo = Math.min(lo, d); hi = Math.max(hi, d) } return [lo, hi] }
  let low = Infinity, high = -Infinity; for (let i = 1; i < rim.length; i += 3) { low = Math.min(low, rim[i]); high = Math.max(high, rim[i]) }
  const tall = high - low, end = (top: boolean): [number, number] => { let x = 0, z = 0, n = 0; for (let i = 0; i < rim.length; i += 3) if (top ? rim[i + 1] > high - tall * 0.2 : rim[i + 1] < low + tall * 0.2) { x += rim[i]; z += rim[i + 2]; n++ } return [x / Math.max(1, n), z / Math.max(1, n)] }
  const [x0, z0] = end(false), [x1, z1] = end(true)
  if (tall > 1 && Math.hypot(x1 - x0, z1 - z0) > tall * 0.6) {
    const up = Math.atan2(z1 - z0, x1 - x0), [a, b] = along(up, rim), at = clamp((mid[0] * Math.cos(up) + mid[2] * Math.sin(up) - a) / (b - a), 0, 1)
    return { ways: [0, -0.25, 0.25].map((x) => ({ azimuth: up + Math.PI + x, up: 0.14 })), still: true, stair: true, head: other.min[1] - (low + at * tall) }
  }
  const wide = (a: number): number => { const [lo, hi] = along(a, rim); return hi - lo }, across = wide(angle) < wide(angle + Math.PI / 2) ? angle : angle + Math.PI / 2, [d0, d1] = along(across, rim), [o0, o1] = along(across, c), to = o0 + o1 >= d0 + d1 ? across : across + Math.PI
  // The one that is at a side now is nearer: from the other side of the front, the room between them is seen.
  const [s0, s1] = along(to + Math.PI / 2, rim), [q0, q1] = along(to + Math.PI / 2, c), after = q0 > s1 - 0.02, free = after || q1 < s0 + 0.02
  return { ways: (free ? [0.12, 0.2].map((x) => (after ? -x : x)) : [-0.62, -0.42, 0.42, 0.62]).map((x) => ({ azimuth: to + x, up: free ? 0.1 : 0.13 })), free, still: free }
}

/** What of `b` is over `a`. */
const overOf = (a: Box, b: Box): Box => ({ min: [Math.max(a.min[0], b.min[0]), b.min[1], Math.max(a.min[2], b.min[2])], max: [Math.min(a.max[0], b.max[0]), b.max[1], Math.min(a.max[2], b.max[2])] })
/** Metres from side to side of the picture, where it looks. */
const reachOf = (p: Pose, aspect: number): number => 2 * Math.hypot(...p.eye.map((x, k) => x - p.target[k])) * Math.tan((p.fov * RAD) / 2) * aspect
/** Nearly all of it is edge. */
function slim(l: Uint32Array): boolean { const w = NOTE.w; let n = 0, deep = 0; for (let i = w * 3; i < l.length - w * 3; i++) if (l[i]) { n++; if (l[i - 3] && l[i + 3] && l[i - w * 3] && l[i + w * 3]) deep++ } return n > 0 && deep < n * 0.12 }
/** The corner that covers least: first of what was asked for, then of what is around it. */
function cornerFor(alone: Uint32Array, ids: Uint32Array, w: number, h: number, gx: number, gy: number): { x: number; y: number } {
  let best = { x: 0, y: 0 }, least = Infinity
  for (const [k, [x, y]] of ([[1 - gx - w, 1 - gy - h], [gx, 1 - gy - h], [1 - gx - w, gy], [gx, gy]] as const).entries()) {
    let cost = k * 0.4
    for (let b = Math.floor(y * NOTE.h); b < (y + h) * NOTE.h; b++) for (let a = Math.floor(x * NOTE.w); a < (x + w) * NOTE.w; a++) { const i = b * NOTE.w + a; if (alone[i]) cost += 50; else if (ids[i]) cost += 0.004 }
    if (cost < least) { least = cost; best = { x, y } }
  }
  return best
}
