import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { alignEdges, curve, OFF_M } from './road-alignment'

const v = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x, y)
const turnAt = (p: THREE.Vector2[], i: number): number => {
  const a = p[i].clone().sub(p[i - 1]).normalize(), b = p[i + 1].clone().sub(p[i]).normalize()
  return Math.acos(Math.min(1, a.dot(b)))
}
const arc = (from: number, to: number, r = 200): THREE.Vector2[] =>
  Array.from({ length: Math.round((to - from) / 10) + 1 }, (_, i) => v(r * Math.cos((from + i * 10) * Math.PI / 180), r * Math.sin((from + i * 10) * Math.PI / 180)))

describe('a fast road', () => {
  it('goes through every mapped point, and round a circle on the circle', () => {
    const p = arc(0, 90), c = curve(p, undefined, undefined, 1)
    for (const q of p) expect(Math.min(...c.map((x) => x.distanceTo(q)))).toBeLessThan(1e-9)
    // The chords are 0.76 m inside; the first and the last have one tangent only.
    for (const q of c.filter((x) => x.angle() > 0.2 && x.angle() < 1.37)) expect(Math.abs(q.length() - 200)).toBeLessThan(0.05)
  })

  it('has no kink where the map cuts it in two', () => {
    const whole = arc(0, 80), edges = [{ points: whole.slice(0, 5), from: 0, to: 1 }, { points: whole.slice(4).reverse(), from: 2, to: 1 }]
    alignEdges(edges, () => true, 1)
    const line = [...edges[0].points, ...edges[1].points.slice(0, -1).reverse()]
    for (let i = 5; i < line.length - 5; i++) expect(turnAt(line, i)).toBeLessThan(0.08)
  })

  it('is left along its own line by a slip road', () => {
    const edges = [{ points: [v(-100, 0), v(0, 0)], from: 0, to: 1 }, { points: [v(0, 0), v(100, 0)], from: 1, to: 2 }, { points: [v(0, 0), v(40, 9), v(80, 30)], from: 1, to: 3 }]
    alignEdges(edges, () => true, 1)
    const d = edges[2].points[1]
    expect(Math.atan2(d.y, d.x)).toBeLessThan(0.08)
  })

  it('never goes further from the mapped line than it may, and keeps its corners', () => {
    const p = [v(0, 0), v(150, 0), v(270, 80), v(400, 90)], c = curve(p, undefined, undefined, 1)
    for (const q of c) {
      const d = Math.min(...p.slice(1).map((b, i) => new THREE.Line3(new THREE.Vector3(p[i].x, p[i].y), new THREE.Vector3(b.x, b.y)).closestPointToPoint(new THREE.Vector3(q.x, q.y), true, new THREE.Vector3()).distanceTo(new THREE.Vector3(q.x, q.y))))
      expect(d).toBeLessThan(OFF_M + 0.01)
    }
    expect(curve([v(0, 0), v(50, 0), v(50, 50)], undefined, undefined, 1)).toHaveLength(3)
  })
})
