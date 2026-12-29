// ─── Where every model of a project goes, for whoever asks ───────────────────
// One answer for the plan, the photos, the clashes and the 3D: what somebody
// said of the place of each discipline, looked at again for the version of
// today, and whether the models fit together once they are there.

import { officialStreams } from '../workspace/projects/lines'
import { latestIn, previous, streamOf, type Delivery, type Project } from '../workspace/projects/model'
import { fitAll, fitOf, offFloors, quarterOf, scaleOf, strayOf, turnedBack, type Fit, type FitFile, type FitOne, type Placing } from './fit'
import { placedFacts, placedModel, positionId, positionsFor, positionsOf, sameMove, signOf, standingOf, type Position, type Standing } from './positions'
import { placesOf, tellRows, type Row } from './rows'
import type { NoModel } from './site-model'
import type { ClashSeat } from '../workspace/round-clash/types'
import { siteModelKept, type SiteModel } from './store'

export interface Seat {
  d: Delivery
  /** Null: it was not read, or it was kept before this was looked at and its file is gone. */
  fit: FitOne | null
  /** The one it was looked at with. */
  with: Delivery | null
  position: Position | null
  standing: Standing
  /** What was said is of a version that nobody can read any more: it is not known if this one is written the same way. */
  blind?: true
  lost: NonNullable<SiteModel['fit']>['lost']
  /** All of it moved since the version before, and with that one nothing was wrong: it is the one to put back. `back`: what takes it there. */
  strayed?: { since: Delivery; back: Placing; /** When somebody saw it there. */ seen?: string }
  /** Since a version that somebody saw in its place, it is `times` bigger (its unit is another one) or turned a quarter. */
  odd?: { since: Delivery; times?: number }
  /** The others, more than the ones that stayed, moved together after somebody saw them all in their place: this one is where it was, and out of it. `go`: what takes it with them. */
  left?: { by: Delivery[]; go: Placing }
  /** As its file says it fits, and where somebody put it, it does not: what is out of place is that correction, and not its author. */
  spare?: true
}
export interface Seated { seats: Seat[]; /** By discipline: what is done to it to put it in its place. */ moves: ReadonlyMap<string, Position>; got: ReadonlyMap<string, SiteModel | NoModel> }

type Read = SiteModel | NoModel | null | undefined
const fileOf = (m: Read): FitFile | null => (m && typeof m === 'object' && m.fit ? { ...m.fit, heights: m.storeys.map((s) => s.z) } : null)
/** The versions that something was said of and are not the ones of today: what they were like says if it is still good. */
export const saidOf = (versions: readonly Delivery[], positions: ReadonlyMap<string, Position>): string[] => versions.flatMap((d) => { const p = positions.get(streamOf(d)); return p && p.from !== d.id ? [p.from] : [] })

const against = (f: Fit | null | undefined): boolean => !!f && !['fits', 'unknown'].includes(f.say)
/** The versions before the ones that do not agree: which of two is out of place is told by the one that moved. */
/** Somebody looked, and said it with these words: it is worth what it was worth that day. */
const looked = (p: Position | null | undefined): p is Position & { at: string } => !!p?.at && (p.why === 'seen' || p.why === 'by-hand')
/** When it was seen there: putting a model back is not looking at the others again. */
const wordAt = (p: Position): number => Date.parse(p.seen ?? p.at ?? '')
/** The last time that somebody looked before this version came. */
const wordBefore = (l: readonly Position[], d: Delivery): number | null => { const t = l.flatMap((p) => (looked(p) && wordAt(p) < Date.parse(d.at) ? [wordAt(p)] : [])); return t.length ? Math.max(...t) : null }
/** The one that there was that day; null when it is this one, or there was none. */
function versionAt(project: Project, d: Delivery, t: number): Delivery | null { let v: Delivery | undefined = d; for (let n = 0; v && Date.parse(v.at) > t && n < 500; n++) v = previous(project, v.id); return v && v.id !== d.id ? v : null }
export const suspects = (project: Project, { seats }: Pick<Seated, 'seats'>): ReadonlyMap<string, Delivery> => new Map([...seats.flatMap((s) => { const w = s.position ? null : wordBefore(seats.flatMap((x) => (x !== s && x.position ? [x.position] : [])), s.d), v = w && versionAt(project, s.d, w); return v ? [[s.d.id, v] as const] : [] }), ...seats.flatMap((s) => { const b = s.standing === 'ask' && s.position ? project.deliveries.find((d) => d.id === s.position!.from) : undefined; return b ? [[b.id, b] as const] : [] }), ...seats.flatMap((s) => (against(s.fit) && s.fit!.say !== 'units' ? [s.d, ...(s.with ? [s.with] : [])] : [])).flatMap((d) => { const b = previous(project, d.id); return b ? [[d.id, b] as const] : [] })])

/** `whole` false: some are still being read, and nothing that depends on the others is said yet. `before`: by version, the one before it, that has to be in `kept` (`suspects`); and by its own id, the one that something was said of. */
export function seatsOf(versions: readonly Delivery[], raw: ReadonlyMap<string, SiteModel | NoModel>, positions: ReadonlyMap<string, Position>, kept: ReadonlyMap<string, SiteModel | null>, whole = true, before: ReadonlyMap<string, Delivery> = new Map()): Seated {
  const files = versions.map((d) => fileOf(raw.get(d.id))), standing = versions.map((d, i): Standing => {
    const p = positions.get(streamOf(d)); if (!p) return 'none'
    if (p.from !== d.id && !whole) return 'none'
    return standingOf(p, { id: d.id, facts: files[i] }, fileOf(kept.get(p.from)), files.filter((f, k): f is FitFile => !!f && k !== i && !positions.has(streamOf(versions[k]))))
  })
  const moves = new Map(versions.flatMap((d, i) => { const p = positions.get(streamOf(d)); return p && standing[i] === 'used' ? [[streamOf(d), p] as const] : [] }))
  const got = new Map([...raw].map(([id, m]) => { const d = versions.find((x) => x.id === id), p = d && moves.get(streamOf(d)); return [id, p && typeof m === 'object' ? placedModel(m, p) : m] as const }))
  let put = versions.map((d) => { const f = fileOf(got.get(d.id)), p = moves.get(streamOf(d)); return f && p && signOf(p) ? { ...f, moved: true } : f }), has = put.flatMap((f, i) => (f ? [i] : [])), look = (): ReturnType<typeof fitAll> | null => (whole && has.length > 1 ? fitAll(has.map((i) => put[i]!)) : null)
  let all = look()
  // Of two that do not agree, the biggest is not the one that is right: the one that moved is out of place.
  const strayed = new Map<number, NonNullable<Seat['strayed']>>(), told = new Set<number>()
  /** Somebody looked and said that it was in its place, before that version came: with the one of then, whatever the files look like. */
  const said = (j: number, d: Delivery): boolean => { const q = positions.get(streamOf(versions[j])); return standing[j] === 'used' && !!q?.at && (q.why === 'seen' || q.why === 'by-hand') && wordAt(q) < Date.parse(d.at) }
  if (before.size && all?.each.some(against)) for (const i of has) {
    const d = versions[i], since = before.get(d.id), now = files[i], was = since && fileOf(kept.get(since.id)), p = positions.get(streamOf(d))
    // In its place already, by the word of somebody or by itself.
    if (!since || !was || !now || standing[i] === 'used' || standing[i] === 'mended') continue
    const there: FitFile = p ? { ...was, ...placedFacts(was, p), heights: was.heights.map((z) => z + p.dz) } : was, back = strayOf(there, now), rest = has.filter((j) => j !== i)
    // One that goes with somebody, also with how that one was before it was moved, is not alone; and if the version before was out too, that it moved says nothing.
    if (!back || rest.some((j) => fitOf(put[j]!, now).say === 'fits' || (put[j] !== files[j] && fitOf(files[j]!, now).say === 'fits'))) continue
    const then = rest.map((j) => fitOf(put[j]!, there)); if (then.some((f) => f.say === 'fits') || !then.some(against)) strayed.set(i, { since, back })
    else if (rest.some((j) => said(j, d))) { strayed.set(i, { since, back }); told.add(i) }
  }
  // Somebody saw an earlier version of it in its place, and this one has moved whole since: how much is known, also when nothing drawn says where it goes.
  for (const i of has) {
    const p = positions.get(streamOf(versions[i])), since = p && before.get(p.from), was = p && fileOf(kept.get(p.from)), back = standing[i] === 'ask' && since && was && files[i] && !signOf(p) ? strayOf(was, files[i]!) : null
    if (back) { strayed.set(i, { since: since!, back, ...(looked(p) ? { seen: new Date(wordAt(p)).toISOString() } : {}) }); told.add(i) }
  }
  // Bigger or smaller, or turned a quarter: no move of it is known, and it is not in its place either.
  const odd = new Map<number, NonNullable<Seat['odd']>>()
  for (const i of has) {
    const d = versions[i], p = positions.get(streamOf(d)), since = p ? (standing[i] === 'ask' ? before.get(p.from) : undefined) : before.get(d.id), was = since && fileOf(kept.get(since.id)); if (!was || !files[i]) continue
    const times = scaleOf(was, files[i]!); if (times) odd.set(i, { since: since!, times }); else if (!strayOf(was, files[i]!) && quarterOf(was, files[i]!)) odd.set(i, { since: since! })
  }
  // Where nothing drawn says it, there is the word of somebody who looked: it holds while nobody moves whole. Of the ones that do, the most rule.
  const left = new Map<number, NonNullable<Seat['left']>>(), pos = (i: number): Position | undefined => positions.get(streamOf(versions[i])), oldWord = (i: number, d: Delivery): boolean => { const p = pos(i); return looked(p) && wordAt(p) < Date.parse(d.at) }
  if (before.size && has.some((i) => looked(pos(i)))) {
    const went = new Map<number, { since: Delivery; back: Placing }>()
    for (const i of has) {
      const d = versions[i], p = pos(i), since = p ? (standing[i] === 'ask' && !signOf(p) && looked(p) ? before.get(p.from) : undefined) : before.get(d.id), was = since && fileOf(kept.get(since.id)), back = was && files[i] ? strayOf(was, files[i]!) : null
      if (back && since) went.set(i, { since, back })
    }
    const movers = [...went.keys()], one = movers.length > 0 && movers.every((i) => sameMove(went.get(i)!.back, went.get(movers[0])!.back)), rest = has.filter((i) => !went.has(i) && !odd.has(i))
    if (one) {
      const last = movers.reduce((a, i) => (Date.parse(versions[i].at) > Date.parse(versions[a].at) ? i : a)), free = movers.filter((i) => !pos(i)), meets = (i: number, l: readonly number[]): boolean => l.some((j) => fitOf(put[j]!, put[i]!).say === 'fits')
      // Looked at again with the one that had moved already there: it is good, and with it the ones that went the same way.
      const again = rest.some((i) => looked(pos(i)) && free.length > 0 && free.every((k) => wordAt(pos(i)!) >= Date.parse(versions[k].at)))
      const stayed = rest.filter((i) => (looked(pos(i)) ? standing[i] === 'used' && oldWord(i, versions[last]) : !pos(i) && !meets(i, movers)))
      const good = free.length ? again || movers.length > stayed.length : movers.length > stayed.length && !rest.some((i) => looked(pos(i)) && !oldWord(i, versions[last]))
      if (good) {
        for (const i of movers) { strayed.delete(i); told.delete(i); if (standing[i] === 'ask') standing[i] = 'used' }
        if (!again) for (const i of stayed) if (!meets(i, movers)) left.set(i, { by: movers.map((k) => versions[k]), go: turnedBack(went.get(movers[0])!.back) })
      } else for (const i of free) if (!strayed.has(i) && !meets(i, rest) && rest.some((j) => oldWord(j, versions[i]))) { strayed.set(i, went.get(i)!); told.add(i) }
    } else for (const i of movers) {
      // Each one its own way: everyone that moved after somebody saw them all is out, also the one that the others are compared with.
      const t = pos(i) ? null : wordBefore(has.flatMap((j) => (j !== i && pos(j) ? [pos(j)!] : [])), versions[i])
      if (t && !strayed.has(i) && !has.some((j) => j !== i && !went.has(j) && fitOf(put[j]!, put[i]!).say === 'fits')) { strayed.set(i, { ...went.get(i)!, seen: new Date(t).toISOString() }); told.add(i) }
    }
  }
  if (left.size) { put = put.map((f, i) => (f && left.has(i) ? { ...f, strayed: true } : f)); all = look() }
  if (odd.size) { put = put.map((f, i) => (f && odd.has(i) ? { ...f, strayed: true } : f)); all = look() }
  if (strayed.size && (strayed.size < has.length || told.size === strayed.size)) { put = put.map((f, i) => (f && strayed.has(i) ? { ...f, strayed: true } : f)); all = look() } else { strayed.clear(); told.clear() }
  // The other one came right: what was accepted to meet the wrong one is what is left over now.
  const spare = new Set(!whole ? [] : has.filter((i) => { const p = positions.get(streamOf(versions[i])), rest = has.filter((j) => j !== i); return standing[i] === 'used' && !!p && !!signOf(p) && !!files[i] && rest.some((j) => fitOf(put[j]!, files[i]!).say === 'fits') && !rest.some((j) => fitOf(put[j]!, put[i]!).say === 'fits') }))
  if (spare.size && spare.size < has.length) { put = put.map((f, i) => (f && spare.has(i) ? { ...f, strayed: true } : f)); all = look() } else spare.clear()
  const seats = versions.map((d, i): Seat => { const k = has.indexOf(i), seen = all && k >= 0 ? all.each[k] : null, behind = left.get(i), back = behind?.go ?? (told.has(i) ? strayed.get(i)!.back : null), fit = seen && back ? { ...seen, ...(behind ? { with: has.indexOf(versions.indexOf(behind.by[0])) } : {}), say: back.turnDeg ? 'turned' as const : 'moved' as const, move: back, proofs: [], far: undefined, turn: back.turnDeg ? -back.turnDeg : undefined, ...(seen.with < 0 && !behind ? { with: has.findIndex((j) => j !== i) } : {}) } : seen && odd.has(i) ? { ...seen, with: seen.with < 0 ? has.findIndex((j) => j !== i) : seen.with, move: null, proofs: [], far: undefined, ...(odd.get(i)!.times ? { say: 'units' as const, times: odd.get(i)!.times, who: 'b' as const } : { say: 'turned' as const, turn: undefined }) } : seen; return { d, fit, with: fit && fit.with >= 0 ? versions[has[fit.with]] : null, position: positions.get(streamOf(d)) ?? null, standing: standing[i], ...(standing[i] === 'ask' && !fileOf(kept.get(positions.get(streamOf(d))!.from)) ? { blind: true as const } : {}), lost: files[i]?.lost ?? [], ...(strayed.has(i) ? { strayed: strayed.get(i)! } : {}), ...(odd.has(i) ? { odd: odd.get(i)! } : {}), ...(spare.has(i) ? { spare: true as const } : {}), ...(behind ? { left: behind } : {}) } })
  return { seats, moves, got }
}

/** What was said by a person that knows the figures, or that looked, is not discussed; what was accepted from a proposal may be told better. */
/** Moved by hand in the viewer, and nobody has said that it goes there: it may have been to look behind it. */
export const onlyMoved = (s: Pick<Seat, 'position' | 'standing'>): boolean => s.standing === 'used' && s.position?.why === 'viewer' && !!signOf(s.position)
export const settled = (s: Seat): boolean => s.standing === 'used' && !s.spare && !s.left && !onlyMoved(s) && (!s.fit?.move || s.position?.why === 'seen' || s.position?.why === 'by-hand')
/** Only then what is measured between it and the others is worth something. */
export const inPlace = (s: Seat): boolean => settled(s) || s.fit?.say === 'fits'

/** What a search of clashes keeps of it. */
export type SeatIn = ClashSeat & { withId?: string; /** The version that is not of its real size, of the two: nobody can cross it with anything. */ odd?: string }
export function seatIn(s: Seat, p: Position | undefined): SeatIn {
  const { fit: f } = s, m = f?.move, by = f?.far ?? (m ? Math.hypot(m.dx, m.dy, m.dz) : undefined), floors = offFloors(f)
  return { ok: inPlace(s), ...(s.spare ? { spare: true as const } : {}), say: f?.say ?? 'unknown', ...(p ? { p: { dx: p.dx, dy: p.dy, dz: p.dz, turnDeg: p.turnDeg, pivot: p.pivot } } : {}), ...(f?.likely ? { likely: true } : {}), ...(s.with ? { withId: s.with.id } : {}), ...(f?.say === 'units' && !inPlace(s) ? { odd: f.who === 'a' ? s.with?.id : s.d.id } : {}), ...(f?.turn ? { turn: f.turn } : {}), ...(by ? { by } : {}), ...(f?.say === 'apart' && m ? { step: Math.hypot(m.dx, m.dy, m.dz) } : {}), ...(floors ? { floors } : {}) }
}

/** With `read`, what was never read of a file is read now. Without it, only what is kept here. */
export async function seatsNow(project: Project, versions: readonly Delivery[], read?: (d: Delivery) => Promise<SiteModel | NoModel>): Promise<Seated> {
  const { rows } = await placesOf(project.id), positions = positionsFor(rows as Row[], versions), raw = new Map<string, SiteModel | NoModel>()
  for (const d of versions) { const m = read ? await read(d) : await siteModelKept(d.id).catch(() => null); if (m) raw.set(d.id, m) }
  const kept = new Map<string, SiteModel | null>()
  for (const id of saidOf(versions, positions)) {
    let m = await siteModelKept(id).catch(() => null), d = m?.fit || !read ? undefined : project.deliveries.find((x) => x.id === id)
    if (d) { const got = await read!(d).catch(() => null); if (got && typeof got === 'object') m = got }
    kept.set(id, m)
  }
  const seated = seatsOf(versions, raw, positions, kept), before = suspects(project, seated); if (!before.size) return seated
  for (const b of before.values()) { let m = kept.get(b.id) ?? await siteModelKept(b.id).catch(() => null); if (!m?.fit && read) { const got = await read(b); m = typeof got === 'object' ? got : null } kept.set(b.id, m) }
  return seatsOf(versions, raw, positions, kept, true, before)
}

/** A version is about to go: what was said of its place, and held for the newest one, is said of that one from now on, by whom and since when it was. Before its file is forgotten. */
export async function keepWord(project: Project, gone: Delivery): Promise<void> {
  const { rows } = await placesOf(project.id), p = positionsOf(rows as Row[]).get(streamOf(gone)), now = latestIn(project, streamOf(gone)); if (!p || !now || p.from !== gone.id || now.id === gone.id) return
  const { seats } = await seatsNow(project, officialStreams(project).flatMap((s) => latestIn(project, s) ?? []))
  if (seats.find((s) => s.d.id === now.id)?.standing === 'used') await tellRows(project.id, p.by ?? '', 'person', [{ id: positionId(p.stream), kind: 'position', set: { from: now.id, ...(looked(p) ? { seen: p.seen ?? p.at } : {}) } }])
}

/** Where the models are moved to, by version, written so that two moments can be compared. Empty when nobody moved anything, which is nearly always. */
export type Signs = ReadonlyMap<string, string> & { /** How each one sits today: somebody may have said, after the search, that it is in its place. Only when all of them could be looked at. */ seats?: ReadonlyMap<string, SeatIn> }
export const NO_SIGNS: Signs = new Map()
export async function signsNow(project: Project, versions?: readonly Delivery[]): Promise<Signs> {
  const { rows } = await placesOf(project.id)
  if (!rows.some((r) => r.kind === 'position')) return NO_SIGNS
  // Each version is looked at with the others of today, as whoever crosses them does.
  const all = versions ?? officialStreams(project).flatMap((s) => latestIn(project, s) ?? []), { seats, moves } = await seatsNow(project, all), signs: Signs = signsIn(all, moves)
  return seats.every((s) => s.fit) ? Object.assign(signs, { seats: new Map(seats.map((s) => [s.d.id, seatIn(s, moves.get(streamOf(s.d)))])) }) : signs
}
export const signsIn = (versions: readonly Delivery[], moves: ReadonlyMap<string, Placing>): Signs => new Map(versions.flatMap((d) => { const p = moves.get(streamOf(d)), s = p && signOf(p); return s ? [[d.id, s] as const] : [] }))
