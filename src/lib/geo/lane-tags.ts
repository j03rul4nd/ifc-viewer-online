// ─── lane-tags ────────────────────────────────────────────────────────────────
// Lanes that belong to somebody: buses and bicycles.
//
// OSM says it four ways (`busway=lane`, `busway:right=lane`, `lanes:bus=1`,
// `bus:lanes=yes|designated`). They are read into one answer: which lanes,
// counted from the left in the direction of the way. Nothing is inferred: a road
// without one of these tags has none.
//
// PURE.

type Tags = Record<string, string> | undefined

/** The tags `reservedLanes` reads, so a feature can carry them and no more. */
const KEYS = [
  'busway', 'busway:left', 'busway:right', 'busway:both', 'lanes:bus', 'lanes:psv',
  'lanes:bus:forward', 'lanes:psv:forward', 'bus:lanes', 'psv:lanes',
  'cycleway', 'cycleway:left', 'cycleway:right', 'cycleway:both',
  'cycleway:left:width', 'cycleway:right:width', 'cycleway:both:width', 'cycleway:width',
] as const

export function pickLaneTags(tags: Tags): Record<string, string> | undefined {
  let out: Record<string, string> | undefined
  for (const k of KEYS) if (tags?.[k]) (out ??= {})[k] = tags[k]
  return out
}

export interface ReservedLanes {
  /** Bus lanes, from the left in the direction of the way. */
  bus: number[]
  /** Width of the cycle lane at the left and right kerb of the way, metres; 0 is none. */
  cycle: [number, number]
}

/** A cycle lane's width where nobody measured it. */
const CYCLE_LANE_M = 1.5
const LANE = new Set(['lane', 'track', 'opposite_lane', 'opposite_track'])

export function reservedLanes(
  tags: Tags, road: { lanes?: number; oneway: boolean; reverse: boolean; drivesLeft: boolean },
): ReservedLanes {
  const t = tags ?? {}
  const n = road.lanes ?? 0
  /** Is the kerb side of traffic going the way's direction its left one? */
  const kerbLeft = road.drivesLeft !== road.reverse
  const bus = new Set<number>()

  const perLane = (t['bus:lanes'] ?? t['psv:lanes'])?.split('|')
  if (perLane) {
    // Against the lane count it is not this road's survey: leave it.
    // `yes` only says buses may use the lane; it reserves one where the others are `no`.
    const mark = perLane.includes('designated') ? 'designated' : perLane.includes('no') ? 'yes' : ''
    if (perLane.length === n) perLane.forEach((v, i) => { if (v === mark) bus.add(i) })
  } else if (n >= 2) {
    const side = (k: string): string | undefined => t[`busway:${k}`] ?? t['busway:both']
    if (side('left') === 'lane') bus.add(0)
    if (side('right') === 'lane') bus.add(n - 1)
    if (t['busway'] === 'lane') {
      if (road.oneway) bus.add(kerbLeft ? 0 : n - 1)
      else { bus.add(0); bus.add(n - 1) }
    }
    if (bus.size === 0 && road.oneway) {
      const k = parseInt(t['lanes:bus'] ?? t['lanes:psv'] ?? t['lanes:bus:forward'] ?? t['lanes:psv:forward'] ?? '', 10)
      for (let i = 0; i < Math.min(Number.isFinite(k) ? k : 0, n - 1); i++) bus.add(kerbLeft ? i : n - 1 - i)
    }
  }

  const width = (k: string): number => {
    const w = parseFloat(t[`cycleway:${k}:width`] ?? t['cycleway:both:width'] ?? t['cycleway:width'] ?? '')
    return Number.isFinite(w) && w >= 0.8 && w <= 4 ? w : CYCLE_LANE_M
  }
  const has = (k: string): boolean => LANE.has(t[`cycleway:${k}`] ?? t['cycleway:both'] ?? '')
  const cycle: [number, number] = [has('left') ? width('left') : 0, has('right') ? width('right') : 0]
  if (LANE.has(t['cycleway'] ?? '')) {
    const against = t['cycleway'].startsWith('opposite')
    if (!road.oneway) { cycle[0] ||= width('left'); cycle[1] ||= width('right') }
    else if (kerbLeft !== against) cycle[0] ||= width('left')
    else cycle[1] ||= width('right')
  }
  return { bus: [...bus].sort((a, b) => a - b), cycle }
}
