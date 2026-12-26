// ─── scene-interior ───────────────────────────────────────────────────────────
// The light inside a model under the ground, as a scene keeps it: `view.interior`,
// `?interior=on,1,4200` in a link (on or off, how much, colour in kelvin).
//
// PURE.

export interface InteriorSetting {
  on: boolean
  /** 1 is as worked out; 0.3 to 1.8. */
  level: number
  /** Colour of the lamps, kelvin: 2700 warm, 6500 cool. */
  kelvin: number
}

export const INTERIOR_LEVEL = [0.3, 1.8] as const
export const INTERIOR_KELVIN = [2700, 6500] as const
export const DEFAULT_INTERIOR: InteriorSetting = { on: true, level: 1, kelvin: 4200 }

const within = (v: unknown, [lo, hi]: readonly [number, number], or: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or

/** Anything half right becomes a whole setting; what is no setting at all is null. */
export function cleanInterior(v: unknown): InteriorSetting | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  if (o.on === undefined && o.level === undefined && o.kelvin === undefined) return null
  return { on: o.on !== false, level: within(o.level, INTERIOR_LEVEL, DEFAULT_INTERIOR.level), kelvin: Math.round(within(o.kelvin, INTERIOR_KELVIN, DEFAULT_INTERIOR.kelvin)) }
}

export const interiorToParam = (s: InteriorSetting): string => `${s.on ? 'on' : 'off'},${+s.level.toFixed(2)},${s.kelvin}`

export function parseInterior(v: string | null): InteriorSetting | undefined {
  const [on, level, kelvin] = (v ?? '').split(',').map((x) => x.trim().toLowerCase())
  if (on !== 'on' && on !== 'off') return undefined
  return cleanInterior({ on: on === 'on', level: level ? Number(level) : undefined, kelvin: kelvin ? Number(kelvin) : undefined }) ?? undefined
}

export const sameInterior = (a: InteriorSetting, b: InteriorSetting): boolean => a.on === b.on && a.level === b.level && a.kelvin === b.kelvin
