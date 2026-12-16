import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
// Wukang Mansion (OSM way 293434151) and the six streets that meet at its tip,
// fetched from Overpass on 2026-12-06 and projected to local metres. Middle
// Huaihai Road is `source=interpolation`, lanes=4, 2.6 m from the façade.
import fx from './__fixtures__/wukang-junction.json'
import { buildRoadNetwork } from './road-network'
import { buildFootprintIndex, clearJunction, clearRibbon, pointInRing } from './road-clearance'

const v = ([x, y]: number[]) => new THREE.Vector2(x, y)
const building = fx.building.map(v)
const ways = fx.roads.map((r) => ({
  id: r.id, points: r.pts.map(v), halfWidth: r.half, tone: [0, 0, 0] as [number, number, number],
}))
const OPTS = { margin: 0.5, minHalf: 1.5, step: 1.5 }

/** Points of a ribbon surface that land inside the footprint, sampled across it. */
function intrusions(left: THREE.Vector2[], right: THREE.Vector2[]): number {
  let n = 0
  for (let i = 0; i < left.length; i++) {
    for (let k = 0; k <= 10; k++) if (pointInRing(left[i].clone().lerp(right[i], k / 10), building)) n++
  }
  return n
}

describe('road clearance at Wukang Mansion', () => {
  const net = buildRoadNetwork(ways)
  const index = buildFootprintIndex([building], 50)

  it('reproduces the defect: raw Middle Huaihai ribbon enters the building', () => {
    const total = net.ribbons.reduce((s, r) => s + intrusions(r.left, r.right), 0)
    expect(total).toBeGreaterThan(0)
  })

  it('keeps every ribbon and the junction out of the footprint', () => {
    for (const r of net.ribbons) {
      const c = clearRibbon(r, index, OPTS)
      expect(intrusions(c.left, c.right), r.id).toBe(0)
      expect(c.left.length).toBe(c.centre.length)
    }
    for (const j of net.junctions) {
      const c = clearJunction(j, index, OPTS.margin)
      for (const p of c.polygon) expect(pointInRing(p, building)).toBe(false)
    }
  })

  it('gives up only the building side: the far kerb of Middle Huaihai stays put', () => {
    const r = net.ribbons.find((x) => x.sourceId === 'w1235082261' && intrusions(x.left, x.right) > 0)!
    const c = clearRibbon(r, index, OPTS)
    expect(c).not.toBe(r)
    // Width lost, but never below the floor on either side.
    expect(Math.min(...c.halfWidths)).toBeGreaterThanOrEqual(OPTS.minHalf)
    expect(Math.max(...c.halfWidths)).toBeLessThanOrEqual(r.halfWidths[0])
    // The street side (away from the façade) keeps its kerb line within 0.6 m.
    const free = intrusions(r.left, r.left) > 0 ? r.right : r.left
    const kerb = free === r.left ? c.left : c.right
    const seg = new THREE.Line3()
    const far = (q: THREE.Vector2) => Math.min(...free.slice(1).map((b, i) => {
      seg.set(new THREE.Vector3(free[i].x, free[i].y, 0), new THREE.Vector3(b.x, b.y, 0))
      return seg.closestPointToPoint(new THREE.Vector3(q.x, q.y, 0), true, new THREE.Vector3()).distanceTo(new THREE.Vector3(q.x, q.y, 0))
    }))
    for (const p of kerb.slice(5, -5)) expect(far(p)).toBeLessThan(0.6)
  })

  it('leaves untouched ribbons as the same object', () => {
    const far = net.ribbons.find((x) => x.sourceId === 'w50410905')!
    expect(clearRibbon(far, index, OPTS)).toBe(far)
  })

  it('does not push a road out of a building it passes through', () => {
    const passage = buildFootprintIndex([[{ x: -5, y: -5 }, { x: 5, y: -5 }, { x: 5, y: 5 }, { x: -5, y: 5 }]], 50)
    const n = buildRoadNetwork([{ id: 'p', points: [v([-20, 0]), v([20, 0])], halfWidth: 3, tone: [0, 0, 0] }])
    const c = clearRibbon(n.ribbons[0], passage, OPTS)
    // Outside the block it is free; inside, the centre is inside, so unchanged.
    for (let i = 0; i < c.centre.length; i++) if (Math.abs(c.centre[i].x) < 4.9) expect(c.halfWidths[i]).toBe(3)
  })
})
