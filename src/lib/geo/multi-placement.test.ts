// ─── multi-placement tests ────────────────────────────────────────────────────
// THE RULE THIS FILE EXISTS FOR:
//
//   the anchor must land exactly where it already is, and everything else must
//   land at its true distance and bearing from it.
//
// Both halves matter. Get the first wrong and the map slides off the building
// it was fitted to; get the second wrong and two towers three kilometres apart
// end up stacked, which is the bug this module was written for.

import { describe, it, expect } from 'vitest'
import { heldFloors, pickAnchorModel, sceneOfLatLon, satelliteOffset, shouldPlaceSatellite, sameOriginOffset, type SeatedModel } from './multi-placement'
import { distanceM } from './model-sites'
import { composeGeoRootTransform } from './geo-math'
import type { GeoPlacement } from './geo-types'

/** Oriental Pearl Tower. */
const PEARL = { lat: 31.2397, lon: 121.4998 }
/** Shanghai World Financial Center — about 1.4 km away, across Lujiazui. */
const SWFC = { lat: 31.2352, lon: 121.5057 }

function placement(lat: number, lon: number, rotationDeg = 0, heightOffsetM = 0): GeoPlacement {
  return { lat, lon, rotationDeg, heightOffsetM, source: 'ifc', confidence: 'high' }
}

function frame(rotationDeg = 0, anchorScene = { x: 0, z: 0 }, groundY = 0) {
  return { placement: placement(PEARL.lat, PEARL.lon, rotationDeg), anchorScene, groundY }
}

function bounds(cx: number, cy: number, cz: number, height = 100) {
  return { center: { x: cx, y: cy, z: cz }, size: { x: 40, y: height, z: 40 } }
}

describe('sceneOfLatLon', () => {
  it('lands the anchor exactly on its own scene point', () => {
    // The map was fitted to this. Moving it by even a metre slides the basemap
    // off the building it was aligned to.
    const f = frame(0, { x: 12, z: -34 }, 5)
    const p = sceneOfLatLon(f, PEARL.lat, PEARL.lon)
    expect(p.x).toBeCloseTo(12, 6)
    expect(p.z).toBeCloseTo(-34, 6)
    expect(p.y).toBeCloseTo(5, 6)
  })

  it('places a second site at its true ground distance from the anchor', () => {
    // THE BUG. Both towers used to land on the scene origin, stacked inside
    // each other. The scene is metric at the anchor latitude, so the scene
    // distance must match the great-circle distance.
    const f = frame()
    const p = sceneOfLatLon(f, SWFC.lat, SWFC.lon)
    const sceneD = Math.hypot(p.x - 0, p.z - 0)
    const realD = distanceM(PEARL.lat, PEARL.lon, SWFC.lat, SWFC.lon)
    expect(sceneD).toBeGreaterThan(100)
    expect(sceneD / realD).toBeCloseTo(1, 2)
  })

  it('puts north where the unrotated map puts north', () => {
    // Scene +Z is south on an unrotated map, so a point north of the anchor
    // must come out with negative z.
    const f = frame()
    const north = sceneOfLatLon(f, PEARL.lat + 0.01, PEARL.lon)
    expect(north.z).toBeLessThan(0)
    expect(Math.abs(north.x)).toBeLessThan(1)

    const east = sceneOfLatLon(f, PEARL.lat, PEARL.lon + 0.01)
    expect(east.x).toBeGreaterThan(0)
    expect(Math.abs(east.z)).toBeLessThan(1)
  })

  it('turns with the map, keeping the distance', () => {
    // A rotated map moves the satellite around the anchor; it must not move it
    // closer to or further from it.
    const straight = sceneOfLatLon(frame(0), SWFC.lat, SWFC.lon)
    const turned = sceneOfLatLon(frame(90), SWFC.lat, SWFC.lon)
    const d = (p: { x: number; z: number }) => Math.hypot(p.x, p.z)
    expect(d(turned)).toBeCloseTo(d(straight), 3)
    expect(turned.x).not.toBeCloseTo(straight.x, 1)
  })

  it('agrees with composeGeoRootTransform, which it is the inverse of', () => {
    // Guards against the two drifting apart: if the map transform ever changes
    // convention, this catches it rather than a user noticing a model offset by
    // a city block.
    const p = placement(PEARL.lat, PEARL.lon, 33)
    const anchorScene = { x: 7, z: 11 }
    const t = composeGeoRootTransform({
      placement: p, anchorScene, modelMinY: 0, modelOriginY: null,
    })
    const f = { placement: p, anchorScene, groundY: t.position.y }
    // Re-deriving the anchor through this module must reproduce anchorScene.
    const back = sceneOfLatLon(f, p.lat, p.lon)
    expect(back.x).toBeCloseTo(anchorScene.x, 6)
    expect(back.z).toBeCloseTo(anchorScene.z, 6)
  })

  it('raises a model by its own stated height above the map plane', () => {
    const f = frame(0, { x: 0, z: 0 }, 20)
    expect(sceneOfLatLon(f, PEARL.lat, PEARL.lon, 2.5).y).toBeCloseTo(22.5, 6)
  })
})

describe('satelliteOffset', () => {
  it('moves a model from the scene origin to its own coordinates', () => {
    const f = frame()
    const off = satelliteOffset(f, placement(SWFC.lat, SWFC.lon), bounds(0, 50, 0))
    expect(Math.hypot(off.x, off.z)).toBeGreaterThan(100)
  })

  it('places a building by its GROUND, not by its centre', () => {
    // Two towers of different heights sharing a centre elevation would leave one
    // floating and bury the other.
    const f = frame(0, { x: 0, z: 0 }, 0)
    const short = satelliteOffset(f, placement(SWFC.lat, SWFC.lon), bounds(0, 25, 0, 50))
    const tall = satelliteOffset(f, placement(SWFC.lat, SWFC.lon), bounds(0, 250, 0, 500))
    // Both grounds end at the map plane, so both offsets put minY at 0.
    expect(short.y).toBeCloseTo(0 - (25 - 25), 6)
    expect(tall.y).toBeCloseTo(0 - (250 - 250), 6)
  })

  it('accounts for where the scene already put the model', () => {
    // The offset is a DELTA. A model the scene dropped 500 m east needs 500 m
    // less easting than one at the origin.
    const f = frame()
    const atOrigin = satelliteOffset(f, placement(SWFC.lat, SWFC.lon), bounds(0, 50, 0))
    const shifted = satelliteOffset(f, placement(SWFC.lat, SWFC.lon), bounds(500, 50, 0))
    expect(atOrigin.x - shifted.x).toBeCloseTo(500, 6)
  })

  it('preserves the separation of a federated set', () => {
    // THE CASE THIS MUST NOT BREAK. Two files of one building share an origin,
    // so their centroids resolve to two lat/lons offset by the same distance.
    // Sending each to its own coordinates must reproduce that offset, not
    // collapse them.
    const f = frame()
    const dLon = 0.0005 // ~48 m east at this latitude
    const a = satelliteOffset(f, placement(SWFC.lat, SWFC.lon), bounds(0, 50, 0))
    const b = satelliteOffset(f, placement(SWFC.lat, SWFC.lon + dLon), bounds(0, 50, 0))
    const separation = Math.hypot(b.x - a.x, b.z - a.z)
    const realSeparation = distanceM(SWFC.lat, SWFC.lon, SWFC.lat, SWFC.lon + dLon)
    expect(separation / realSeparation).toBeCloseTo(1, 2)
  })
})

describe('shouldPlaceSatellite', () => {
  it('never moves the anchor', () => {
    // The map was fitted to it; translating it would drag the building off its
    // own basemap.
    expect(shouldPlaceSatellite('a', 'a', placement(PEARL.lat, PEARL.lon))).toBe(false)
  })

  it('moves a georeferenced model that is not the anchor', () => {
    expect(shouldPlaceSatellite('b', 'a', placement(SWFC.lat, SWFC.lon))).toBe(true)
  })

  it('leaves an ungeoreferenced model where the scene put it', () => {
    // Inventing a location for it is exactly the fabrication this pipeline
    // refuses everywhere else.
    expect(shouldPlaceSatellite('b', 'a', null)).toBe(false)
  })

  it('rejects a placement carrying non-finite coordinates', () => {
    expect(shouldPlaceSatellite('b', 'a', placement(NaN, 121.5))).toBe(false)
    expect(shouldPlaceSatellite('b', 'a', placement(31.2, Infinity))).toBe(false)
  })
})

describe('satellites stand on their own floor, and one project moves as one', () => {
  it('lands a satellite by its ORIGIN, not the underside of its foundations', () => {
    // Hotel Vela STR: geometry from -9.8 to 98.8 m, origin (ground floor) at 0.
    const f = frame(0, { x: 0, z: 0 }, 0)
    const str = { center: { x: 0, y: 44.5, z: 0 }, size: { x: 30, y: 108.6, z: 30 } }
    const byBottom = satelliteOffset(f, placement(SWFC.lat, SWFC.lon), str)
    const byOrigin = satelliteOffset(f, placement(SWFC.lat, SWFC.lon), str, { originY: 0 })
    expect(byBottom.y).toBeCloseTo(9.8, 6)   // the measured fault: raised by its basement depth
    expect(byOrigin.y).toBeCloseTo(0, 6)     // its ground floor on the plane
  })

  it('takes the floor height from the ground where it lands, when given one', () => {
    const f = frame(0, { x: 0, z: 0 }, 0)
    const off = satelliteOffset(f, placement(SWFC.lat, SWFC.lon), bounds(0, 10, 0, 20), {
      originY: 0, floorAt: () => 3.2,
    })
    expect(off.y).toBeCloseTo(3.2, 6)
  })

  it('moves files sharing an origin by exactly the anchor’s transform', () => {
    expect(sameOriginOffset({ x: 0, y: 0, z: 0 }, { x: -0.46, y: 8.4, z: -0.24 })).toEqual({ x: 0.46, y: -8.4, z: 0.24 })
    expect(sameOriginOffset({ x: 5, y: 1, z: 2 }, { x: 5, y: 1, z: 2 })).toEqual({ x: 0, y: 0, z: 0 })
  })
})

describe('pickAnchorModel', () => {
  const at = (lat: number, lon: number): GeoPlacement => ({
    lat, lon, rotationDeg: 0, heightOffsetM: 0, source: 'ifc', confidence: 'high',
  })
  /** Endolla, Passeig de Gràcia, where its file puts it. */
  const gracia = { modelId: 'endolla', placement: at(41.3884, 2.1695) }
  const other = { modelId: 'pelai', placement: at(41.3853, 2.1683) }
  /** Barceloneta, typed by hand: ~2.2 km from the file's own coordinates. */
  const manual = { lat: 41.3788, lon: 2.1928 }

  it('anchors a manual placement far from every file on the ACTIVE model, so it is never moved as a satellite', () => {
    const r = pickAnchorModel(manual, [gracia, other], 'endolla', distanceM, 250)
    expect(r.modelId).toBe('endolla')
    expect(r.model).toBe(gracia)
    // The regression: with no anchor id the active model was a satellite and
    // was sent back to Gràcia, away from the map and its OSM features.
    expect(shouldPlaceSatellite('endolla', r.modelId, gracia.placement)).toBe(false)
    expect(shouldPlaceSatellite('pelai', r.modelId, other.placement)).toBe(true)
  })

  it('anchors on the model whose own coordinates match the placement', () => {
    const r = pickAnchorModel({ lat: 41.38531, lon: 2.16831 }, [gracia, other], 'endolla', distanceM, 250)
    expect(r.modelId).toBe('pelai')
  })

  it('keeps the active id when that model is not in the list (placed by hand, no georeference)', () => {
    expect(pickAnchorModel(manual, [other], 'endolla', distanceM, 250)).toEqual({ model: null, modelId: 'endolla' })
    expect(pickAnchorModel(manual, [other], null, distanceM, 250)).toEqual({ model: null, modelId: null })
  })
})

describe('files that are parts of one work', () => {
  const box = (modelId: string, x: number, statedM: number | null, floorY: number, w = 20): SeatedModel => ({ modelId, minX: x, maxX: x + w, minZ: 0, maxZ: 20, statedM, floorY })

  it('keep the heights their files give each other, whatever the ground does between them', () => {
    const held = heldFloors([box('entrance', 0, 34.58, 0), box('station', 15, 34.58, -0.57, 200), box('shaft', 215, 32.58, -1.4)], 5)
    expect(held.get('station')).toBe(0)
    expect(held.get('shaft')).toBeCloseTo(-2, 9) // it touches the station, not the entrance
    expect(held.has('entrance')).toBe(false)
  })

  it('stand each on its own ground when they are apart, say nothing or speak of another datum', () => {
    expect(heldFloors([box('a', 0, 20, 0), box('b', 40, 20, 1)], 5).size).toBe(0)
    expect(heldFloors([box('a', 0, null, 0), box('b', 10, 20, 1)], 5).size).toBe(0)
    expect(heldFloors([box('a', 0, 20, 0), box('b', 10, 80, 1)], 5).size).toBe(0)
  })

  it('are not sunk by a neighbour that states another height, only by one that states the same', () => {
    expect(heldFloors([box('terminal', 0, 3.3, 0), box('station', 15, 1.54, 0)], 5).size).toBe(0)
    expect(heldFloors([box('gallery', 0, 17, 0), box('shop dug into the slope', 15, 17, 2)], 5).get('shop dug into the slope')).toBe(0)
  })

  it('follow the largest of them where the anchor is not one', () => {
    const held = heldFloors([box('anchor', 500, 10, 3), box('shop', 0, 17, 0.4), box('mall', 5, 17, 0, 90)], 5)
    expect([...held]).toEqual([['shop', 0]])
  })
})
