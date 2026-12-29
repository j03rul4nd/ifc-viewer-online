import { describe, expect, it } from 'vitest'
import { ASKS, ASK_VERSIONS, askSpecs, missing, patternFromExamples, usual } from './asks'
import { parseIds } from '../../ids/ids-parser'
import { writeIds } from '../../ids/ids-writer'
import { checkSpec } from '../../ids/ids-engine'
import type { IdsElement } from '../../ids/ids-types'
import { IFC_PARENT } from '../../ids/ifc-hierarchy'

const FULL = { system: 'Uniclass 2015', set: 'CLIENT', property: 'Item', properties: 'A, B', values: 'X, Y', example: 'P01, S1' }
const el = (o: Partial<IdsElement>): IdsElement => ({ expressId: 1, ifcClass: 'IFCWALL', attributes: {}, psets: {}, ...o })

describe('what clients ask', () => {
  it('writes an IDS that reads back the same, in the three versions', () => {
    for (const v of ASK_VERSIONS) for (const ask of ASKS) {
      const specs = askSpecs(ask, v, ask.id === 'phase' && v === 'IFC2X3' ? {} : FULL, ask.id)
      if (ask.id === 'phase' && v === 'IFC2X3') { expect(specs).toEqual([]); continue }
      expect(specs.length, ask.id).toBeGreaterThan(0)
      const back = parseIds(writeIds({ title: 'x', specifications: specs }, { title: 'x' }))
      expect(back.warnings ?? [], ask.id).toEqual([])
      back.specifications.forEach((s, i) => { expect(s.unread).toBeUndefined(); expect([s.applicability, s.requirements, s.cardinality], `${ask.id} ${v}`).toEqual([specs[i].applicability, specs[i].requirements, specs[i].cardinality]) })
    }
  })
  it('only names classes that exist in the version it is for', () => {
    const wrong: string[] = []
    for (const v of ASK_VERSIONS) for (const ask of ASKS) for (const s of ask.build(v, FULL)) for (const f of s.applicability) if (f.kind === 'entity')
      for (const n of 'simpleValue' in f.name ? [f.name.simpleValue] : f.name.restriction.enumeration ?? []) if (!(n in IFC_PARENT[v === 'IFC4X3_ADD2' ? 'IFC4X3' : v])) wrong.push(`${v} ${n}`)
    expect([...new Set(wrong)]).toEqual([])
  })
  it('asks first for what it needs', () => {
    const budget = ASKS.find((a) => a.id === 'budget')!
    expect(missing(budget, {}, 'IFC4').map((f) => f.id)).toEqual(['set', 'property'])
    expect(askSpecs(budget, 'IFC4', { set: 'IFC_OBRA' }, 'x')).toEqual([])
    expect(usual('IFC4')).toContain('code'); expect(usual('IFC4')).not.toContain('budget')
  })
  it('works out the form of a name from examples', () => {
    const ok = (ex: string[], s: string): boolean => new RegExp(`^(?:${patternFromExamples(ex)})$`, 'u').test(s)
    expect(ok(['01.DJM.101'], '02.ABC.007')).toBe(true); expect(ok(['01.DJM.101'], '02-ABC-007')).toBe(false)
    expect(ok(['P01', 'S1'], 'S2')).toBe(true); expect(ok(['P01', 'S1'], 'P002')).toBe(false)
    expect(ok(['Planta 1'], 'Sotano 2')).toBe(true); expect(patternFromExamples(['', ' '])).toBeNull()
  })
  it('finds what is missing', () => {
    const run = (id: string, a: Record<string, string>, els: IdsElement[]) => askSpecs(ASKS.find((x) => x.id === id)!, 'IFC4', a, id).map((s) => checkSpec(s, els)).filter((r) => r.applicableCount)
    const [w] = run('outside', {}, [el({ psets: { Pset_WallCommon: { IsExternal: false } } }), el({ expressId: 2 })])
    expect([w.applicableCount, w.failedCount]).toEqual([2, 1])
    expect(run('kind', {}, [el({ ifcClass: 'IFCBUILDINGELEMENTPROXY' })])[0].status).toBe('fail')
    expect(run('heat', {}, [el({ psets: { Pset_WallCommon: { IsExternal: false } } })])).toEqual([])
    expect(run('own', { set: 'CLIENT' }, [el({ psets: { CLIENT: { Any: 'x' } } }), el({ expressId: 2 })])[0].failedCount).toBe(1)
  })
})
