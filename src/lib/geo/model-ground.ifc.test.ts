import { beforeAll, describe, expect, it } from 'vitest'
import * as WebIFC from 'web-ifc'
import { readFileSync } from 'node:fs'
import { area, ModelParts, modelGroundSteps, type ModelGround } from './model-ground'

/** The demo station of the app, read the way the app reads it: what meets the street in a real file. */
const FILE = 'public/models/metro-drassanes/BCN-IVO-DRS-XX-M3-A-0001.ifc'
const parts = new ModelParts()

beforeAll(async () => {
  const api = new WebIFC.IfcAPI()
  api.SetWasmPath(`${process.cwd()}/node_modules/web-ifc/`, true)
  await api.Init()
  const id = api.OpenModel(new Uint8Array(readFileSync(FILE)))
  api.StreamAllMeshes(id, (m) => {
    const cls = api.GetNameFromTypeCode(api.GetLineType(id, m.expressID)).toUpperCase()
    for (let i = 0; i < m.geometries.size(); i++) {
      const part = m.geometries.get(i), g = api.GetGeometry(id, part.geometryExpressID)
      const v = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize()), p: number[] = []
      for (let k = 0; k < v.length; k += 6) p.push(v[k], v[k + 1], v[k + 2])
      parts.add(cls, p, api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize()), part.flatTransformation)
    }
  })
  api.CloseModel(id)
}, 60_000)

const meet = (ground: (x: number, z: number) => number): ModelGround => {
  for (const it = modelGroundSteps(parts, ground, 0); ;) { const r = it.next(); if (r.done) return r.value! }
}

describe('Drassanes station (L3) under its street', () => {
  it.each([[0], [-0.25], [0.25]])('opens the pavement at its two stairs and nowhere else, ground at %s m', (y) => {
    const g = meet((x) => y + x * 0.01)
    expect(g.mouths).toHaveLength(2)
    expect(g.rings.map((r) => r.by)).toEqual(['stairs', 'stairs'])
    // 1 726 m² of station under there, and the street is asked for less than 50.
    expect(g.rings.reduce((a, r) => a + r.areaM2, 0)).toBeLessThan(50)
    expect(g.below.reduce((a, r) => a + Math.abs(area(r)), 0)).toBeGreaterThan(1500)
  })
})
