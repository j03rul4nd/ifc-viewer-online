// ─── facade typologies ────────────────────────────────────────────────────────
// THE PROCEDURAL FACADE FOR EVERY CITY, NOT ONLY BARCELONA.
//
// The facade shader draws a building's openings per pixel: a ground floor of
// its own height, storeys fitted to the building, windows in bays, frames,
// shutters, balconies with railings, and blank party walls where two buildings
// touch. Until now only Barcelona's barri typologies could switch it on, so
// every other city fell back to banded glazing strips that read the same on a
// cottage and on a tower block.
//
// This hands that shader a typology for any building it suits, decided from
// what the building IS (its use and its height) and WHERE it is (the region):
//
//   - a house:        low storeys, wide bays, no balconies;
//   - an apartment block, or an unnamed mid-rise: the street building of the
//                     region — tall storeys and shutters in the Mediterranean,
//                     brick and wide sashes in the north, tight bays in East
//                     Asia;
//   - civic / retail low-rise: tall ground floor, generous storeys.
//
// And it says "not this one" (null) for what the shader is the wrong tool for:
// glass towers, industrial sheds, temples, and anything taller than a street
// building, which keep their own facades. A wrong typology confidently drawn
// is worse than the plain one.
//
// PURE: a use, a height and a region in; a typology or null out.

import type { FacadeTypology } from './building-mesh'
import type { BuildingRegion } from './feature-variation'
import type { BuildingUse } from './osm-features'

type RGB = readonly [number, number, number]

/** Above this, a building is a tower or a slab, not a street building. */
export const STREET_BUILDING_MAX_M = 36
/** A residential slab keeps its windows and balconies all the way up. */
export const RESIDENTIAL_MAX_M = 90

interface RegionStyle {
  /** Render plaster / brick tones of the street buildings, light to dark. */
  palette: RGB[]
  roofTones: RGB[]
  shutter: RGB
  storeyM: number
  groundFloorM: number
  bayM: number
  windowWidthM: number
  balcony: number
  /** Window patterns of its street buildings (building-mesh, `rhythms`). */
  rhythms: readonly number[]
}

const REGION_STYLE: Record<BuildingRegion, RegionStyle> = {
  // Plaster in ochres and creams, green and brown shutters, tall storeys and
  // balconies on half the fronts.
  mediterranean: {
    palette: [[0.86, 0.80, 0.68], [0.82, 0.72, 0.58], [0.88, 0.84, 0.76], [0.78, 0.66, 0.52], [0.84, 0.76, 0.66]],
    roofTones: [[0.62, 0.38, 0.28], [0.56, 0.52, 0.48], [0.66, 0.44, 0.32]],
    shutter: [0.27, 0.38, 0.30], storeyM: 3.1, groundFloorM: 4.2, bayM: 3.4, windowWidthM: 1.25, balcony: 0.5, rhythms: [0, 0, 0, 1, 3],
  },
  // Limestone and pale render, tall windows with shutters or iron rails, slate and zinc.
  'western-europe': {
    palette: [[0.86, 0.81, 0.71], [0.82, 0.76, 0.66], [0.88, 0.85, 0.78], [0.78, 0.71, 0.61], [0.84, 0.79, 0.72], [0.70, 0.50, 0.40]],
    roofTones: [[0.44, 0.47, 0.51], [0.38, 0.40, 0.44], [0.50, 0.51, 0.53], [0.47, 0.49, 0.52], [0.54, 0.54, 0.53], [0.47, 0.38, 0.33]],
    shutter: [0.46, 0.49, 0.50], storeyM: 3.1, groundFloorM: 4.2, bayM: 2.9, windowWidthM: 1.25, balcony: 0.35, rhythms: [0, 3, 3, 1],
  },
  // Brick and render, sash windows, no shutters to speak of (the tone is the
  // frame), balconies rare.
  'northern-europe': {
    palette: [[0.60, 0.38, 0.30], [0.70, 0.55, 0.45], [0.82, 0.78, 0.72], [0.54, 0.34, 0.27], [0.76, 0.70, 0.62]],
    roofTones: [[0.32, 0.32, 0.35], [0.45, 0.30, 0.25], [0.38, 0.36, 0.36]],
    shutter: [0.30, 0.33, 0.31], storeyM: 3.0, groundFloorM: 3.8, bayM: 3.0, windowWidthM: 1.3, balcony: 0.15, rhythms: [1, 1, 1, 3],
  },
  // Clapboard and brick, wide double-hung windows.
  'north-america': {
    palette: [[0.78, 0.74, 0.68], [0.62, 0.42, 0.34], [0.86, 0.84, 0.80], [0.70, 0.66, 0.60]],
    roofTones: [[0.30, 0.30, 0.32], [0.40, 0.38, 0.36]],
    shutter: [0.22, 0.24, 0.26], storeyM: 3.1, groundFloorM: 4.0, bayM: 3.6, windowWidthM: 1.4, balcony: 0.1, rhythms: [1, 1, 2],
  },
  // Tile-clad and render in pale greys, tight bays, balconies on most slabs.
  'east-asia': {
    palette: [[0.84, 0.84, 0.82], [0.76, 0.76, 0.74], [0.88, 0.86, 0.80], [0.70, 0.72, 0.72]],
    roofTones: [[0.36, 0.38, 0.40], [0.50, 0.50, 0.50]],
    shutter: [0.55, 0.58, 0.60], storeyM: 2.9, groundFloorM: 3.6, bayM: 2.8, windowWidthM: 1.5, balcony: 0.55, rhythms: [3, 2, 1, 3, 2],
  },
  generic: {
    palette: [[0.80, 0.77, 0.72], [0.72, 0.68, 0.62], [0.86, 0.84, 0.80], [0.66, 0.60, 0.54]],
    roofTones: [[0.40, 0.40, 0.42], [0.55, 0.42, 0.34]],
    shutter: [0.35, 0.36, 0.38], storeyM: 3.0, groundFloorM: 4.0, bayM: 3.2, windowWidthM: 1.3, balcony: 0.25, rhythms: [1, 1, 2, 3],
  },
}

/** Above this nothing reads as punched windows; ribbons of glass do. */
export const TOWER_MIN_M = 48

const TOWER: FacadeTypology = {
  // Pale concrete, stone and coated metal. Never the dark-and-white stripes the
  // banded wall drew: the glass takes the sky, the spandrels stay quiet.
  palette: [[0.72, 0.72, 0.70], [0.56, 0.60, 0.64], [0.80, 0.77, 0.71], [0.46, 0.49, 0.53], [0.68, 0.60, 0.51], [0.84, 0.84, 0.82]],
  roofTones: [[0.50, 0.50, 0.50], [0.42, 0.43, 0.45]],
  shutterTone: [0.5, 0.52, 0.54],
  groundFloorM: 5, storeyM: 3.7, bayM: 3, windowWidthM: 2.6, balconyProbability: 0, curtain: true, rhythms: [0, 1, 1, 2, 3],
}

/**
 * The facade of a tower: an office of any height worth the name, or anything
 * taller than a street ever is. Null for the rest. Asked before the local
 * fabric, because a 30-storey tower in an old quarter is still a tower.
 */
export function towerFacadeTypology(use: BuildingUse | undefined, heightM: number): FacadeTypology | null {
  if (use === 'industrial' || use === 'shed' || use === 'temple' || use === 'shrine' || use === 'apartments') return null
  if (heightM >= TOWER_MIN_M || (use === 'tower' && heightM > 18)) return TOWER
  // A shop or a public building over the height of a street is one too: neither had an
  // answer there, and forty metres of banded wall is a stack of planks.
  if (use !== undefined && use !== 'generic' && heightM > STREET_BUILDING_MAX_M) return TOWER
  return null
}

/** Higher than this a shopping centre is the podium of something else. */
export const MALL_MAX_M = 32

/**
 * A shopping centre: panels, few and wide openings, floors as tall as a hall.
 * What it lacks is windows, so nothing of the local fabric applies to it.
 */
export const MALL_TYPOLOGY: FacadeTypology = {
  palette: [[0.74, 0.72, 0.68], [0.66, 0.66, 0.64], [0.70, 0.64, 0.56], [0.60, 0.61, 0.62], [0.78, 0.76, 0.72]],
  roofTones: [[0.60, 0.60, 0.58], [0.52, 0.52, 0.51]],
  shutterTone: [0.45, 0.46, 0.47],
  groundFloorM: 5.6, storeyM: 5.2, bayM: 8.4, windowWidthM: 3.2, balconyProbability: 0, rhythms: [3],
}

/** A station taller than this is an office block with a station in its foot. */
export const STATION_MAX_M = 40

/** A station hall: the region's walls, with bays of glass as high as a concourse and no balconies. */
export function stationTypology(region: BuildingRegion): FacadeTypology {
  const key = `${region}|station`, hit = cache.get(key), r = REGION_STYLE[region]
  if (hit) return hit
  const t: FacadeTypology = { palette: r.palette, roofTones: r.roofTones, shutterTone: r.shutter, groundFloorM: 6.4, storeyM: 5.8, bayM: 5.4, windowWidthM: 3.7, balconyProbability: 0, rhythms: [3] }
  cache.set(key, t)
  return t
}

const cache = new Map<string, FacadeTypology>()

/**
 * The typology for one building, or null when the procedural facade is the
 * wrong tool for it (see the file note).
 */
export function genericFacadeTypology(
  use: BuildingUse | undefined, heightM: number, region: BuildingRegion,
): FacadeTypology | null {
  const u = use ?? 'generic'
  if (u === 'tower' || u === 'industrial' || u === 'shed' || u === 'temple' || u === 'shrine') return null
  if (!(heightM > 0) || heightM > (u === 'apartments' || u === 'generic' ? RESIDENTIAL_MAX_M : STREET_BUILDING_MAX_M)) return null
  const kind = u === 'house' ? 'house' : u === 'civic' || u === 'retail' ? 'civic' : 'street'
  const key = `${region}|${kind}`
  const hit = cache.get(key)
  if (hit) return hit
  const r = REGION_STYLE[region]
  const t: FacadeTypology = kind === 'house'
    ? {
        palette: r.palette, roofTones: r.roofTones, shutterTone: r.shutter,
        groundFloorM: 3.0, storeyM: 2.8, bayM: r.bayM + 0.8, windowWidthM: r.windowWidthM * 0.95,
        balconyProbability: 0, rhythms: r.rhythms.filter((k) => k < 2),
      }
    : kind === 'civic'
      ? {
          palette: r.palette, roofTones: r.roofTones, shutterTone: r.shutter,
          groundFloorM: r.groundFloorM + 1.2, storeyM: r.storeyM + 0.8, bayM: r.bayM + 0.6,
          windowWidthM: r.windowWidthM * 1.25, balconyProbability: 0, rhythms: [1, 3, 2],
        }
      : {
          palette: r.palette, roofTones: r.roofTones, shutterTone: r.shutter,
          groundFloorM: r.groundFloorM, storeyM: r.storeyM, bayM: r.bayM,
          windowWidthM: r.windowWidthM, balconyProbability: r.balcony, rhythms: r.rhythms,
        }
  cache.set(key, t)
  return t
}
