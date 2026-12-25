// ─── deck-supports ────────────────────────────────────────────────────────────
// WHAT HOLDS AN ELEVATED DECK UP, and how deep the beam is that reaches between.
//
// ── The honesty line ──────────────────────────────────────────────────────────
//
// The survey carries no pier anywhere to speak of: none in 137 layered ways at
// Lujiazui, none at two large interchanges, eight in Rotterdam. So every one
// here is invented. But a deck twelve metres above a street with nothing under
// it is a claim too, and it is the false one. The EXISTENCE of support is implied
// by the deck; its spacing and its form are the ordinary ones for a deck of that
// kind, width and height, and whatever is built of them is marked as estimated.
//
// ── The rule that matters ─────────────────────────────────────────────────────
//
// A pier never stands on a road, a track or a deck below. Where its place is
// taken it moves along; where a street runs under the deck lengthwise it becomes
// a frame astride it; and where there is no room at all there is none, and the
// beam gets deeper instead, which is what is built.
//
// PURE: metres in, metres out. No THREE, no scene.

import { DECK_SPAN, spanWantedM, type DeckKind } from './bridge-form'
import type { RoadClass } from './osm-features'

/** Less air than this between the road and the ground and the deck is solid down to it, metres. */
export const SOLID_BELOW_M = 2.6
/** How far a pier may move from its even place, as a part of the span. */
const MOVE = 0.42
const MOVE_STEP_M = 2
/** Clear road left between what passes below and a beam, metres. */
const HEADROOM_M = 4

export type PierForm =
  /** One shaft under the middle, with a head as wide as the beams need. */
  | 'column'
  /** Two shafts under one deck. */
  | 'twin'
  /** Two shafts either side of what runs below, and a beam over it. */
  | 'frame'
  /** A wall with pointed ends, in water. */
  | 'river'

export interface Support {
  s: number
  form: PierForm
  /** Shafts, metres to the left of the middle of the deck. */
  legs: number[]
  /** Size of each, across the deck and along it, metres. */
  acrossM: number
  alongM: number
}

/** Everything a stretch of deck asks of the world under it, by station. */
export interface DeckSite {
  /** Road over ground, metres. */
  clearM(s: number): number
  /** Road over the highest thing driven under it here, or Infinity. */
  overM(s: number): number
  /** May a shaft of radius `rM` stand `v` metres left of the middle? */
  free(s: number, v: number, rM: number): boolean
  water(s: number): boolean
}

export interface DeckStretch { from: number; to: number; solid: boolean }

/** A deck cut into what stands on the ground and what crosses the air, by its stations. */
export function deckStretches(stations: ReadonlyArray<number>, site: Pick<DeckSite, 'clearM' | 'overM'>): DeckStretch[] {
  const low = (s: number): boolean => site.clearM(s) < SOLID_BELOW_M && !Number.isFinite(site.overM(s))
  const out: DeckStretch[] = []
  for (let i = 1; i < stations.length; i++) {
    const solid = low(stations[i - 1]) && low(stations[i]), last = out[out.length - 1]
    if (last && last.solid === solid) last.to = stations[i]
    else out.push({ from: stations[i - 1], to: stations[i], solid })
  }
  // A few metres of the one in the middle of the other are noise in the ground.
  for (let i = 1; i < out.length - 1;) {
    if (out[i].to - out[i].from > (out[i].solid ? 12 : 5) || out.length < 3) { i++; continue }
    out[i - 1].to = out[i + 1].to
    out.splice(i, 2)
  }
  return out
}

/** The shafts a pier of this deck has, in the order it is worth trying them. */
export function pierForms(kind: DeckKind, halfM: number, heightM: number, spanM: number, water: boolean): Array<Omit<Support, 's'>> {
  const thick = Math.max(0.9, Math.min(3, 0.9 + heightM / 28 + spanM / 90))
  if (kind === 'light') return [{ form: 'column', legs: [0], acrossM: Math.max(0.5, Math.min(1.3, 0.45 + heightM / 24)), alongM: Math.max(0.5, Math.min(1.2, 0.45 + heightM / 26)) }]
  // A wall as wide as the arches that spring from it.
  if (kind === 'arches') return [{ form: water ? 'river' : 'column', legs: [0], acrossM: halfM * 2 - 0.2, alongM: Math.max(1.4, Math.min(3.2, spanM * 0.13)) }]
  if (water) return [{ form: 'river', legs: [0], acrossM: Math.max(2, halfM * 1.3), alongM: thick * 1.15 }]
  const one: Omit<Support, 's'> = { form: 'column', legs: [0], acrossM: Math.max(1.3, Math.min(kind === 'box' ? halfM * 0.62 : 3, 5)), alongM: thick }
  if (halfM < 7.5) return [one, { ...one, acrossM: Math.min(one.acrossM, 1.6) }]
  const v = halfM * (kind === 'box' ? 0.36 : 0.56)
  return [{ form: 'twin', legs: [v, -v], acrossM: thick * 1.15, alongM: thick }, { ...one, acrossM: 2 }]
}

const freeAll = (site: DeckSite, s: number, f: Omit<Support, 's'>): boolean =>
  f.legs.every((v) => {
    const h = Math.max(0, (f.acrossM - f.alongM) / 2), r = Math.min(f.acrossM, f.alongM) / 2, n = Math.ceil(h / 3)
    for (let i = -n; i <= n; i++) if (!site.free(s, v + (n ? (h * i) / n : 0), r)) return false
    return true
  })

/**
 * Piers of one stretch in the air. `held` says whether each end lies on an
 * abutment; one that runs on into another deck has its first pier sooner.
 * `prefer` are stations where the deck alongside has one: they stand in rows.
 */
export function placeSupports(
  site: DeckSite, kind: DeckKind, halfM: number, from: number, to: number,
  held: readonly [boolean, boolean], prefer: ReadonlyArray<number> = [], bare: ReadonlyArray<readonly [number, number]> = [],
): Support[] {
  let high = 0
  for (let s = from; s <= to; s += 5) high = Math.max(high, site.clearM(s))
  const want = spanWantedM(kind, high, halfM * 2), a = held[0] ? from : from - want * 0.6, b = held[1] ? to : to + want * 0.6
  const n = Math.max(1, Math.round((b - a) / want)), each = (b - a) / n, out: Support[] = []
  for (let i = 1; i < n; i++) {
    const even = a + each * i
    const near = prefer.filter((p) => Math.abs(p - even) < each * 0.36).sort((p, q) => Math.abs(p - even) - Math.abs(q - even)).slice(0, 2)
    const tries = [...near]
    for (let d = 0; d <= each * MOVE; d += MOVE_STEP_M) { tries.push(even + d); if (d) tries.push(even - d) }
    const last = out[out.length - 1]?.s ?? (held[0] ? from : -Infinity)
    const ok = (s: number): boolean => s > from + 2 && s < to - 2 && s - last > each * 0.3 && site.clearM(s) > SOLID_BELOW_M * 0.9 && !bare.some(([p, q]) => s > p && s < q)
    let made: Support | null = null
    const tried = tries.filter(ok)
    for (const s of tried) {
      const f = pierForms(kind, halfM, site.clearM(s), each, site.water(s)).find((f) => freeAll(site, s, f))
      if (f) { made = { s, ...f }; break }
    }
    // Nowhere in the middle: astride it, as close in as there is room.
    if (!made && kind !== 'light' && kind !== 'arches') for (const s of tried) {
      const w = Math.max(1.2, Math.min(2, 0.9 + site.clearM(s) / 28)), leg = (k: number): number | null => {
        for (let v = Math.max(1.5, halfM - 1); v <= halfM + 9; v += 0.75) if (site.free(s, v * k, w / 2)) return v * k
        return null
      }
      const l = leg(1), r = leg(-1)
      if (l !== null && r !== null) { made = { s, form: 'frame', legs: [l, r], acrossM: w, alongM: w }; break }
    }
    if (made) out.push(made)
  }
  return out
}

/** How deep the beam of a stretch is: by its longest span, and never into the traffic below. */
export function beamDepthM(site: DeckSite, kind: DeckKind, from: number, to: number, supports: ReadonlyArray<{ s: number }>): number {
  const d = DECK_SPAN[kind], stops = [from, ...supports.map((p) => p.s), to]
  let span = 0, over = Infinity, high = 0
  for (let i = 1; i < stops.length; i++) span = Math.max(span, stops[i] - stops[i - 1])
  for (let s = from; s <= to; s += 3) { over = Math.min(over, site.overM(s)); high = Math.max(high, site.clearM(s)) }
  const room = Math.min(over - HEADROOM_M, Math.max(high * 0.42, d.leastM))
  return Math.max(d.leastM * 0.8, Math.min(d.mostM, Math.max(d.leastM, span / d.slender), room))
}

// ── The far city ──────────────────────────────────────────────────────────────
// Out there a deck is a ribbon and its piers are plain shafts (city-streets-mesh).

/**
 * Target distance between piers, metres, by what the deck carries.
 *
 * Chosen as ordinary spans for the type rather than as record ones: a concrete
 * footbridge sits comfortably here, and a road viaduct's box girder runs
 * further between supports. The point is the RHYTHM being different, which is
 * what tells the two apart from a distance.
 */
export const PIER_SPACING_M: Record<RoadClass, number> = {
  vehicular: 34,
  pedestrian: 24,
  track: 20,
}

/** Shaft width, metres, by what it carries. Square in plan. */
export const PIER_WIDTH_M: Record<RoadClass, number> = {
  vehicular: 1.6,
  pedestrian: 0.75,
  track: 0.6,
}

/**
 * Least clearance a pier is worth drawing under, metres.
 *
 * Below this the deck is on its ramp, or it is a kerb-height platform, and a
 * pier would be a stub poking out of the ground into the underside — visible,
 * wrong, and worse than nothing. It also keeps supports off the ends of a span,
 * where the deck meets its abutment and is carried by the ground anyway.
 */
export const MIN_SUPPORTED_CLEARANCE_M = 3.0

export interface ProfilePoint {
  /** Plan position, in whatever units the caller works in. */
  x: number
  y: number
  /** Distance along the way, metres. */
  stationM: number
  /** Deck elevation, metres. */
  elevationM: number
  /** Ground below, metres. */
  groundM: number
}

export interface Pier {
  x: number
  y: number
  /** Ground elevation at the pier, metres. */
  baseM: number
  /** Deck underside elevation at the pier, metres. */
  topM: number
  /** Shaft width, metres. */
  widthM: number
  /** Distance along the way, metres. */
  stationM: number
}

/**
 * Place piers under a deck.
 *
 * Walks the profile in station order and drops a shaft whenever the running
 * distance since the last one has passed the target spacing AND there is enough
 * air under the deck to justify it. Interpolation between samples is deliberate
 * — a way's own vertices can be 80 m apart, and taking only those would put
 * piers wherever the surveyor happened to click.
 *
 * `deckDepthM` is subtracted so the shaft stops at the SOFFIT rather than
 * running up into the deck it carries.
 */
export function placePiers(
  profile: ReadonlyArray<ProfilePoint>,
  roadClass: RoadClass,
  deckDepthM: number,
): Pier[] {
  if (profile.length < 2) return []
  const spacing = PIER_SPACING_M[roadClass]
  const widthM = PIER_WIDTH_M[roadClass]
  const piers: Pier[] = []

  // Start half a bay in, so a span does not open with a pier jammed against its
  // abutment and does not end with one either.
  let nextAt = profile[0].stationM + spacing / 2

  for (let i = 0; i < profile.length - 1; i++) {
    const a = profile[i]
    const b = profile[i + 1]
    const span = b.stationM - a.stationM
    if (span <= 0) continue

    while (nextAt <= b.stationM) {
      const t = (nextAt - a.stationM) / span
      const elevationM = a.elevationM + (b.elevationM - a.elevationM) * t
      const groundM = a.groundM + (b.groundM - a.groundM) * t
      const clearance = elevationM - deckDepthM - groundM
      if (clearance >= MIN_SUPPORTED_CLEARANCE_M) {
        piers.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          baseM: groundM,
          topM: elevationM - deckDepthM,
          widthM,
          stationM: nextAt,
        })
      }
      nextAt += spacing
    }
  }

  return piers
}
