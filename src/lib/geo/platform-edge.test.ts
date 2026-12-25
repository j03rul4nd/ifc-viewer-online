import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { platformEdgeStrips } from './osm-scene'

const area = (q: THREE.Vector2[]): number => Math.abs(THREE.ShapeUtils.area(q))

describe('platformEdgeStrips', () => {
  // A tram platform that ends in a point, either way round.
  const ring = [[0, 0], [60, 0], [60, 4], [20, 4]].map(([x, y]) => new THREE.Vector2(x, y))
  for (const r of [ring, ring.slice().reverse()]) {
    it('stays on the platform and leaves its point without a line', () => {
      const strips = platformEdgeStrips(r, 1)
      expect(strips.length).toBeGreaterThan(2)
      expect(strips.reduce((s, q) => s + area(q), 0)).toBeGreaterThan(35)
      for (const q of strips) for (const p of q) {
        expect(p.x).toBeGreaterThan(4.9)
        expect(p.y).toBeGreaterThan(-1e-6); expect(p.y).toBeLessThan(4 + 1e-6)
        expect(p.y).toBeLessThan(p.x * 0.2 + 1e-6)
      }
    })
  }
})
