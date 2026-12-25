// ─── Where every model of a project goes, for whoever asks ───────────────────
// One answer for the plan, the photos, the clashes and the 3D: what somebody
// said of the place of each discipline, looked at again for the version of
// today, and whether the models fit together once they are there.

import { officialStreams } from '../workspace/projects/lines'
import { latestIn, previous, streamOf, type Delivery, type Project } from '../workspace/projects/model'
import { fitAll, fitOf, offFloors, strayOf, type Fit, type FitFile, type FitOne, type Placing } from './fit'
import { placedFacts, placedModel, positionsOf, signOf, standingOf, type Position, type Standing } from './positions'
import { placesOf, type Row } from './rows'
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
  strayed?: { since: Delivery; back: Placing }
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
export const suspects = (project: Project, { seats }: Pick<Seated, 'seats'>): ReadonlyMap<string, Delivery> => new Map([...seats.flatMap((s) => { const b = s.standing === 'ask' && s.position ? project.deliveries.find((d) => d.id === s.position!.from) : undefined; return b ? [[b.id, b] as const] : [] }), ...seats.flatMap((s) => (against(s.fit) && s.fit!.say !== 'units' ? [s.d, ...(s.with ? [s.with] : [])] : [])).flatMap((d) => { const b = previous(project, d.id); return b ? [[d.id, b] as const] : [] })])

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
  const said = (j: number, d: Delivery): boolean => { const q = positions.get(streamOf(versions[j])); return standing[j] === 'used' && !!q?.at && (q.why === 'seen' || q.why === 'by-hand') && Date.parse(q.at) < Date.parse(d.at) }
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
    if (back) { strayed.set(i, { since: since!, back }); told.add(i) }
  }
  if (strayed.size && strayed.size < has.length) { put = put.map((f, i) => (f && strayed.has(i) ? { ...f, strayed: true } : f)); all = look() } else { strayed.clear(); told.clear() }
  // The other one came right: what was accepted to meet the wrong one is what is left over now.
  const spare = new Set(!whole ? [] : has.filter((i) => { const p = positions.get(streamOf(versions[i])), rest = has.filter((j) => j !== i); return standing[i] === 'used' && !!p && !!signOf(p) && !!files[i] && rest.some((j) => fitOf(put[j]!, files[i]!).say === 'fits') && !rest.some((j) => fitOf(put[j]!, put[i]!).say === 'fits') }))
  if (spare.size && spare.size < has.length) { put = put.map((f, i) => (f && spare.has(i) ? { ...f, strayed: true } : f)); all = look() } else spare.clear()
  const seats = versions.map((d, i): Seat => { const k = has.indexOf(i), seen = all && k >= 0 ? all.each[k] : null, back = told.has(i) ? strayed.get(i)!.back : null, fit = seen && back ? { ...seen, say: back.turnDeg ? 'turned' as const : 'moved' as const, move: back, proofs: [], far: undefined, turn: back.turnDeg ? -back.turnDeg : undefined } : seen; return { d, fit, with: fit && fit.with >= 0 ? versions[has[fit.with]] : null, position: positions.get(streamOf(d)) ?? null, standing: standing[i], ...(standing[i] === 'ask' && !fileOf(kept.get(positions.get(streamOf(d))!.from)) ? { blind: true as const } : {}), lost: files[i]?.lost ?? [], ...(strayed.has(i) ? { strayed: strayed.get(i)! } : {}), ...(spare.has(i) ? { spare: true as const } : {}) } })
  return { seats, moves, got }
}

/** What was said by a person that knows the figures, or that looked, is not discussed; what was accepted from a proposal may be told better. */
export const settled = (s: Seat): boolean => s.standing === 'used' && !s.spare && (!s.fit?.move || s.position?.why === 'seen' || s.position?.why === 'by-hand')
/** Only then what is measured between it and the others is worth something. */
export const inPlace = (s: Seat): boolean => settled(s) || s.fit?.say === 'fits'

/** What a search of clashes keeps of it. */
export type SeatIn = ClashSeat & { withId?: string }
export function seatIn(s: Seat, p: Position | undefined): SeatIn {
  const { fit: f } = s, m = f?.move, by = f?.far ?? (m ? Math.hypot(m.dx, m.dy, m.dz) : undefined), floors = offFloors(f)
  return { ok: inPlace(s), ...(s.spare ? { spare: true as const } : {}), say: f?.say ?? 'unknown', ...(p ? { p: { dx: p.dx, dy: p.dy, dz: p.dz, turnDeg: p.turnDeg, pivot: p.pivot } } : {}), ...(f?.likely ? { likely: true } : {}), ...(s.with ? { withId: s.with.id } : {}), ...(f?.turn ? { turn: f.turn } : {}), ...(by ? { by } : {}), ...(f?.say === 'apart' && m ? { step: Math.hypot(m.dx, m.dy, m.dz) } : {}), ...(floors ? { floors } : {}) }
}

/** With `read`, what was never read of a file is read now. Without it, only what is kept here. */
export async function seatsNow(project: Project, versions: readonly Delivery[], read?: (d: Delivery) => Promise<SiteModel | NoModel>): Promise<Seated> {
  const { rows } = await placesOf(project.id), positions = positionsOf(rows as Row[]), raw = new Map<string, SiteModel | NoModel>()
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
