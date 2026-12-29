import { describe, expect, it } from 'vitest'
import type { IfcAPI } from 'web-ifc'
import { costOf } from '../workspace/round/cost'
import { quantityDeltas } from './quantity-deltas'
import { fingerprintGeometry } from './snapshot'
import type { ModelSnapshot } from './types'

// A cube of a metre: eight corners with their normal, twelve faces.
const corners = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1, 0, 0, 0])
const faces = [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]
const at = (x: number): number[] => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1]
/** One element with a cube of its own at each of these places. */
const api = (places: number[]): IfcAPI => ({
  GetGeometry: () => ({ GetVertexData: () => 0, GetVertexDataSize: () => corners.length, GetIndexData: () => 0, GetIndexDataSize: () => faces.length, delete: () => {} }),
  GetVertexArray: () => new Float32Array(corners), GetIndexArray: () => new Uint32Array(faces),
  StreamAllMeshes: (_: number, read: (m: unknown, i: number, n: number) => void) => read({ expressID: 1, geometries: { size: () => places.length, get: (i: number) => ({ geometryExpressID: 10 + i, flatTransformation: at(places[i]) }) } }, 0, 1),
}) as unknown as IfcAPI
const geo = (places: number[]): NonNullable<ReturnType<ReturnType<typeof fingerprintGeometry>['get']>> => fingerprintGeometry(api(places), 0).get(1)!

describe('a pane that the file draws twice in the same place', () => {
  it('says how much of its volume is repeated, and leaves the volume of the file as it is', () => {
    expect([geo([0, 0]).v, geo([0, 0]).t]).toEqual([2, 1])
    expect([geo([0, 5]).v, geo([0, 5]).t]).toEqual([2, undefined])
    expect([geo([0]).v, geo([0]).t]).toEqual([1, undefined])
  })
  it('goes to the row of its class and to the line that is read', () => {
    const snap = (places: number[]): ModelSnapshot => ({ elements: [{ expressId: 1, globalId: 'g', ifcClass: 'IfcPlate', geo: geo(places) }, { expressId: 2, globalId: 'h', ifcClass: 'IfcPlate', geo: geo([0]) }] }) as unknown as ModelSnapshot
    const [row] = quantityDeltas([snap([0])], [snap([0, 0])]); expect([row.volumeBefore, row.volumeAfter, row.twiceBefore, row.twiceAfter]).toEqual([2, 3, undefined, 1])
    expect(costOf([row], undefined).lines[0].twice).toEqual({ before: 0, after: 1 })
    expect(costOf(quantityDeltas([], [snap([0])]), undefined).lines[0].twice).toBeUndefined()
  })
})
