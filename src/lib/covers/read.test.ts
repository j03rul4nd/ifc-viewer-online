import { IfcAPI } from 'web-ifc'
import { beforeAll, describe, expect, it } from 'vitest'
import { houseIfc } from '../workspace/example/house'
import { metresPerUnit } from '../ifc-length-unit'
import { buffersOf, readModel, type Model } from './read'

let api: IfcAPI
const bytes = new TextEncoder().encode(houseIfc(2))
const read = (o: Parameters<typeof readModel>[2] = {}): Model => { const m = api.OpenModel(bytes); try { return readModel(api, m, { unit: metresPerUnit(bytes), ...o }) } finally { api.CloseModel(m) } }
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

describe('one IFC, ready to be photographed', () => {
  it('gives each element with its name, its box and its colours', () => {
    const x = read(), guids = x.guids.split('\n')
    expect(guids.length).toBe(x.boxes.length / 6); expect(guids.length).toBe(x.classes.split('\n').length)
    expect(guids.length).toBeGreaterThan(5); expect(guids.every((g) => g.length === 22)).toBe(true)
    expect(x.classes).toContain('IFCWALL'); expect(x.classes).not.toContain('IFCOPENINGELEMENT')
    expect(x.partColor.length).toBe(x.partElement.length * 4)
    expect(Math.max(...x.part)).toBe(x.partElement.length - 1); expect(x.index.length % 3).toBe(0)
    expect(Array.from(x.positions).every(Number.isFinite)).toBe(true)
    expect(new Set(buffersOf(x)).size).toBe(10)
  })
  it('its surfaces look outwards', () => {
    const x = read(); let bad = 0
    for (let t = 0; t < x.index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => x.index[t + k]), p = (v: number, k: number) => x.positions[v * 3 + k]
      const u = [0, 1, 2].map((k) => p(b, k) - p(a, k)), w = [0, 1, 2].map((k) => p(c, k) - p(a, k)), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      if (n[0] * x.normals[a * 4] + n[1] * x.normals[a * 4 + 1] + n[2] * x.normals[a * 4 + 2] < 0) bad++
    }
    expect(bad / (x.index.length / 3)).toBeLessThan(0.01)
  })
  it('only the elements that are asked for', () => { const g = read().guids.split('\n')[2]; expect(read({ only: new Set([g]) }).guids).toBe(g) })
  it('another model of the same picture goes around the same point', () => { const a = read(), b = read({ origin: [a.origin[0] - 100, a.origin[1], a.origin[2]] }); expect(b.boxes[0]).toBeCloseTo(a.boxes[0] + 100, 2) })
  it('without room, the smallest go and it says how many', () => { const a = read(), b = read({ maxVertices: Math.round(a.part.length * 0.6) }); expect(b.small).toBeGreaterThan(0); expect(b.part.length).toBeLessThanOrEqual(a.part.length * 0.6); expect(b.guids.split('\n').length + b.small).toBeGreaterThanOrEqual(a.guids.split('\n').length) })
})
