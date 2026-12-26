// ─── water-kind ───────────────────────────────────────────────────────────────
// Which water it is: what its tags and its shape say, never its name.
//
// All water had one blue. A moat is still and green, a river carries silt, a reservoir is deep
// and clear between bare banks, a harbour is dark, a sewage basin brown. The tones are shares
// of the water of the map in use (map-water), so each stays that map's water; they are what
// such water usually looks like and say nothing about this one.
//
// PURE.

export type WaterBody =
  | 'sea' | 'river' | 'stream' | 'canal' | 'moat' | 'lake' | 'reservoir' | 'pond' | 'harbour' | 'fountain' | 'wastewater' | 'basin'

/** From the tags; `areaM2` settles a plain `natural=water`. */
export function waterBodyOf(t: Record<string, string>, areaM2?: number | null): WaterBody {
  const w = t['water'] ?? '', way = t['waterway'] ?? ''
  if (t['amenity'] === 'fountain' || w === 'fountain' || w === 'reflecting_pool') return 'fountain'
  if (w === 'sea' || w === 'bay' || t['natural'] === 'bay') return 'sea'
  if (w === 'wastewater' || t['basin'] === 'wastewater' || t['man_made'] === 'wastewater_basin') return 'wastewater'
  if (w === 'moat' || t['historic'] === 'moat') return 'moat'
  if (w === 'harbour' || w === 'dock' || way === 'dock') return 'harbour'
  if (w === 'canal' || w === 'lock' || way === 'canal') return 'canal'
  if (w === 'stream' || w === 'ditch' || /^(stream|ditch|drain)$/.test(way)) return 'stream'
  if (w === 'river' || w === 'rapids' || w === 'oxbow' || way === 'river' || way === 'riverbank') return 'river'
  if (w === 'reservoir' || t['landuse'] === 'reservoir') return 'reservoir'
  if (w === 'basin' || t['landuse'] === 'basin') return 'basin'
  if (w === 'lake' || w === 'lagoon') return 'lake'
  if (w === 'pond' || w === 'fish_pond') return 'pond'
  return areaM2 !== undefined && areaM2 !== null && areaM2 < 8000 ? 'pond' : 'lake'
}

/** A basin that holds water only after a storm, or a flood channel: ground most of the year. */
export function isDryBasin(t: Record<string, string>): boolean {
  return /^(detention|infiltration)$/.test(t['basin'] ?? '') || (t['water'] === 'basin' && t['intermittent'] === 'yes')
}

/** Share of the map's own water, linear red, green and blue. */
export const WATER_TINT: Record<WaterBody, readonly [number, number, number]> = {
  sea: [1, 1, 1], lake: [0.92, 1, 1], reservoir: [0.72, 0.94, 0.92], river: [1.02, 0.98, 0.84], stream: [1.12, 1.04, 0.86],
  canal: [0.92, 0.90, 0.68], moat: [0.86, 0.92, 0.56], pond: [0.86, 0.94, 0.66], harbour: [0.80, 0.88, 0.88],
  fountain: [1.2, 1.15, 1.05], wastewater: [1.9, 1.25, 0.55], basin: [1.05, 1, 0.8],
}

/**
 * How its edge is made, where the kind of water says so: a canal, a moat and a basin are dug
 * and walled; a pond, a lake and a reservoir lie against earth however steep the bank. A river
 * and the sea may be either, and there the height of the bank decides (shoreline).
 */
export const WATER_EDGE: Partial<Record<WaterBody, 'stone' | 'earth'>> = {
  canal: 'stone', moat: 'stone', harbour: 'stone', fountain: 'stone', basin: 'stone', wastewater: 'stone', pond: 'earth', lake: 'earth', reservoir: 'earth', stream: 'earth',
}
