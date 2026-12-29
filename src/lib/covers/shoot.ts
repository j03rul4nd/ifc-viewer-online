// ─── From some models to a photo and a clip ───────────────────────────────────
// What the worker does, without the worker around it: chooses where to look from
// with small trial pictures, takes the photo and, if asked, records the arc.

import { beside, boxOf, centreOf, cutFor, cutPoints, diagonal, falls, fit, gap, heartOf, isBox, lightFor, nearer, planOf, shapeOf, shoulder, sizeOf, subjectOf, waysOf, type Box, type Plan, type Pose, type Shape, type V3, type View, type Way } from './camera'
import { detail, softer } from './detail'
import { best, judge, lookAt, NOTE, rank, uncovered, type Look, type Note } from './measure'
import { ARC, cameraPath, frames, type Clip } from './motion'
import { PIN, pins } from './pin'
import { CORE, GROUND, RICH, SPACE, type Model } from './read'
import type { Missing } from './refill'
import { coloursOf, drawnFor, leftOut, rimOf, stageOf, standOf, whyNot, type Placing } from './stage'
import { spotOf, type Spot } from './spots'
import { HOURS, rimOfTheme, Studio, type Hour, type Marks, type Paint, type Theme } from './studio'

export type { Placing } from './stage'
/** How one thing is shown: from outside with nothing taken away, its floor open, or seen through the building. */
export type How = 'outside' | 'cut' | 'through'
/** What was chosen for the photo: the clip starts from it and does not choose again. */
export interface Chosen { way: Way; hand: 1 | -1; how?: How; /** Radians that the clip goes round. */ arc?: number }
/** Why there is no picture. `gone`: these files do not have it. `unseen`: from nowhere is it seen. */
export type NoShot = 'no-shape' | 'gone' | 'heavy' | 'unseen' | 'empty'

/** What a version did to a thing, as far as a picture can show it. */
export type Mark = 'added' | 'moved' | 'reshaped' | 'removed'
export interface Painted { /** With `only`: of which of the versions it says it. */ of?: number; mark?: Mark; /** Which of the models of the job. */ model: number; guids: string[]; color: V3; alpha?: number; /** All that is built in that model, whatever `guids` says. */ all?: true; /** Instead of `guids`, the first of these that has a shape, when they have none. */ or?: string[][]; /** Only if it is not where it is in this other model of the job: where a thing was before it was moved. */ unlike?: number; /** With `unlike`, its colour when that other model does not have it at all: it is gone, and not moved. */ alone?: V3 }
export interface Job {
  id: string
  models: Array<{ key: string; place?: Placing }>
  theme: Theme
  photo: { width: number; height: number }
  clip: Clip | null
  painted?: Painted[]
  /** What a heavy file left out has been read again (./refill): it is not asked for twice. */
  filled?: boolean
  /** The frame goes around what is painted, and not around the whole. */
  close?: boolean
  /** What is not painted keeps its colours. */
  coloured?: boolean
  /** Where two things meet: metres of the first model, x to the east, y up, z to the south. */
  at?: V3
  /** Seen from above, cut at the height of a person. */
  storey?: { /** By its name; without one, or with one that is not there, the one that has most in it near the street. */ name?: string }
  /** Of these models, only this one is drawn: from where to look, and how far, is chosen with all of them, so that each one is seen from the same place. What is painted `of` any of them is near enough in all; in this one only its own is. */
  only?: number
  /** Points of that storey, metres of the first model, x to the east and y to the north. */
  /** `middle`: one in the middle of the floor, to say what a point on it is. */
  pins?: { at: Array<readonly [number, number]> | 'middle'; color: V3 }
  view?: View
  chosen?: Chosen
  /** Somebody is turning it: a smaller drawing, and the next one is of the same models. */
  quick?: boolean
  /** The light of the project. */
  hour?: Hour
  /** One thing stands in front of another: which of `painted` is the one that cannot be used. It is seen whole, from the side of who wants to use it. */
  front?: number
  /** Only the clip is missing. */
  noPhoto?: boolean
  /** Where these are in the picture (./spots). `model`: which one of the job. `at`: a point of its own, as the one above. */
  find?: Array<{ id: string; parts: Array<{ model: number; guids: string[] }>; at?: V3 }>
}
export interface Shot {
  /** There is none, and this is why. */
  none?: NoShot
  /** There is none yet: these pieces were asked for, and their file was drawn without them. */
  missing?: Missing[]
  image?: Blob; clip?: Blob
  /** The same for a row of a list: nearer, without the little one of the corner. */
  row?: Blob
  /** Of one thing: how it is shown, whether the little building is in a corner, how many were taken out of the way, and whether it is far from everything else. */
  /** With `only`: how many of each it shows. `mostly`: it is another building, and painting all of it would say less than its own colours. */
  marks?: Partial<Record<Mark, number>>; mostly?: boolean
  how?: How; little?: boolean; taken?: number; apart?: boolean; /** Below its floor, that is seen through. */ under?: boolean
  /** Which of what was asked for is in it, by its place in `painted`. */
  shown?: number[]
  width: number; height: number
  shape: Shape
  /** It was cut to see inside. */
  cut: boolean
  /** Elements left out for being lost far away. */
  lost: number
  /** What was asked for is seen, from 0 to 1. */
  seen: number
  chosen: Chosen
  /** What the finished picture says. */
  note?: Note
  /** The camera of the photo, metres of the files: x to the east, y up, z to the south. */
  pose?: Pose
  /** For each thing of `find`, its pieces that are in the picture. */
  found?: Record<string, Spot[]>
  ms: { choose: number; photo: number; clip: number }
}

/** theme-allow-color: it goes into the picture. What a floor has, when nothing is wrong with it. */
const FLOOR: V3 = [0.3, 0.58, 1]
const TRIAL = { w: 128, h: 80 }
/** From this share of what is built on, what is different is the building. */
const MOSTLY = 0.5
export const now = (): number => performance.now()
export const empty = (none: NoShot): Shot => ({ none, width: 0, height: 0, shape: 'block', cut: false, lost: 0, seen: 0, chosen: { way: { azimuth: 0, up: 0 }, hand: 1 }, ms: { choose: 0, photo: 0, clip: 0 } })

export interface Tools { studio: Studio; model: (key: string) => Model | undefined; photo: (s: Studio) => Promise<Blob>; record: (s: Studio, c: Clip, draw: (t: number) => void) => Promise<Blob | undefined>; stopped?: () => boolean; breathe?: () => Promise<void> }

/** The clearest place of a floor: as far as can be from what stands on it, with something standing on its four sides. */
function middleOf(m: Model, k: number | null): Array<readonly [number, number]> | null {
  const tall: Array<[number, number, number, number]> = []
  for (let e = 0; e < m.storey.length; e++) { const b = m.boxes.subarray(e * 6, e * 6 + 6); if (m.storey[e] === k && !(m.flags[e] & SPACE) && Number.isFinite(b[0]) && b[4] - b[1] > 1.2) tall.push([b[0], b[2], b[3], b[5]]) }
  if (tall.length < 3 || tall.length > 4000) return null
  const x0 = Math.min(...tall.map((t) => t[0])), x1 = Math.max(...tall.map((t) => t[2])), y0 = Math.min(...tall.map((t) => t[1])), y1 = Math.max(...tall.map((t) => t[3]))
  let best: readonly [number, number] | null = null, far = 0
  for (let i = 1; i < 28; i++) for (let j = 1; j < 28; j++) {
    const x = x0 + ((x1 - x0) * i) / 28, y = y0 + ((y1 - y0) * j) / 28, side = [false, false, false, false]; let d = Infinity
    for (const [a, b, c, e] of tall) {
      d = Math.min(d, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - e)))
      if (y >= b && y <= e) { if (c <= x) side[0] = true; if (a >= x) side[1] = true }
      if (x >= a && x <= c) { if (e <= y) side[2] = true; if (b >= y) side[3] = true }
    }
    if (side.every(Boolean) && d > far) { far = d; best = [x, y] }
  }
  return best && [best]
}

export async function shoot(job: Job, t: Tools): Promise<Shot | null> {
  const from = now(), { studio } = t, aspect = job.photo.width / job.photo.height
  const got = job.models.map((x) => t.model(x.key))
  if (!got.length || got.some((m) => !m)) return null
  const origin = got[0]!.origin, placed = job.models.map((x, i) => standOf(got[i]!, x.place, origin))
  // From here on, everything is counted from there.
  const to = (p: V3, h: 1 | -1): V3 => p.map((x, k) => x - h * origin[k]) as V3, far = (p: Pose): Pose => ({ ...p, eye: to(p.eye, -1), target: to(p.target, -1) }), meet = job.at && to(job.at, 1)
  if (job.pins?.at.length && job.storey) {
    const m = placed[0].model, k = storeyIn(m, job.storey.name), z = k === null ? NaN : m.storeys[k].z, wide = Math.max(4, ...[0, 2].map((q) => { let l = Infinity, h = -Infinity; for (let i = 0; i < m.boxes.length; i += 6) if (Number.isFinite(m.boxes[i + q])) { l = Math.min(l, m.boxes[i + q]); h = Math.max(h, m.boxes[i + q + 3]) } return h - l }))
    const at = job.pins.at === 'middle' ? middleOf(m, k) : job.pins.at.map(([x, y]) => [x - origin[0], -y - origin[2]] as const)
    if (Number.isFinite(z) && at) placed.push({ model: pins(at.map(([x, y]) => [x, z + 0.05 - origin[1], y]), Math.min(7, Math.max(1.3, wide * 0.135))), move: [0, 0, 0], turn: 0 })
  }
  // One of two that cross, without the other, says nothing.
  if (!job.filled && job.painted?.length) {
    const missing = job.models.flatMap((_, k) => { const l = leftOut(got[k]!, job.painted!.flatMap((p) => (p.model === k || p.unlike === k ? [...p.guids, ...(p.or ?? []).flat()] : []))); return l.length ? [{ model: k, guids: l }] : [] })
    if (missing.length && (job.close || job.only !== undefined || job.painted.every((p) => !p.all && !p.guids.some((id) => drawnFor(got[p.model]!, id).length)))) return { ...empty('heavy'), missing }
  }
  studio.put(placed); studio.near(null)
  const g = stageOf(placed, placed.length > job.models.length), { base, items, flags, of } = g
  const painted = new Map<number, Painted>(), shown = new Set<number>(), wanted: string[] = [], marked: Partial<Record<Mark, number>> = {}
  const mark = (own?: number): void => { for (const [n, p] of (job.painted ?? []).entries()) {
    if (own !== undefined && p.of !== own) continue
    const m = placed[p.model]?.model; if (!m) continue
    if (p.all) { of.forEach(([k], i) => { if (k === p.model && !(flags[i] & (SPACE | GROUND)) && isBox(items[i].box)) painted.set(i, p) }); shown.add(n); continue }
    for (const l of [p.guids, ...(p.or ?? [])]) {
      wanted.push(...l); let any = false, last = ''
      for (const id of l) for (const e of drawnFor(m, id)) {
        const i = base[p.model] + e; if (p.mark && flags[i] & SPACE) continue
        const other = p.unlike === undefined ? [] : drawnFor(placed[p.unlike].model, id).map((x) => items[base[p.unlike!] + x].box)
        if (other.some((b) => [0, 1, 2].every((k) => Math.abs(b.min[k] - items[i].box.min[k]) < 0.005 && Math.abs(b.max[k] - items[i].box.max[k]) < 0.005))) continue
        painted.set(i, p.alone && !other.length ? { ...p, color: p.alone } : p); any = true; if (p.mark && last !== id) { last = id; marked[p.mark] = (marked[p.mark] ?? 0) + 1 }
      }
      if (any) { shown.add(n); break }
    }
  } }
  mark()
  // What is asked for has no shape: a picture without it would say what is not true.
  if (job.painted?.length && !painted.size && job.only === undefined) return empty(whyNot(got as Model[], wanted))
  // Eleven walls of a house of twelve have no place of their own to go near to: that is the house.
  const area = (l: Iterable<number>): number => { let n = 0; for (const i of l) if (isBox(items[i].box)) n += items[i].area; return n }, spread = !meet && painted.size > 3 && area(painted.keys()) > area(g.subject.keep) * 0.5
  if (job.close && painted.size && !spread) { const s = await detail(g, job, painted, meet || undefined, t, from); return s && !s.none ? { ...s, shown: [...shown], lost: g.subject.lost.length } : s }

  if (job.pins) flags.forEach((f, i) => { if (f & PIN) painted.set(i, { model: -1, guids: [], color: job.pins!.color }) })

  let subject = g.subject
  if (!subject.keep.length) return empty('empty')
  const hidden = new Set(subject.lost.filter((i) => !(flags[i] & PIN) && !painted.has(i))), whole = subject.box
  flags.forEach((f, i) => { if (f & SPACE && !painted.has(i)) hidden.add(i) })
  const storey = job.storey ? storeyIn(placed[0].model, job.storey.name) : null
  if (job.storey && storey === null) return empty('empty')
  if (storey !== null) {
    const mine = subject.keep.filter((i) => of[i][0] === 0 && placed[0].model.storey[of[i][1]] === storey)
    if (!mine.length) return empty('empty')
    const keep = new Set(mine); items.forEach((_, i) => { if (!keep.has(i) && !(flags[i] & PIN)) hidden.add(i) })
    subject = { keep: mine, box: boxOf(mine.map((i) => items[i].box)), lost: subject.lost }
  }
  // Its garden, its street and its parking are behind it and around it, and not what is framed.
  const heart = storey === null ? heartOf(items, subject) : null
  if (heart) subject = { ...subject, box: heart, keep: subject.keep.filter((i) => gap(items[i].box, heart) === 0 && items[i].core) }
  const rim = subject === g.subject ? g.rim : rimOf(placed, base, new Set(subject.keep)), spots = job.only === undefined ? [] : [...painted.keys()].filter((i) => beside(items[i].box, subject.box)), points = spots.length ? nearer(rim, subject.box, rimOf(placed, base, new Set(spots)), boxOf(spots.map((i) => items[i].box))) : rim
  const all: Box = { min: [...whole.min], max: [...whole.max] }
  const plan: Plan = subject === g.subject ? g.plan : planOf(rim), shape = storey !== null ? 'block' : shapeOf(items, subject, plan, isCovered())

  /** The ground, looked at from right over it, hides the most of it; or everything that is built is under the street. */
  function isCovered(): boolean {
    const under = placed.map((p, k) => { const zero = p.model.storeys.filter((s) => Number.isFinite(s.z) && s.z > -0.5).sort((a, b) => a.z - b.z)[0]?.z, deep = p.model.storeys.some((s) => s.z < -2.5); return deep && zero !== undefined ? zero - origin[1] + 0.6 + (job.models[k]?.place?.dz ?? 0) : null })
    let low = 0, sum = 0
    for (const i of subject.keep) { const u = under[of[i][0]]; if (items[i].core) { sum += items[i].area; if (u !== null && items[i].box.max[1] <= u) low += items[i].area } }
    if (sum > 0 && low / sum > 0.6) return true
    if (!items.some((x) => x.ground && isBox(x.box))) return false
    const p = fit(rim, { azimuth: 0, up: 1.55 }, aspect), kept = new Set(subject.keep), asked = (i: number): boolean => kept.has(i)
    const paint = (only: boolean): void => studio.paint((k, e) => (kept.has(base[k] + e) || (!only && (flags[base[k] + e] & GROUND)) ? { alpha: 1 } : { alpha: 0 }), (_k, _e, c) => c)
    studio.trim(null, null, all); paint(true); const alone = studio.try(p, TRIAL.w, TRIAL.h, false).ids; paint(false)
    return uncovered(alone, studio.try(p, TRIAL.w, TRIAL.h, false).ids, asked).share < 0.35
  }

  /** The height of the street, when the file says it and most of what is built is over it. */
  function streetOf(): number | null {
    const low = subject.box.min[1], zero = placed.flatMap((p, k) => p.model.storeys.filter((s) => Number.isFinite(s.z) && Math.abs(s.z) < 0.9).map((s) => s.z - origin[1] + (job.models[k]?.place?.dz ?? 0))).sort((a, b) => Math.abs(a + origin[1]) - Math.abs(b + origin[1]))[0]
    // What was asked for is never cut away.
    if (zero !== undefined && few && [...painted.keys()].some((i) => isBox(items[i].box) && items[i].box.min[1] < zero - 0.1)) return null
    return zero !== undefined && zero - low > 1.5 && zero - low < (subject.box.max[1] - low) * 0.45 ? zero - 0.02 : null
  }

  const own = coloursOf(g, shape === 'services'); let few = painted.size > 0 && !job.coloured && !job.pins
  /** Of versions of one thing, what is in all of them is in the way of what is not: from where to look is chosen with it once. */
  const twice = new Set<number>(); if (job.only !== undefined && few) { of.forEach(([k], i) => { if (k && !painted.has(i)) twice.add(i) }) }
  /** Most of what is seen was asked for. */
  let most = false, mostly = false
  const dress = (): void => studio.paint((k, e): Paint | null => {
    const i = base[k] + e, p = painted.get(i)
    if (hidden.has(i) || twice.has(i)) return { alpha: 0 }
    if (p) return { color: most ? softer(p.color, job.theme) : p.color, asked: few && !most, ...(p.alpha !== undefined ? { alpha: p.alpha } : {}), ...(flags[i] & SPACE ? { alpha: 0.6 } : {}) }
    return few && !(flags[i] & GROUND) ? { pale: true } : null
  }, own, job.theme)

  const ground = items.filter((x) => x.ground && isBox(x.box)), land = ground.length ? boxOf(ground.map((x) => x.box)) : null
  const wide = Math.max(1e-6, Math.hypot(...sizeOf(subject.box).filter((_, k) => k !== 1)) / 2), mid = centreOf(subject.box)
  const plot = !!land && [0, 2].every((k) => land.min[k] < mid[k] - wide * 1.3 && land.max[k] > mid[k] + wide * 1.3)
  const paper = shape === 'ground' || (land && shape !== 'buried' && !plot) ? Math.min(land!.min[1], subject.box.min[1]) : plot ? null : subject.box.min[1]
  const about: Box = { min: [...subject.box.min], max: [...subject.box.max] }
  if (shape === 'buried' && land) { about.max[1] = Math.max(about.max[1], Math.min(land.max[1], about.max[1] + sizeOf(about)[1])) }
  // A basement hung over the paper is not how anybody sees a building: it stands on its street, and what is under it is under it.
  // A tree of the plot is not land.
  const lies = ground.some((x) => { const [a, h, b] = sizeOf(x.box); return a * b > wide * wide * 0.8 && h < Math.min(a, b) * 0.6 })
  const street = storey === null && !lies && !job.pins && (!job.view || job.view.up > 0.03) && job.only === undefined && (shape === 'block' || shape === 'low' || shape === 'tower' || shape === 'line') ? streetOf() : null, floor = street ?? paper
  studio.thick = shape === 'services' ? 0.0032 : 0; studio.inside = shape === 'buried' || storey !== null ? 1 : 0
  const air = { air: shape === 'tower' ? 0.07 : shape === 'line' ? 0.05 : 0.085, floor: 0.012 }
  const cutAt = (w: Way): { normal: V3; at: number } | null => (street !== null ? { normal: [0, -1, 0], at: -street } : storey !== null ? { normal: [0, 1, 0], at: storeyCut(placed[0].model, storey, subject.box) } : shape === 'buried' ? cutFor(subject.box, plan, w) : null)

  const ways: Way[] = storey !== null ? [1, -1].flatMap((h) => [0, Math.PI].map((s) => ({ azimuth: plan.angle + Math.PI / 2 + s + h * 0.42, up: 0.98 }))) : waysOf(shape, plan)
  const framed = (w: Way): Float64Array => { const c = cutAt(w); return c ? cutPoints(points, c) : points }
  dress()
  let way = ways[0], hand: 1 | -1 = 1, sun: 1 | -1 = 1
  const low = job.hour === undefined ? 0 : HOURS[job.theme][job.hour].low
  const setFor = (w: Way) => ({ theme: job.theme, hour: job.hour, light: lightFor(w, shape, sun, low), about: street === null ? about : { ...about, min: [about.min[0], street, about.min[2]] as V3 }, floor, cut: cutAt(w), within: null })
  if (job.chosen) { way = job.chosen.way; hand = job.chosen.hand } else if (job.view) way = { azimuth: job.view.azimuth, up: job.view.up }
  else {
    const test = (w: Way): Look => { studio.trim(cutAt(w), null, about); return lookAt({ width: TRIAL.w, height: TRIAL.h, ...studio.try(fit(framed(w), w, aspect, air), TRIAL.w, TRIAL.h) }, (i) => (flags[i] & RICH) !== 0 || painted.has(i)) }
    // Of what was asked for, from where most of it is seen without looking through anything.
    const mine = (w: Way): number => { if (!few) return 0; const p = fit(framed(w), w, aspect, air), l = studio.try(p, TRIAL.w, TRIAL.h, false).ids; let n = 0; for (const x of l) if (x && painted.has(x - 1)) n++; return n }
    const looks = ways.map(test), seen = ways.map(mine), top = Math.max(1, ...seen), scores = rank(looks).map((s, i) => s + (few ? 0.5 * (seen[i] / top) : 0))
    way = ways[best(scores)]
    if (t.stopped?.()) return null
    // Towards the side that has more to show, and never towards the other face of a cut.
    const front = plan.angle + Math.PI / 2, off = Math.atan2(Math.sin(way.azimuth - front), Math.cos(way.azimuth - front)), side = Math.abs(off) > Math.PI / 2 ? off - Math.sign(off) * Math.PI : off
    if (shape === 'buried' || storey !== null) hand = side > 0 ? -1 : 1
    else { const [a, b] = ([1, -1] as const).map((h) => { const l = [0.5, 1].map((s) => test({ azimuth: way.azimuth + h * ARC * s, up: way.up * 0.9 })); return l }); const r = rank([...a, ...b]); hand = r[0] + r[1] >= r[2] + r[3] ? 1 : -1 }
  }
  const arc = cameraPath(framed(way), way, hand, aspect, air), near = job.view?.near ?? 1
  const path = near === 1 ? arc : (x: number): Pose => { const p = arc(x); return { ...p, eye: p.target.map((c, k) => c + (p.eye[k] - c) * near) as V3 } }
  // A few pipes in a big building would be scratches in a small picture: they are drawn wider, until there is something to see.
  if (shape === 'services') for (const w of [0.0032, 0.0046, 0.006, 0.0075]) { studio.thick = w; const l = studio.try(path(0), TRIAL.w, TRIAL.h, false).ids; let n = 0; for (const x of l) if (x) n++; if (n > l.length * 0.15) break }
  { // The colours of the trial say which way each surface looks: 3 to 10 are the eight upright ones.
    const c = cutAt(way), f = Array.from({ length: 8 }, () => 0); studio.trim(c, null, about)
    for (const x of studio.try(path(0), TRIAL.w, TRIAL.h).faces ?? []) if (x >= 3 && x < 11) f[x - 3]++
    sun = shoulder(way, f)
  }
  // A floor of four columns seen from above is an empty sheet: something else tells more.
  // What it has is then shown in its place, seen through the building.
  if (storey !== null && lookAt({ width: TRIAL.w, height: TRIAL.h, ...studio.try(path(0), TRIAL.w, TRIAL.h, false) }).fill < 0.04) {
    if (job.pins || job.painted?.length) return empty('empty')
    const m = placed[0].model, all = m.guids.split('\n'), { storey: _floor, ...rest } = job, s = await shoot({ ...rest, close: false, painted: [{ model: 0, guids: subject.keep.map((i) => all[of[i][1]]), color: FLOOR }] }, t)
    return s && !s.none ? { ...s, how: 'through' } : s
  }
  if (job.only !== undefined) {
    // One that is far from the others was left out of the frame: a picture without it would say that it is empty.
    if (!subject.keep.some((i) => of[i][0] === job.only)) return empty('unseen')
    painted.clear(); shown.clear(); twice.clear(); for (const k of Object.keys(marked) as Mark[]) delete marked[k]
    mark(job.only)
    const whole = Math.max(...job.models.map((_, k) => area(subject.keep.filter((i) => of[i][0] === k))))
    if (area(painted.keys()) > whole * MOSTLY) { mostly = true; painted.clear() }
    few = painted.size > 0
    of.forEach(([k], i) => { if (k !== job.only && !painted.has(i)) hidden.add(i) }); dress()
  }
  studio.light(setFor(way))
  studio.ink = shape === 'services' ? 0.25 : 0.55
  const chosen = now()
  await t.breathe?.()
  if (t.stopped?.()) return null
  const pose = path(0)
  if (job.find) {
    const W = 960, H = 600, seen = upright(studio.try(pose, W, H, false, 'bare').ids, W, H), found: Record<string, Spot[]> = {}
    for (const x of job.find) {
      const each = x.parts.flatMap(({ model: k, guids }) => (k < job.models.length ? guids.map((id) => drawnFor(got[k]!, id).map((e) => base[k] + e).filter((i) => isBox(items[i].box) && !hidden.has(i))) : [])).filter((l) => l.length)
      found[x.id] = (x.at ? [spotOf(pose, to(x.at, 1), each.flat(), seen, W, H, true)] : each.map((l) => spotOf(pose, centreOf(boxOf(l.map((i) => items[i].box))), l, seen, W, H))).filter((s): s is Spot => !!s)
    }
    return { width: W, height: H, shape, cut: shape === 'buried', lost: subject.lost.length, seen: 1, chosen: { way, hand }, pose: far(pose), found, ms: { choose: chosen - from, photo: 0, clip: 0 } }
  }
  // What was asked for and is behind something is seen through it: each one in its place, and none left out.
  const group = groupsOf(painted), asked = (i: number): boolean => painted.has(i)
  const alone = few ? upright(studio.try(pose, NOTE.w, NOTE.h, false, 'asked').ids, NOTE.w, NOTE.h) : null, ids = alone || !job.noPhoto ? upright(studio.try(pose, NOTE.w, NOTE.h, false, 'bare').ids, NOTE.w, NOTE.h) : new Uint32Array(0)
  let share = 0, open = 1; if (alone) { let n = 0, m = 0; for (let i = 0; i < alone.length; i++) if (alone[i]) { n++; if (ids[i] && asked(ids[i] - 1)) m++ } share = n / alone.length; open = n ? m / n : 0 }
  // Eleven walls of a house of twelve: all red, nobody sees that it is a house. Then it is lighter, and has its own shadows.
  if (few && open > 0.9 && !job.painted!.some((p) => p.all)) { let all = 0; for (const x of ids) if (x) all++; if (all && share * ids.length > all * 0.55) { most = true; dress() } }
  const mine = few ? [...painted.keys()].filter((i) => isBox(items[i].box)) : []
  // What each kind has in the picture: one that is said under it and is behind the others would be looked for in vain.
  const dots: Partial<Record<Mark, number>> = {}; if (alone && job.only !== undefined) for (const x of alone) { const m = x ? painted.get(x - 1)?.mark : undefined; if (m) dots[m] = (dots[m] ?? 0) + 1 }
  /** A few small ones in a big building: a circle around each, or nobody would find them. */
  const rings = (p: Pose, least: number): Marks['rings'] => {
    const rare = (i: number): boolean => { const m = painted.get(i)!.mark; return !!m && marked[m]! <= 3 }, lost = (i: number): boolean => rare(i) && (dots[painted.get(i)!.mark!] ?? 0) < ids.length * 0.0006
    const some = mine.length <= 12 ? mine : mine.filter(rare); if (some.length > 12) return []
    const l = some.flatMap((i) => { const f = falls(p, centreOf(items[i].box), aspect), half = diagonal(items[i].box) / 2, r = f ? half * f.metre : 0, behind = lost(i); return f ? [{ x: f.x, y: f.y, r: behind ? Math.min(r, 0.06) : r, behind, color: painted.get(i)!.color }] : [] })
    // One that needs it, and all of its size have it: one with and one without would look like two different things.
    return l.some((x) => x.behind || x.r <= 0.035) ? l.filter((x) => x.behind || x.r <= 0.09).sort((a, b) => b.r - a.r)
      // Three that are one behind another are one place.
      .filter((x, k, all) => !x.behind || !all.slice(0, k).some((y) => y.behind && y.color === x.color && Math.hypot((x.x - y.x) * aspect, x.y - y.y) < y.r)).map(({ behind: _, ...x }) => ({ ...x, r: Math.max(least, x.r * 1.3) })) : []
  }
  const marks = (p: Pose, height: number, row = false): Marks | null => (!few || most ? null : { how: 'through', rim: (row ? 1.3 : share > 0.25 ? 1.6 : 2.4 * (height / 600)), grow: share / Math.max(1, mine.length) > 0.004 ? 0 : row ? (share / mine.length < 0.0004 ? 2.4 : 1.4) : (share / mine.length < 0.0004 ? 4.5 : 2) * (height / 600), veil: open < 0.9 ? 0.32 : 0.1, behind: 0.84, rings: row && mine.length > 3 ? [] : rings(p, row ? 0.13 : 0.045) })
  let image: Blob | undefined, row: Blob | undefined, note: Note | undefined
  if (!job.noPhoto) {
    studio.shoot(pose, job.photo.width, job.photo.height, job.quick ? 2 : 3, marks(pose, job.photo.height)); const rgba = studio.small(NOTE.w, NOTE.h)
    note = judge({ w: NOTE.w, h: NOTE.h, rgba, ids: alone ? alone.map((x, i) => x || ids[i]) : ids, alone: alone ?? ids, group: alone ? group : () => -1, whole: !alone, place: 1, line: rimOfTheme(job.theme), circled: !!marks(pose, 600)?.rings?.length })
    // An empty sheet says nothing, and says it as if it were true.
    if (note.fill < 0.002 || (alone && !share)) return empty(alone ? 'unseen' : 'empty')
    image = await t.photo(studio)
    if (few && !job.quick) { studio.shoot(pose, 216, 135, 3, marks(pose, 135, true)); row = await t.photo(studio) }
    // At the size of a stamp what tells two buildings apart is their outline: nearer, and with a firmer line.
    else if (!few && !job.quick && storey === null) { const ink = studio.ink; studio.ink = Math.min(1, ink * 1.7); studio.shoot(job.view ? pose : fit(framed(way), way, aspect, { air: 0.03, floor: 0.005 }), 216, 135, 3, null); studio.ink = ink; row = await t.photo(studio) }
  }
  const took = now()
  let clip: Blob | undefined
  if (job.clip && !t.stopped?.()) { const c = job.clip; clip = await t.record(studio, c, (x) => studio.shoot(path(x), c.width, c.height, 2, marks(path(x), c.height))) }
  return { ...(image ? { image } : {}), ...(row ? { row } : {}), ...(clip ? { clip } : {}), width: job.photo.width, height: job.photo.height, shape, cut: shape === 'buried', lost: subject.lost.length, seen: 1, shown: [...shown], ...(mostly ? { mostly } : few && Object.keys(marked).length ? { marks: marked } : {}), ...(note ? { note } : {}), chosen: { way, hand }, ms: { choose: chosen - from, photo: took - chosen, clip: now() - took } }
}
/** The colour of each one as a number, for the notes. */
export const groupsOf = (painted: ReadonlyMap<number, Painted>): ((i: number) => number) => { const l = [...new Set([...painted.values()].map((p) => `${p.color}`))], of = new Map([...painted].map(([i, p]) => [i, l.indexOf(`${p.color}`)] as const)); return (i) => of.get(i) ?? -1 }
export { frames }

/** WebGL gives the lowest row first. */
export function upright(l: Uint32Array, w: number, h: number): Uint32Array { const out = new Uint32Array(l.length); for (let y = 0; y < h; y++) out.set(l.subarray((h - 1 - y) * w, (h - y) * w), y * w); return out }

/** The storey that is asked for, or the one with most in it of the ones near the street. */
function storeyIn(m: Model, name?: string): number | null {
  const n = new Map<number, number>(); m.storey.forEach((s, e) => { if (s >= 0 && m.flags[e] & (CORE | RICH)) n.set(s, (n.get(s) ?? 0) + 1) })
  const named = name === undefined ? -1 : m.storeys.findIndex((s) => s.name === name); if (named >= 0 && n.has(named)) return named
  const most = Math.max(0, ...n.values()); if (!most) return null
  return [...n].filter(([, k]) => k >= most * 0.4).sort(([a], [b]) => Math.abs((m.storeys[a].z || 0) - 0.5) - Math.abs((m.storeys[b].z || 0) - 0.5))[0][0]
}
/** At the height of the eyes over its floor; if nothing says where its floor is, a little over the lowest. */
function storeyCut(m: Model, index: number, box: Box): number {
  const floor = m.storeys[index].z - m.origin[1], h = box.max[1] - box.min[1]
  return Number.isFinite(floor) && floor >= box.min[1] - 1 && floor < box.max[1] ? floor + Math.min(1.5, h * 0.55) : box.min[1] + Math.min(1.8, h * 0.55)
}
