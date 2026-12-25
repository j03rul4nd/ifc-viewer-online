// The station under the street in Tokyo: what its notes claim, asserted on the
// file itself. Built by build-tochomae-station.py.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI, IFCBUILDINGSTOREY, IFCDOOR, IFCLIGHTFIXTURE, IFCMAPCONVERSION, IFCRAIL, IFCRAILWAY, IFCSLAB, IFCSPACE, IFCTRACKELEMENT, IFCTRANSPORTELEMENT, IFCVEHICLE } from 'web-ifc'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { parseSceneDoc, sceneToQuery } from '../../src/lib/scene-doc/scene-doc'
import { parseAppUrlParams } from '../../src/lib/url-params'

const root = path.join(process.cwd(), 'public')
const bytes = readFileSync(path.join(root, 'models/tokyo/tochomae-station.ifc'))
const api = new IfcAPI()
let model = 0

/** Height range of one element, metres from the pavement (web-ifc is Y up). */
function heights(id: number): [number, number] {
  const mesh = api.GetFlatMesh(model, id)
  let lo = Infinity, hi = -Infinity
  for (let g = 0; g < mesh.geometries.size(); g++) {
    const placed = mesh.geometries.get(g), m = placed.flatTransformation
    const geom = api.GetGeometry(model, placed.geometryExpressID)
    const v = api.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize())
    for (let i = 0; i < v.length; i += 6) {
      const y = m[1] * v[i] + m[5] * v[i + 1] + m[9] * v[i + 2] + m[13]
      lo = Math.min(lo, y); hi = Math.max(hi, y)
    }
  }
  return [lo, hi]
}
const ids = (type: number): number[] => { const v = api.GetLineIDsWithType(model, type); return Array.from({ length: v.size() }, (_, i) => v.get(i)) }

beforeAll(async () => { await api.Init(); model = api.OpenModel(new Uint8Array(bytes)) }, 60_000)
afterAll(() => { api.CloseModel(model) })

describe('tochomae-station.ifc', () => {
  it('is small, georeferenced and says that it is a demo', () => {
    expect(bytes.length).toBeLessThan(8e6)
    const c = api.GetLine(model, ids(IFCMAPCONVERSION)[0])
    // The OSM station node in EPSG:6677, and the height datum of the A4 file.
    expect([c.Eastings.value, c.Northings.value, c.OrthogonalHeight.value]).toEqual([-12717.777, -34316.576, 34.58])
    const text = bytes.toString('utf8')
    expect(text).toContain("'DataStatus',$,IFCLABEL('DEMO')")
    expect(text).toContain('Typical value; OpenStreetMap maps no depth')
  })

  it('has its storeys in order and real classes for what it holds', () => {
    const at = ids(IFCBUILDINGSTOREY).map((i) => api.GetLine(model, i).Elevation.value as number).sort((a, b) => a - b)
    expect(at).toEqual([-14.8, -9.4, -4.78, 0])
    for (const t of [IFCRAILWAY, IFCRAIL, IFCTRACKELEMENT, IFCTRANSPORTELEMENT, IFCDOOR, IFCSPACE]) expect(ids(t).length).toBeGreaterThan(0)
  })

  it('every rail has its top at -15.8, one metre under the platforms', () => {
    for (const i of ids(IFCRAIL)) expect(heights(i)[1]).toBeCloseTo(-15.8, 3)
    const platforms = ids(IFCSLAB).filter((i) => /^Platform, /.test(api.GetLine(model, i).Name.value))
    expect(platforms).toHaveLength(2)
    for (const i of platforms) expect(heights(i)[1]).toBeCloseTo(-14.84, 3)
  })

  it('has lamps to light it, glass one can see through, and a train standing on its rails', () => {
    expect(ids(IFCLIGHTFIXTURE).length).toBeGreaterThan(200)
    let clear = 0
    const cars = ids(IFCVEHICLE)
    expect(cars).toHaveLength(6)
    for (const c of cars) {
      expect(heights(c)[0]).toBeCloseTo(-15.8, 2)
      const mesh = api.GetFlatMesh(model, c)
      for (let g = 0; g < mesh.geometries.size(); g++) if (mesh.geometries.get(g).color.w < 0.5) clear++
    }
    expect(clear).toBeGreaterThanOrEqual(6)
  })
})

describe('its scene', () => {
  it('opens cut, in the colours of the file', () => {
    const scene = parseSceneDoc(readFileSync(path.join(root, 'scenes/tokyo-tochomae-station.scene.json'), 'utf8'))
    if (!scene.ok) throw new Error(scene.errors.join('\n'))
    expect(scene.warnings).toEqual([])
    const url = parseAppUrlParams(`?${sceneToQuery(scene.doc)}`)
    expect(url.finish).toBe('file')
    // The last model is the active one and the map's origin: section and camera are measured from it.
    expect(scene.doc.models.at(-1)?.url).toContain('tochomae-a4-entrance')
    expect(url.section?.normal).toEqual(scene.doc.view.section?.normal)
    expect(url.camera).toEqual(scene.doc.view.camera)
  })

  it('leaves out a cut that is not six numbers with a direction', () => {
    expect(parseAppUrlParams('?section=1,2,3').section).toBeUndefined()
    expect(parseAppUrlParams('?section=1,2,3,0,0,0').section).toBeUndefined()
  })
})
