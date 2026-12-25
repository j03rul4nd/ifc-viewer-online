// The file in public/ is what the writer (build-ski-base-station.py) left there. Read as
// text: what the map and the scene file lean on must stay in it.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const read = (p: string): string => readFileSync(fileURLToPath(new URL(`../../public/${p}`, import.meta.url)), 'utf8')
const ifc = read('models/ski/base-station-demo.ifc')
const count = (cls: string): number => (ifc.match(new RegExp(`=${cls}\\(`, 'g')) ?? []).length

describe('the demo base station of a gondola', () => {
  it('is IFC4X3 with one drive wheel the map can find', () => {
    expect(ifc).toMatch(/FILE_SCHEMA\(\('IFC4X3/)
    expect(ifc.match(/=IFCTRANSPORTELEMENT\([^;]*'Drive wheel'[^;]*\.HAULINGGEAR\.\)/g)).toHaveLength(1)
  })
  it('stands where the mapped lift starts, turned to its line', () => {
    const m = ifc.match(/=IFCMAPCONVERSION\([^,]*,[^,]*,([\d.-]+),([\d.-]+),[\d.-]+,([\d.-]+),([\d.-]+)/)!
    expect(Number(m[1])).toBeGreaterThan(388_000); expect(Number(m[1])).toBeLessThan(390_000)
    expect(Number(m[2])).toBeGreaterThan(4_714_000); expect(Number(m[2])).toBeLessThan(4_715_500)
    // South by a little west: down the grid's y, and a fifth as much along minus x.
    expect(Number(m[3])).toBeCloseTo(-0.236, 1); expect(Number(m[4])).toBeCloseTo(-0.972, 1)
    expect(ifc).toContain('w52110420')
  })
  it('has gates, platform machinery, a control room and lamps, and says that it is a demo', () => {
    expect(count('IFCDOOR')).toBe(6)
    expect(count('IFCSIGNAL')).toBe(4)
    expect(count('IFCCONVEYORSEGMENT')).toBe(2)
    expect(ifc).toContain("'Lift control panel'")
    expect(ifc).toContain('IFCVO_Provenance')
    expect(ifc).toMatch(/invented and is not the station that stands there/)
  })
  it('gives every rooted thing an id of its own', () => {
    const ids = [...ifc.matchAll(/=IFC\w+\('([0-9A-Za-z_$]{22})',#/g)].map((m) => m[1])
    expect(ids.length).toBeGreaterThan(150)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('is bound to its lift in the scene file, to a source that says it is simulated', () => {
    const scene = JSON.parse(read('scenes/el-tarter-gondola.scene.json'))
    expect(scene.models[0].url).toBe('/models/ski/base-station-demo.ifc')
    expect(scene.twin.bindings[0].deviceId).toBe('w52110420')
    for (const s of scene.twin.sources) { expect(s.url).toBe('sim:ski-day'); expect(s.name).toMatch(/simulated/) }
  })
})
