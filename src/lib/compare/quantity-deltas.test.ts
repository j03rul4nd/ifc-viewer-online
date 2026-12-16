import { describe, expect, it } from 'vitest'
import { changedQuantities, quantityDeltas } from './quantity-deltas'
import type { ModelSnapshot } from './types'

const el = (gid: string, ifcClass: string, v?: number) =>
  ({ globalId: gid, ifcClass, name: null, expressId: 1, attributes: {}, psets: {}, geo: v == null ? null : { h: 'x', c: [0, 0, 0], v } }) as never
const snap = (elements: unknown[]): ModelSnapshot => ({ id: 's', fileName: 'a.ifc', elements } as unknown as ModelSnapshot)

describe('quantityDeltas (DIFF-1)', () => {
  it('sums count and volume per class, before and after', () => {
    const base = [snap([el('1', 'IfcWall', 2), el('2', 'IfcWall', 3), el('3', 'IfcSlab', 10), el('s', 'IfcBuildingStorey')])]
    const head = [snap([el('1', 'IfcWall', 2), el('3', 'IfcSlab', 12), el('4', 'IfcBeam')])]
    const rows = quantityDeltas(base, head)
    const wall = rows.find((r) => r.ifcClass === 'IfcWall')!
    expect(wall).toMatchObject({ countBefore: 2, countAfter: 1, volumeBefore: 5, volumeAfter: 2 })
    expect(rows.find((r) => r.ifcClass === 'IfcSlab')).toMatchObject({ volumeBefore: 10, volumeAfter: 12 })
    const beam = rows.find((r) => r.ifcClass === 'IfcBeam')!
    expect(beam).toMatchObject({ countBefore: 0, countAfter: 1, volumeMeasured: 0, volumeTotal: 1 })
    expect(rows.some((r) => r.ifcClass === 'IfcBuildingStorey')).toBe(false)
    // Biggest volume change first.
    expect(rows[0].ifcClass).toBe('IfcWall')
  })

  it('drops unchanged classes in changedQuantities', () => {
    const s = [snap([el('1', 'IfcWall', 2)])]
    expect(changedQuantities(quantityDeltas(s, s))).toEqual([])
  })
})
