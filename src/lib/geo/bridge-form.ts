// ─── bridge-form ──────────────────────────────────────────────────────────────
// WHAT KIND OF BRIDGE IT IS, from what the map says about it.
//
// `bridge:structure` and the material settle it where somebody wrote them down.
// Most bridges say neither, and then the age decides (a stone arch bridge is
// old, a girder is not) and after that the span. The answer says which of the
// two it was: `estimated` is true for anything the tags did not state.
//
// PURE.

/** What the tags of a bridge, or of the ways on it, say about how it is built. */
export interface BridgeEvidence {
  structure?: string
  material?: string
  /** Listed, or finished before 1900. */
  old?: boolean
}

export interface BridgeForm {
  /** Arches between piers, or a girder deepening over them. */
  kind: 'arch' | 'girder'
  stone: boolean
  spans: number
  /** The form is a guess from age and span, not a tag. */
  estimated: boolean
}

export function bridgeEvidence(t: Record<string, string> | undefined): BridgeEvidence | undefined {
  if (!t || (t['man_made'] !== 'bridge' && (!t['bridge'] || t['bridge'] === 'no'))) return undefined
  const year = Number.parseInt(t['start_date'] ?? '', 10)
  const old = /^(yes|castle|monument|building)$/.test(t['historic'] ?? '') || t['historic'] === 'bridge'
    || t['heritage'] !== undefined || (Number.isFinite(year) && year > 100 && year < 1900)
  const structure = t['bridge:structure'] ?? (t['bridge'] === 'aqueduct' ? 'arch' : undefined)
  const material = t['bridge:material'] ?? t['material']
  if (!structure && !material && !old) return undefined
  return { ...(structure ? { structure } : {}), ...(material ? { material } : {}), ...(old ? { old } : {}) }
}

const STONE = /stone|brick|masonry|granite|limestone|sandstone/

/** Usual distance between piers, metres. */
const SPAN_M = { arch: 26, girder: 42 }

/**
 * `lengthM` between the banks, `roomM` from what runs below to the road: an arch
 * needs height to be one.
 */
export function bridgeForm(said: ReadonlyArray<BridgeEvidence>, lengthM: number, roomM: number): BridgeForm {
  const structure = said.map((e) => e.structure).find(Boolean), material = said.map((e) => e.material).find(Boolean)
  const old = said.some((e) => e.old)
  const stone = material ? STONE.test(material) : old && !/beam|girder|truss|steel/.test(structure ?? '')
  const wants = structure ? /arch/.test(structure) : stone || old
  const kind = wants && roomM > 2.6 ? 'arch' : 'girder'
  let spans = Math.max(1, Math.round(lengthM / SPAN_M[kind]))
  // An odd number: no pier in the middle of the river.
  if (spans > 1 && spans % 2 === 0) spans += lengthM / (spans + 1) > SPAN_M[kind] * 0.48 ? 1 : -1
  return { kind, stone, spans, estimated: !structure }
}
