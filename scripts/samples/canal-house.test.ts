// The invented canal house of Delft: the levels its article gives, read back from the file with the engine of the viewer.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as W from 'web-ifc'
import { parseSceneDoc } from '../../src/lib/scene-doc/scene-doc'

const at = (p: string): string => path.join(process.cwd(), 'public', p)
const bytes = readFileSync(at('models/canal-house/canal-house-drains.ifc')), text = bytes.toString('utf8')
const FLOOR = 0.6, STREET = 0.3, CROWN = -1.13, INVERT = -1.53

interface Part { name: string; cls: string; lo: number; hi: number }
const api = new W.IfcAPI()
let model = 0
const parts: Part[] = []
/** Heights in metres over NAP. */
const part = (name: string): Part => { const p = parts.find((b) => b.name === name); if (!p) throw new Error(`no ${name}`); return p }
const lines = (t: number): number[] => { const v = api.GetLineIDsWithType(model, t); return Array.from({ length: v.size() }, (_, i) => v.get(i)) }
/** The numbers a pipe carries in its property sets. */
function said(name: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const id of lines(W.IFCRELDEFINESBYPROPERTIES)) {
    const rel = api.GetLine(model, id)
    if (![].concat(rel.RelatedObjects).some((o: { value: number }) => api.GetLine(model, o.value).Name?.value === name)) continue
    const set = api.GetLine(model, rel.RelatingPropertyDefinition.value)
    for (const p of set.HasProperties ?? []) { const v = api.GetLine(model, p.value); if (typeof v.NominalValue?.value === 'number') out[v.Name.value] = v.NominalValue.value }
  }
  return out
}

beforeAll(async () => {
  api.SetWasmPath(`${process.cwd()}/node_modules/web-ifc/`, true); await api.Init(); model = api.OpenModel(new Uint8Array(bytes))
  api.StreamAllMeshes(model, (m) => {
    const b: Part = { name: api.GetLine(model, m.expressID).Name?.value ?? '', cls: api.GetNameFromTypeCode(api.GetLineType(model, m.expressID)).toUpperCase(), lo: 1e9, hi: -1e9 }
    for (let i = 0; i < m.geometries.size(); i++) {
      const g = m.geometries.get(i), geo = api.GetGeometry(model, g.geometryExpressID), v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize()), t = g.flatTransformation
      for (let k = 0; k < v.length; k += 6) { const y = t[1] * v[k] + t[5] * v[k + 1] + t[9] * v[k + 2] + t[13] + FLOOR; b.lo = Math.min(b.lo, y); b.hi = Math.max(b.hi, y) }
    }
    parts.push(b)
  })
}, 60_000)
afterAll(() => { api.CloseModel(model) })

describe('the canal house and its drains', () => {
  it('says where it stands, and that nobody designed it', () => {
    expect(text).toContain("'EPSG:25831'")
    expect(text).toMatch(/IFCMAPCONVERSION\(#\d+,#\d+,593067\.886,5763443\.339,0\.6,/)
    expect(text).toMatch(/IFCPROJECT\(.*The house and its drains are invented/)
  })

  it('lets the green drain fall and arrive 49 cm above the crown of the sewer', () => {
    const p = said('House connection to the sewer')
    expect(p.InvertStart_m_NAP).toBeGreaterThan(p.InvertEnd_m_NAP)
    expect(p.InvertEnd_m_NAP).toBeCloseTo(-0.63, 1)
    expect(p.InvertEnd_m_NAP - CROWN).toBeCloseTo(0.49, 1)
    expect((FLOOR - STREET) * 1000).toBeGreaterThan(150)
  })

  it('ends the red drain in a pit 1.11 m below the invert of the sewer', () => {
    const p = said('Collector under the basement slab')
    expect(p.InvertStart_m_NAP).toBeGreaterThan(p.InvertEnd_m_NAP)
    expect(INVERT - p.InvertEnd_m_NAP).toBeCloseTo(1.11, 1)
    expect(part('Pump pit').lo).toBeLessThan(p.InvertEnd_m_NAP)
    expect(part('Pump').hi).toBeLessThan(INVERT)
  })

  it('takes the pressure pipe over the street before it comes down again', () => {
    const p = part('Pressure pipe, over the level of the street')
    expect(p.hi).toBeGreaterThan(STREET + 0.5)
    expect(p.lo).toBeLessThan(-2)
  })

  it('sorts pipes, pits and machines into three systems, each part in one only', () => {
    expect(lines(W.IFCPIPESEGMENT)).toHaveLength(30)
    const systems = lines(W.IFCDISTRIBUTIONSYSTEM).map((id) => api.GetLine(model, id).PredefinedType.value).sort()
    expect(systems).toEqual(['RAINWATER', 'SEWAGE', 'WASTEWATER'])
    const members = lines(W.IFCRELASSIGNSTOGROUP).flatMap((id) => (api.GetLine(model, id).RelatedObjects as Array<{ value: number }>).map((o) => o.value))
    expect(new Set(members).size).toBe(members.length)
    for (const id of lines(W.IFCPIPESEGMENT)) expect(members).toContain(id)
  })

  it('opens as a scene with the sewers of the register and six steps', () => {
    const raw = readFileSync(at('scenes/delft-canal-house.scene.json'), 'utf8')
    expect(parseSceneDoc(raw).ok).toBe(true)
    const doc = JSON.parse(raw) as { story: { steps: Array<{ ground?: string }> } }
    expect(raw).toContain('/models/canal-house/canal-house-drains.ifc')
    expect(raw).toContain('service.pdok.nl')
    expect(doc.story.steps.map((s) => s.ground)).toEqual([undefined, 'xray', 'xray', 'xray', 'cut', 'xray'])
  })
})
