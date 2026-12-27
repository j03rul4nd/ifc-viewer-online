import fs from 'node:fs'
import * as FRAGS from '@thatopen/fragments'
import { describe, expect, it } from 'vitest'
import { addImporterClasses } from '../ifc-importer-classes'
import { readAlignments, stationed, stationing, type AlignmentSource } from './alignment-read'
import { axisLength } from './tunnel-axis'

const line = [0, 50, 100].map((x) => ({ x, y: 0, z: 0 }))
const referent = (station: number, up = true) => ({ IsDefinedBy: [{ Name: { value: 'Pset_Stationing' }, HasProperties: [
  { Name: { value: 'Station' }, NominalValue: { value: station } }, { Name: { value: 'HasIncreasingStation' }, NominalValue: { value: up } }] }] })

describe('the line a file says it has', () => {
  it('starts at its first station and runs the way the stations grow', () => {
    expect(stationed(line, stationing([referent(1200), referent(1250), referent(1300)]))).toEqual({ points: line, startPkM: 1200 })
    const back = stationed(line, stationing([referent(1300, false), referent(1250, false)]))
    expect(back.startPkM).toBeCloseTo(1200); expect(back.points[0].x).toBe(100)
  })
  it('says no station where none is given, or where they do not fit the line', () => {
    expect(stationed(line, stationing([{ Name: { value: 'Portal' } }])).startPkM).toBeNull()
    expect(stationed(line, stationing([referent(0), referent(900)])).startPkM).toBeNull()
  })
  it('is read out of the road file of the tunnel, on its road', async () => {
    const importer = new FRAGS.IfcImporter()
    importer.wasm = { path: `${process.cwd()}/node_modules/web-ifc/`, absolute: true }
    addImporterClasses(importer as never)
    const bytes = await importer.process({ bytes: new Uint8Array(fs.readFileSync('public/models/envalira/tunnel-road.ifc')) })
    const model = new (FRAGS as unknown as { SingleThreadedFragmentsModel: new (id: string, b: Uint8Array) => {
      getItemsOfCategories(r: RegExp[]): Record<string, number[]>; getItemsData(i: number[], c?: unknown): unknown[]
      getItemsGeometry(i: number[]): Array<Array<{ positions?: ArrayLike<number>; transform?: { elements: number[] } }>> } }).SingleThreadedFragmentsModel('road', bytes)
    const got = await readAlignments({ getItemsOfCategories: async (r) => model.getItemsOfCategories(r), getItemsData: async (i, c) => model.getItemsData(i, c) } as AlignmentSource)
    expect(got).toHaveLength(1)
    expect(got[0].startPkM).toBe(0)
    expect(axisLength(got[0].points)).toBeGreaterThan(420); expect(axisLength(got[0].points)).toBeLessThan(434)
    // Same axes as the shapes: the carriageway lies under the line.
    const p = got[0].points[40]
    let near = Infinity
    for (const part of model.getItemsGeometry(model.getItemsOfCategories([/^IFCPAVEMENT$/]).IFCPAVEMENT).flat()) {
      const q = part.positions, m = part.transform!.elements
      for (let i = 0; q && i < q.length; i += 3) {
        const x = m[0] * q[i] + m[4] * q[i + 1] + m[8] * q[i + 2] + m[12], y = m[1] * q[i] + m[5] * q[i + 1] + m[9] * q[i + 2] + m[13], z = m[2] * q[i] + m[6] * q[i + 1] + m[10] * q[i + 2] + m[14]
        if (Math.hypot(x - p.x, z - p.z) < 6) near = Math.min(near, Math.abs(y - p.y))
      }
    }
    expect(near).toBeLessThan(0.3)
  }, 60_000)
})
