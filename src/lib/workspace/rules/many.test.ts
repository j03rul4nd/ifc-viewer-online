// @vitest-environment node
// Six rules on three models against fixtures/several/truth.json (written before).

import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import { exportSetIds, newSet } from '../../../components/workspace/sections/rules/rules-lib'
import { formOf, ruleOf } from '../../../components/workspace/sections/rules/rule-form'
import { specOf, wholeRule } from '../../../components/workspace/sections/rules/whole-rule'
import type { EirRule } from '../../eir/eir-types'
import { gatherIdsElements } from '../../ids/ids-gather'
import { runIdsChecks } from '../../ids/ids-engine'
import type { IdsDocument, IdsSpecification } from '../../ids/ids-types'
import { answerOf, cellOf, keyOfSpec, wholeOf, type Answer } from './many'
import { readRuleSets } from './store'

const DIR = 'fixtures/several/', T = JSON.parse(readFileSync(`${DIR}truth.json`, 'utf8')).rules as { models: Record<string, string>; of_the_set: string[]; cells: Record<string, Record<string, string>>; rooms_when_each_model: Record<string, string>; failing: Record<string, string[]> }
const full = (id: string, entity: string, pset: string, property: string): EirRule => ({ id, type: 'propertyNotEmpty', entity, pset, property, severity: 'error', optional: true }) as EirRule
const some = (id: string, entity: string): EirRule => ({ id, type: 'entityExists', entity, severity: 'error', ...(T.of_the_set.includes(id) ? { ofSet: true } : {}) }) as EirRule
const unread: IdsSpecification = { name: 'beams', cardinality: 'optional', applicability: [{ kind: 'entity', name: { simpleValue: 'IFCBEAM' } }], requirements: [], unread: { applicability: ['a thing nobody knows'], requirements: [] } }
const RULES = [full('walls', 'IfcWall', 'Pset_WallCommon', 'FireRating'), full('columns', 'IfcColumn', 'Pset_ColumnCommon', 'FireRating'), full('ducts', 'IfcDuctSegment', 'Pset_DuctSegmentTypeCommon', 'WorkingPressure'), some('rooms', 'IfcSpace'), some('lift', 'IfcTransportElement'), wholeRule('beams', unread)]
const A: Record<string, Map<string, Answer>> = {}
beforeAll(async () => {
  const api = new IfcAPI(); await api.Init()
  const doc: IdsDocument = { specifications: RULES.map((r) => specOf(r)!) }
  for (const [k, f] of Object.entries(T.models)) {
    const id = api.OpenModel(new Uint8Array(readFileSync(DIR + f))), res = runIdsChecks(doc, await gatherIdsElements(api, id, doc))
    A[k] = new Map(RULES.map((r, i) => [r.id, answerOf(res.specs[i], doc.specifications[i])])); api.CloseModel(id)
  }
}, 60_000)

const said = (r: Pick<EirRule, 'id' | 'ofSet'>, a: Answer): string => { const c = cellOf(r, a); return c === 'none' ? 'nothing' : c === 'cannot' ? 'could not' : c === 'met' ? `met ${(a as { n: number }).n}` : a.is === 'not' ? `not met ${a.n} of ${a.of}` : 'not met' }
const all = (r: EirRule, over: Record<string, Answer | null> = {}): string => { const w = wholeOf(r, new Map([...Object.entries(A).map(([k, m]) => [k, m.get(r.id)!] as const), ...Object.entries(over)])); return !w ? '…' : w.is === 'met' ? (r.ofSet ? `met, by ${w.by}` : 'met') : w.is === 'not' ? 'not met' : w.is === 'nobody' ? 'no model gives it' : w.is === 'unknown' ? 'could not' : 'nothing' }

describe('six rules on three models', () => {
  it('each cell and each row are the ones of the truth', () => {
    expect(Object.fromEntries(RULES.map((r) => [r.id, { ...Object.fromEntries(Object.keys(A).map((k) => [k, said(r, A[k].get(r.id)!)])), all: all(r) }]))).toEqual(T.cells)
    expect(Object.fromEntries(Object.keys(T.failing).map((id) => [id, Object.values(A).flatMap((m) => { const a = m.get(id)!; return a.is === 'not' ? a.pieces.map((p) => p.n) : [] }).sort()]))).toEqual(T.failing)
  })
  it('the rooms, when each model has to have them', () => { const r = { ...RULES[3], ofSet: undefined }; expect({ ...Object.fromEntries(Object.keys(A).map((k) => [k, said(r, A[k].get('rooms')!)])), all: all(r) }).toEqual(T.rooms_when_each_model) })
  it('one that cannot be read: what the others give goes on, and what nobody gives is not known', () => {
    const cut: Answer = { is: 'cannot', why: 'cut-short' }
    expect(RULES.map((r) => `${r.id}: ${all(r, { I: cut })}`)).toEqual(['walls: not met', 'columns: could not', 'ducts: could not', 'rooms: met, by A', 'lift: could not', 'beams: could not'])
    expect([all(RULES[1], { I: null }), all(RULES[0], { I: null })]).toEqual(['…', 'not met'])
    // Lines of the file that could not be read: that there are none is not certain.
    expect([cellOf({}, { is: 'none', asks: true, lines: 3 }), all(RULES[4], { I: { is: 'none', asks: true, lines: 3 } })]).toEqual(['cannot', 'could not'])
  })
})

describe('"of the set" is of who writes the rule', () => {
  const s = newSet('EIR', '', 'Marta', '2026-12-27', '', [{ ...RULES[3], giver: 'A' } as EirRule])
  it('is kept with the rule, by code that does not know it too, and by its form', () => {
    expect(readRuleSets(JSON.parse(JSON.stringify([s])))[0].versions[0].rules[0]).toMatchObject({ ofSet: true, giver: 'A' })
    const f = formOf(s.versions[0].rules[0]); expect(ruleOf(f, s.versions[0].rules[0])).toMatchObject({ ofSet: true, giver: 'A', id: 'rooms' }); expect(ruleOf({ ...f, count: 'optional', need: formOf(RULES[0]).need })).not.toHaveProperty('ofSet')
  })
  it('one model alone is not told that it lacks the rooms, and the IDS that is given to others does ask for them', () => {
    const v = s.versions[0]; expect(exportSetIds(s, v)).not.toContain('minOccurs="0"'); expect(exportSetIds(s, v, true)).toContain('minOccurs="0"')
  })
  it('the same rule with another name, severity or giver is not asked again', async () => {
    const k = (r: EirRule): Promise<string> => keyOfSpec(specOf(r)!); expect(await k({ ...RULES[0], message: 'x', severity: 'info', giver: 'S' } as EirRule)).toBe(await k(RULES[0])); expect(await k({ ...RULES[0], property: 'IsExternal' } as EirRule)).not.toBe(await k(RULES[0]))
  })
})
