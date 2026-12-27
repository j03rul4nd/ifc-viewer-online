// ─── model-fit ────────────────────────────────────────────────────────────────
// Does the model stand at the height it should, and if not, by how much.
//
// Files get this wrong in a few ways only: the origin is on the lowest slab and
// not on the street, the storeys are written in heights over the sea while the
// map has them over the ground, or nobody said anything. Each leaves a metro
// entrance forty metres up in the air or buried whole. The storey people come in
// by meets the pavement: that is the one thing known about every building, so
// that is what is proposed, with its reason. Never applied by itself: a model
// that states where it is may be right and the ground wrong.
//
// PURE.

import { plain } from './model-kind'
import type { FacilityKind } from './context-suppression'

export interface FitLevel { name: string; y: number }
export type FitWhy =
  /** All of it hangs over the ground. */
  | 'floating'
  /** All of it is under the ground, its way in too. */
  | 'buried'
  /** Its street storey is off the street. */
  | 'storey'
export interface HeightProposal {
  /** Raise the model by this, metres (negative lowers it). */
  deltaM: number
  why: FitWhy
  /** The storey taken for the street's, as the file names it. */
  storey: string | null
  /** The storey says so by its name; otherwise it is the best reading of the heights. */
  named: boolean
  /** The file states where it is: said with the proposal, because it may be right. */
  stated: boolean
}

const LATIN = /(?:^|[^a-z0-9])(?:street|street level|ground|ground floor|ground level|gf|lobby|calle|rasante|planta baja|pb|carrer|baixa|planta baixa|rue|rdc|rez de chaussee|rez de jardin|strasse|strassenniveau|erdgeschoss|eg|strada|piano terra|pt|terra|rua|terreo|res do chao|r c|surface|superficie|cota 0|level 0|nivel 0|nivell 0|niveau 0|livello 0|ebene 0|l0|l00|p0|e0|n0|00|0)(?:[^a-z0-9]|$)/
const OTHER = /地面|首层|首層|一层|一層|1階|地上1|地上一|1f(?![a-z0-9])|ชั้นล่าง|ชั้น 1(?!\d)|ระดับถนน/
const UNDER = /(?:^|[^a-z])(?:basement|underground|sotano|soterrani|subterran|sous sol|untergeschoss|ug|keller|interrato|subsolo|below|foundation|fonaments|cimentacion)/

/** A lobby up in a tower is no way in from the street. */
const ALOFT = /(?:^|[^a-z])(?:sky|upper|transfer|elevated)[^a-z]+lobby|空中大堂|スカイロビー/

/**
 * Storey heights read from what stands on them sit a slab low. All of them by
 * the same: so when one is near the file's zero, that is where it is.
 */
export function onFileZero(levels: ReadonlyArray<FitLevel>, zeroY: number): FitLevel[] {
  const off = levels.reduce((a, l) => (Math.abs(l.y - zeroY) < Math.abs(a) ? l.y - zeroY : a), Infinity)
  return Math.abs(off) <= 0.7 ? levels.map((l) => ({ ...l, y: l.y - off })) : [...levels]
}

/** The storey at street level, by its name first and by its height after. */
export function streetStorey(levels: ReadonlyArray<FitLevel>, zeroY: number): { level: FitLevel; named: boolean } | null {
  const named = levels.filter((l) => { const s = plain(l.name); return !/^[-−]/.test(l.name.trim()) && !UNDER.test(s) && !ALOFT.test(s) && (LATIN.test(s) || OTHER.test(s)) })
  // Two of them (a ground floor and its mezzanine): the one nearest the file's own zero.
  const near = (list: ReadonlyArray<FitLevel>): FitLevel => list.reduce((a, b) => (Math.abs(b.y - zeroY) < Math.abs(a.y - zeroY) ? b : a))
  if (named.length) return { level: near(named), named: true }
  const flat = levels.filter((l) => Math.abs(l.y - zeroY) <= 1.3)
  return flat.length ? { level: near(flat), named: false } : null
}

/** Under this the eye takes it for a step, and moving a model for it is a nuisance. */
export const FIT_WORTH_M = 0.8

export function proposeHeight(o: {
  levels: ReadonlyArray<FitLevel>
  /** World Y of the file's own zero, of the pavement where the model stands. */
  zeroY: number
  pavementY: number
  /** Of the model against the ground under it (model-ground). */
  topM: number
  bottomM: number
  /** It has a stair or a ramp that comes out at the street already. */
  reachesStreet: boolean
  kind: FacilityKind
  stated: boolean
}): HeightProposal | null {
  // A flat stands at its own storey: whoever opened it says which (host-building).
  if (o.kind === 'flat') return null
  // A deck, a cutting or a line is where its drawing says; no storey answers for it.
  if (o.kind === 'bridge' || o.kind === 'road' || o.kind === 'railway' || o.kind === 'tunnel') return null
  const street = streetStorey(onFileZero(o.levels, o.zeroY), o.zeroY)
  const floating = o.bottomM > 1.5, buried = o.topM < -1
  if (street) {
    const deltaM = o.pavementY - street.level.y
    if (Math.abs(deltaM) < FIT_WORTH_M) return null
    // By height alone, and with a stair that meets the street, the stair is the better witness.
    if (!street.named && o.reachesStreet) return null
    return { deltaM, why: floating ? 'floating' : buried ? 'buried' : 'storey', storey: street.level.name, named: street.named, stated: o.stated }
  }
  // No storey to go by. Only the plain cases: a thing in the air comes down on its
  // foot, and a way in that is wholly underground comes up to the street with its top.
  if (floating) return { deltaM: -o.bottomM, why: 'floating', storey: null, named: false, stated: o.stated }
  if (buried && o.kind === 'metro-entrance') return { deltaM: -o.topM, why: 'buried', storey: null, named: false, stated: o.stated }
  return null
}
