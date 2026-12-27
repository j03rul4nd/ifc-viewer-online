// ─── bridge-form ──────────────────────────────────────────────────────────────
// WHAT KIND OF BRIDGE IT IS, from what the map says about it.
//
// `bridge:structure` and the material settle it where somebody wrote them down.
// Most bridges say neither (one in eighty at a large interchange), and then the
// age decides (a stone arch bridge is old, a girder is not), and after that what
// it carries, how far it reaches between supports and how high it stands. The
// answer says which of the two it was: `estimated` is true for anything the tags
// did not state.
//
// Only the ordinary form of each kind: nothing here is any one named bridge.
//
// PURE.

import type { FunctionalType } from './vertical'

/** What the tags of a bridge, or of the ways on it, say about how it is built. */
export interface BridgeEvidence {
  structure?: string
  material?: string
  /** Listed, or finished before 1900. */
  old?: boolean
  /** `bridge=movable`: a leaf that opens, so a plain steel deck. */
  movable?: boolean
  /** Two decks over each other share a plan: which of them this is about. */
  layer?: number
  /** `bridge:support`: not a bridge but one of its piers, with its real plan. */
  support?: string
  /** Its balustrade is of wood, over many short spans: an old Japanese one (japan-lanes). */
  timber?: true
}

export type BridgeKind =
  /** Stone or concrete arches standing between piers, filled up to the road. */
  | 'arch'
  /** One slender arch under the road, with columns standing on it. */
  | 'deck-arch'
  /** One arch over the road, which hangs from it. */
  | 'bowstring'
  /** A girder deepening over its piers. */
  | 'girder'
  | 'truss' | 'cable-stayed' | 'suspension'

export interface BridgeForm {
  kind: BridgeKind
  stone: boolean
  /** Steel or iron: thin members in a painted grey instead of concrete. */
  metal: boolean
  spans: number
  /** The form is a guess from age and span, not a tag. */
  estimated: boolean
  /** An old truss with no room under it: its sides stand over the road (bridge-spans). */
  through?: boolean
  timber?: boolean
}

const STONE = /stone|brick|masonry|granite|limestone|sandstone/
const METAL = /steel|iron|metal|alumini?um/

/**
 * A pier somebody drew. They often carry `building=yes` as well, and stood in
 * the river as blocks of flats.
 */
export const isBridgeSupport = (t: Record<string, string>): boolean =>
  t['bridge:support'] !== undefined && t['bridge:support'] !== 'no' && t['height'] === undefined && t['building:levels'] === undefined && t['building:part'] === undefined

export function bridgeEvidence(t: Record<string, string> | undefined): BridgeEvidence | undefined {
  if (t && isBridgeSupport(t)) return { support: t['bridge:support'] }
  if (!t || (t['man_made'] !== 'bridge' && (!t['bridge'] || t['bridge'] === 'no'))) return undefined
  const year = Number.parseInt(t['start_date'] ?? '', 10)
  const old = /^(yes|castle|monument|building)$/.test(t['historic'] ?? '') || t['historic'] === 'bridge'
    || t['heritage'] !== undefined || (Number.isFinite(year) && year > 100 && year < 1900)
  const structure = t['bridge:structure'] ?? (t['bridge'] === 'aqueduct' ? 'arch' : undefined)
  // A floor of metal is the deck itself: nobody lays plates on a concrete one.
  const material = t['bridge:material'] ?? t['material'] ?? (/^metal/.test(t['surface'] ?? '') ? 'metal' : undefined)
  const movable = t['bridge'] === 'movable' || t['bridge:movable'] !== undefined
  const layer = /^-?\d+$/.test(t['layer'] ?? '') ? Number(t['layer']) : undefined
  // The layer alone is worth keeping on an outline, which has no other place for it.
  if (!structure && !material && !old && !movable && (t['man_made'] !== 'bridge' || layer === undefined)) return undefined
  return { ...(structure ? { structure } : {}), ...(material ? { material } : {}), ...(old ? { old } : {}), ...(movable ? { movable } : {}), ...(layer !== undefined ? { layer } : {}) }
}

/** All that was said about one bridge, on its outline and on each of its ways. */
export function joinEvidence(said: ReadonlyArray<BridgeEvidence | undefined>): Required<Pick<BridgeEvidence, 'old' | 'movable'>> & { structure?: string; material?: string; stone: boolean; metal: boolean } {
  const structure = said.map((e) => e?.structure).find(Boolean), material = said.map((e) => e?.material).find(Boolean)
  const old = said.some((e) => e?.old)
  const steel = /beam|girder|truss|steel|suspension|cable/.test(structure ?? '')
  return {
    structure, material, old, movable: said.some((e) => e?.movable),
    stone: material ? STONE.test(material) : old && !steel,
    metal: material ? METAL.test(material) : /truss|suspension/.test(structure ?? ''),
  }
}

/** With less than this under the road a truss cannot hang below it, metres. */
export const THROUGH_ROOM_M = 7

/** Usual distance between piers, metres. */
const SPAN_M = { arch: 26, girder: 42 }

/**
 * A bridge that is part of the street. `lengthM` between the banks, `roomM` from
 * what runs below to the road: an arch needs height to be one.
 */
export function bridgeForm(said: ReadonlyArray<BridgeEvidence>, lengthM: number, roomM: number): BridgeForm {
  const { structure, old, stone, metal } = joinEvidence(said)
  const form = (kind: BridgeKind, spans: number): BridgeForm => ({ kind, stone, metal, spans, estimated: !structure })
  if (/cable/.test(structure ?? '') && lengthM > 60) return form('cable-stayed', 1)
  if (/suspension/.test(structure ?? '') && lengthM > 40) return form('suspension', 1)
  if (/truss|cantilever/.test(structure ?? '')) return { ...form('truss', oddSpans(lengthM, 55)), ...(old && roomM < THROUGH_ROOM_M ? { through: true } : {}) }
  if (!/arch|cable|suspension|truss/.test(structure ?? '') && said.some((e) => e.timber)) return { ...form('girder', Math.max(1, Math.round(lengthM / 13.5))), stone: false, timber: true }
  // One arch of iron or steel reaches much further than one of stone.
  if (/arch/.test(structure ?? '') && metal && !stone && lengthM > 36) return form(roomM > lengthM / 9 ? 'deck-arch' : 'bowstring', 1)
  const wants = structure ? /arch|humpback/.test(structure) : stone || old
  const kind = wants && roomM > 2.6 ? 'arch' : 'girder'
  return form(kind, oddSpans(lengthM, SPAN_M[kind]))
}

/** An odd number: no pier in the middle of the river. */
function oddSpans(lengthM: number, each: number): number {
  const spans = Math.max(1, Math.round(lengthM / each))
  if (spans === 1 || spans % 2 === 1) return spans
  return spans + (lengthM / (spans + 1) > each * 0.48 ? 1 : -1)
}

// ── What a viaduct is built of ────────────────────────────────────────────────

/** The beam under a deck that stands on piers. */
export type DeckKind =
  /** One hollow beam with sloping webs: motorways and their ramps. */
  | 'box'
  /** Solid, for the shortest spans. */
  | 'slab'
  /** Precast beams side by side, on a cross-beam at each pier. */
  | 'beams'
  /** Two or more tall steel plates: railways and older city viaducts. */
  | 'plate'
  /** What people walk on. */
  | 'light'
  /** Masonry: a row of arches on wall piers, filled up to the road or the track. */
  | 'arches'

export interface DeckTask {
  functional: FunctionalType
  /** Road class without `_link`. */
  highway?: string
  link?: boolean
  widthM: number
  /** Between the abutments, metres, and the most air there is under it. */
  lengthM: number
  heightM: number
}

export function deckKind(said: ReadonlyArray<BridgeEvidence | undefined>, d: DeckTask): { kind: DeckKind; metal: boolean; estimated: boolean } {
  const { structure, material, metal, movable, stone } = joinEvidence(said)
  const made = (kind: DeckKind): { kind: DeckKind; metal: boolean; estimated: boolean } =>
    ({ kind, metal: metal || kind === 'plate', estimated: !structure })
  const arched = /arch|aqueduct/.test(structure ?? '')
  if (arched && !metal && (d.functional !== 'pedestrian' || (stone && material)) && d.heightM < 40) return made('arches')
  if (d.functional === 'pedestrian') return made('light')
  if (/box/.test(structure ?? '')) return made('box')
  if (/slab/.test(structure ?? '')) return made('slab')
  if (metal || movable) return made('plate')
  if (d.functional === 'railway') return made(d.lengthM < 48 ? 'plate' : 'box')
  if (d.lengthM < 17) return made('slab')
  const fast = d.highway === 'motorway' || d.highway === 'trunk'
  if (fast ? d.lengthM > 70 : d.lengthM > 130 && d.heightM > 7) return made('box')
  return made('beams')
}

/** Between two piers, metres, and how many times its own depth such a beam reaches. */
export const DECK_SPAN: Record<DeckKind, { spanM: number; slender: number; leastM: number; mostM: number }> = {
  box: { spanM: 40, slender: 20, leastM: 1.1, mostM: 4.5 },
  slab: { spanM: 15, slender: 20, leastM: 0.55, mostM: 1 },
  beams: { spanM: 29, slender: 18, leastM: 0.9, mostM: 2.2 },
  plate: { spanM: 28, slender: 16, leastM: 0.9, mostM: 2.4 },
  light: { spanM: 24, slender: 27, leastM: 0.45, mostM: 1.5 },
  arches: { spanM: 13, slender: 15, leastM: 0.9, mostM: 1.6 },
}

/** Higher decks stand further apart; one lane needs less than four. */
export const spanWantedM = (kind: DeckKind, heightM: number, widthM: number): number =>
  DECK_SPAN[kind].spanM * Math.max(0.85, Math.min(1.6, 0.6 + heightM / 18)) * (widthM < 7 ? 0.88 : 1)
