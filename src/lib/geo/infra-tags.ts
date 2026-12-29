// ─── infra-tags ───────────────────────────────────────────────────────────────
// What the map says about the things a project stands beside and that are neither
// buildings nor street furniture: power lines and their supports, substations, wind
// turbines, solar fields, dams, masts and pipelines.
//
// Most of them carry a voltage or a power and no size at all. The size is then the
// usual one of its class, and `estimated` says which numbers are so: people measure to
// a power line, and a guess must never pass for a survey.
//
// PURE: tags in, a few numbers out. The meshes are in power-*, wind-turbine, solar-field,
// industrial-* and dam-*.

import { parseLengthM } from './buildings'
import { poolTagsOf, type PoolTags } from './pool-plan'
import { rideHeightM, rideTagsOf, type RideTags } from './ride-tags'
import type { TollPlan } from './toll-plaza'

export type InfraKind =
  | 'support' | 'line' | 'portal' | 'substation' | 'transformer' | 'turbine' | 'solar'
  | 'dam' | 'mast' | 'water_tower' | 'chimney' | 'tank' | 'silo' | 'pipeline' | 'bund' | 'pool' | 'ride' | 'toll'

/** How the arms carry the conductors. */
export type TowerDesign = 'barrel' | 'danube' | 'one-level' | 'triangle' | 'delta' | 'h-frame' | 'pole'
export type TowerBody = 'lattice' | 'tube' | 'wood' | 'concrete'

export interface Infra {
  kind: InfraKind
  /** Highest voltage, kV. */
  kv?: number
  /** Conductors as mapped (earth wires apart). */
  cables?: number
  /** Total height, metres, when tagged. */
  heightM?: number
  design?: TowerDesign
  body?: TowerBody
  /** `line_attachment=anchor` and its kin: the wires are held, not hung. */
  strain?: boolean
  /** `power=minor_line`, or a pole. */
  minor?: boolean
  /** A pole with a transformer on it. */
  can?: boolean
  /** Turbines: metres to the hub, rotor diameter, and rated power, MW. */
  hubM?: number
  rotorM?: number
  mw?: number
  /** Pipes, chimneys and drums: diameter, metres. */
  widthM?: number
  /** Dams: `gravity`, `arch`, `embankment`… */
  dam?: 'gravity' | 'arch' | 'embankment' | 'buttress'
  /** Pools and ornamental basins: what their tags say (pool-plan). */
  pool?: PoolTags
  /** Rides of a park: a track, a slide, a wheel (ride-tags). */
  ride?: RideTags
  /** A toll on the road: what stands on it (toll-plaza). */
  toll?: TollPlan
  /** Masts: a guyed lattice, a lattice tower, or a tube. */
  mast?: 'lattice' | 'guyed' | 'tube'
  /** Substations: the map has its own fence or wall on the same line. */
  fenced?: boolean
  /** Red and white bands, when the map says so. */
  banded?: boolean
}

const num = (v: string | undefined): number | undefined => {
  const n = parseLengthM(v)
  return n !== null && n !== undefined && n > 0 ? n : undefined
}

/** `220000;110000` → 220. Nothing when it is not a number. */
export function voltageKV(raw: string | undefined): number | undefined {
  let best = 0
  for (const part of (raw ?? '').split(/[;/,]/)) {
    const v = parseFloat(part.replace(/\s/g, ''))
    if (Number.isFinite(v)) best = Math.max(best, /kv/i.test(part) ? v * 1000 : v)
  }
  return best >= 100 ? best / 1000 : undefined
}

/** `2.3 MW`, `850 kW`, plain watts. */
export function megawatts(raw: string | undefined): number | undefined {
  const m = /([\d.,]+)\s*([kMG]?)W/i.exec(raw ?? '')
  const v = m ? parseFloat(m[1].replace(',', '.')) : NaN
  if (!m || !Number.isFinite(v) || v <= 0) return undefined
  return v * { '': 1e-6, k: 1e-3, m: 1, g: 1e3 }[m[2].toLowerCase()]!
}

const BURIED = /^(underground|underwater|indoor|tunnel)$/

const hidden = (t: Record<string, string>): boolean =>
  BURIED.test(t['location'] ?? '') || (parseFloat(t['layer'] ?? '0') < 0 && t['bridge'] === undefined) || t['tunnel'] !== undefined && t['tunnel'] !== 'no'
  || t['abandoned'] === 'yes' || t['demolished'] === 'yes' || t['disused:power'] !== undefined && !t['power']

function designOf(t: Record<string, string>): TowerDesign | undefined {
  const d = (t['design'] ?? '').toLowerCase()
  if (/barrel|six|three-level|double_three/.test(d)) return 'barrel'
  if (/donau|danube|two-level|bipole/.test(d)) return 'danube'
  if (/one-level|single-level|flat/.test(d)) return 'one-level'
  if (/asymmetric|triangle|triangular|armless|flag/.test(d)) return 'triangle'
  if (/delta|cat|waist|y-frame|x-frame|v-frame/.test(d)) return 'delta'
  if (/h-frame|portal|guyed_h|2-pole/.test(d)) return 'h-frame'
  const s = (t['structure'] ?? '').toLowerCase()
  return /h-frame|portal/.test(s) ? 'h-frame' : undefined
}

function bodyOf(t: Record<string, string>): TowerBody | undefined {
  const s = `${t['structure'] ?? ''} ${t['material'] ?? ''}`.toLowerCase()
  if (/lattice/.test(s)) return 'lattice'
  if (/wood/.test(s)) return 'wood'
  if (/concrete/.test(s)) return 'concrete'
  return /tubular|solid|steel|metal|composite|aluminium/.test(s) && !/lattice/.test(s) ? 'tube' : undefined
}

/** What an element of the map is here, or null when it is nothing of this. `type`: `node`, `way` or `relation`. */
export function infraOf(tags: Record<string, string> | undefined, type: string): Infra | null {
  const t = tags ?? {}
  const node = type === 'node'
  const power = t['power'], made = t['man_made'], heightM = num(t['height'])
  if (power && !hidden(t)) {
    const kv = voltageKV(t['voltage']), cables = parseInt(t['cables'] ?? '', 10)
    if ((power === 'tower' || power === 'pole') && node) return {
      kind: 'support', kv, heightM, design: designOf(t), body: bodyOf(t), minor: power === 'pole' || undefined, can: (t['transformer'] !== undefined && t['transformer'] !== 'no') || undefined,
      strain: /anchor|tension|dead|terminat|split/.test(`${t['line_attachment'] ?? ''} ${t['line_management'] ?? ''}`) || t['tower:type'] === 'anchor' || undefined,
    }
    if ((power === 'line' || power === 'minor_line') && type === 'way') {
      if (/^(busbar|bay)$/.test(t['line'] ?? '')) return null
      return { kind: 'line', kv, cables: Number.isFinite(cables) && cables > 0 ? Math.min(12, cables) : undefined, minor: power === 'minor_line' || undefined }
    }
    if (power === 'portal') return { kind: 'portal', kv, heightM }
    if (power === 'substation' && !node && !t['building'] && t['substation'] !== 'minor_distribution') return { kind: 'substation', kv, fenced: !!t['barrier'] || undefined }
    if (power === 'transformer' && !t['building'] && !/^(distribution|pole)/.test(t['transformer'] ?? '')) return { kind: 'transformer', kv }
    const source = t['generator:source'] ?? t['plant:source'] ?? ''
    if (power === 'generator' && source === 'wind' && node) return {
      kind: 'turbine', heightM, hubM: num(t['height:hub'] ?? t['hub_height']), rotorM: num(t['rotor:diameter']), mw: megawatts(t['generator:output:electricity']),
    }
    if ((power === 'generator' || power === 'plant') && source === 'solar' && !node
      && !t['building'] && !/roof/.test(`${t['location'] ?? ''} ${t['generator:place'] ?? ''}`) && !(parseFloat(t['layer'] ?? '0') > 0) && t['generator:solar:tracker'] !== 'dual') return { kind: 'solar' }
  }
  if (!node) { const pool = poolTagsOf(t); if (pool) return { kind: 'pool', pool } }
  const ride = rideTagsOf(t, type)
  if (ride) return { kind: 'ride', ride, heightM: rideHeightM(t) }
  // A dam mapped as a barrage across a river is a weir with gates: water-crossings has the water of it.
  if (!node && (t['waterway'] === 'dam' || made === 'dam') && !hidden(t)) {
    const d = `${t['dam:type'] ?? ''} ${t['design'] ?? ''} ${t['embankment'] ?? ''} ${t['material'] ?? ''}`.toLowerCase()
    return { kind: 'dam', heightM, dam: /arch/.test(d) ? 'arch' : /buttress/.test(d) ? 'buttress' : /embank|earth|rock|fill|yes/.test(d) ? 'embankment' : /gravity|concrete|masonry/.test(d) ? 'gravity' : undefined }
  }
  if (!made || hidden(t) || t['building'] || t['building:part']) return null
  const banded = /red.*white|white.*red/.test((t['colour'] ?? t['building:colour'] ?? '').toLowerCase()) || undefined
  if (node) {
    const mastish = made === 'mast' || made === 'communications_tower' || made === 'antenna'
      || (made === 'tower' && /communication|radio|lighting|monitoring|radar/.test(t['tower:type'] ?? ''))
    // A lamp post, a flagpole and a camera are `man_made=mast` in some cities: only what is a mast is drawn as one.
    if (mastish) {
      if (made === 'antenna' && heightM === undefined) return null
      if (/lighting|flag/.test(t['tower:type'] ?? '') && (heightM ?? 0) < 15) return null
      const c = `${t['tower:construction'] ?? ''} ${t['construction'] ?? ''}`
      return { kind: 'mast', heightM, banded, mast: /guyed/.test(c) ? 'guyed' : /lattice/.test(c) ? 'lattice' : /freestanding|tube|solid|concrete|dish/.test(c) ? 'tube' : undefined }
    }
    if (made === 'chimney') return { kind: 'chimney', heightM, banded, widthM: num(t['diameter']) }
    if (made === 'water_tower') return { kind: 'water_tower', heightM, widthM: num(t['diameter']) }
    if (made === 'storage_tank') return { kind: 'tank', heightM, widthM: num(t['diameter']) }
    if (made === 'silo') return { kind: 'silo', heightM, widthM: num(t['diameter']) }
    return null
  }
  if (type !== 'way') return null
  // A dyke, or just the side of a slope: bund-mesh takes those round the tanks.
  if (made === 'embankment' || made === 'dyke') return { kind: 'bund' }
  if (made === 'pipeline') return /^(overground|overhead|bridge)$/.test(t['location'] ?? '') ? { kind: 'pipeline', widthM: num(t['diameter']) } : null
  return null
}
