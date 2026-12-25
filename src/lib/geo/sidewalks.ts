// ─── sidewalks ────────────────────────────────────────────────────────────────
// The pavement either side of a carriageway, as a paved floor.
//
// OSM draws a street as one centreline. The road builder gives it its
// carriageway width, and between that ribbon and the façades there was nothing:
// the basemap showing through where Barcelona has its widest pavements. An
// Eixample street is 20 m between façades and about half of it is pavement.
//
// The pavement is emitted as a paved AREA around the centreline, so the scene
// draws it under the carriageway (PAVED_AREA_LIFT_M) and the carriageway lies
// on top of it. Explicit tags are read anywhere; the defaults apply only where
// the city is known to pave its streets (Barcelona), so a country road does not
// grow a kerb.

const DEFAULT_SIDEWALK_M: Record<string, number> = {
  primary: 5, secondary: 5, tertiary: 4, unclassified: 3, residential: 3,
}

function metres(v: string | undefined): number | null {
  const n = v === undefined ? NaN : parseFloat(v)
  return Number.isFinite(n) && n > 0 && n < 30 ? n : null
}

/** The pavement either side, metres, left and right of the way as drawn. */
export interface SidewalkSides {
  left: number
  right: number
  /** True when tags say so. Otherwise it is what such a street has IN A TOWN. */
  stated: boolean
}

/**
 * The pavement beside a street, or null for a class that has none. Tags first,
 * side by side: `no` is none, `separate` means it is mapped as its own way and
 * the class width bridges the gap to it, a width is a width.
 */
export function sidewalkSides(tags: Record<string, string> | undefined): SidewalkSides | null {
  const t = tags ?? {}
  const highway = (t['highway'] ?? '').replace(/_link$/, '')
  if (!(highway in DEFAULT_SIDEWALK_M)) return null
  const def = DEFAULT_SIDEWALK_M[highway]
  const both = t['sidewalk:both'] ?? t['sidewalk']
  const allM = metres(t['sidewalk:both:width']) ?? metres(t['sidewalk:width'])
  let stated = false
  const side = (name: 'left' | 'right'): number => {
    const own = t[`sidewalk:${name}`]
    const m = metres(t[`sidewalk:${name}:width`]) ?? allM
    const says = own ?? (both === 'left' || both === 'right' ? (both === name ? 'yes' : 'no') : both)
    if (says !== undefined || m !== null) stated = true
    if (says === 'no' || says === 'none') return 0
    return m ?? def
  }
  const left = side('left'), right = side('right')
  return { left, right, stated }
}

/** Pavement tone: Barcelona's grey panot, a little lighter than the tarmac. */
export const SIDEWALK_TONE: [number, number, number] = [0.305, 0.294, 0.274]

/** Tarmac, near and far alike: the district and the cells beyond it have to meet unseen. */
export const ASPHALT_TONE: [number, number, number] = [0.092, 0.095, 0.100]
