import { expect, it } from 'vitest'
import { checkSpec } from './ids-engine'
import type { IdsElement, IdsSpecification } from './ids-types'
import { acrossVersions, cannotTell } from './ids-other-version'
import { ASKS } from '../requirements/asks/asks'

const el = (expressId: number, ifcClass: string): IdsElement => ({ expressId, ifcClass, name: `n${expressId}`, attributes: {}, psets: {} })
const rule = (versions: string[] | undefined, classes: string[]): IdsSpecification => ({ name: 'r', ...(versions ? { ifcVersions: versions } : {}), cardinality: 'optional', applicability: [{ kind: 'entity', name: classes.length === 1 ? { simpleValue: classes[0] } : { restriction: { enumeration: classes } } }], requirements: [{ facet: { kind: 'property', propertySet: { simpleValue: 'P' }, baseName: { simpleValue: 'a' } }, cardinality: 'required' }] })
const looked = (s: IdsSpecification, els: IdsElement[]): number => checkSpec(s, els).applicableCount
const NEW = [el(1, 'IFCPIPESEGMENT'), el(2, 'IFCPIPEFITTING'), el(3, 'IFCWALL'), el(4, 'IFCPIPESEGMENTTYPE')], OLD = [el(1, 'IFCFLOWSEGMENT'), el(2, 'IFCFLOWFITTING'), el(3, 'IFCWALL')]

it('a rule for IFC2x3 finds the pipes of an IFC4 file, and not their types', () => {
  const s = rule(['IFC2X3'], ['IFCWALL', 'IFCFLOWSEGMENT', 'IFCFLOWFITTING'])
  expect(looked(s, NEW)).toBe(1)
  expect(looked(acrossVersions(s), NEW)).toBe(3)
  expect(looked(acrossVersions(rule(['IFC2X3'], ['IFCFLOWSEGMENT'])), NEW)).toBe(1)
})
it('every element of IFC4 finds those of an IFC2x3 file', () => {
  const wide = ASKS.flatMap((a) => { try { return a.build('IFC4', {}) } catch { return [] } }).filter((s) => JSON.stringify(s.applicability).includes('IFCPIPESEGMENT') && JSON.stringify(s.applicability).includes('IFCWALL"'))
  expect(wide.length).toBeGreaterThan(0)
  for (const s of wide) expect(looked(acrossVersions(s), OLD)).toBe(3)
})
it('one about pipes alone does not take the ducts for pipes, and says that it cannot tell', () => {
  const s = rule(['IFC4'], ['IFCPIPESEGMENT'])
  expect(acrossVersions(s)).toBe(s)
  expect(cannotTell(s, 'IFC2X3')).toBe(true)
  expect(cannotTell(s, 'IFC4')).toBe(false)
  expect(cannotTell(rule(['IFC4'], ['IFCWALL']), 'IFC2X3')).toBe(false)
})
it('one for both versions, or for none in particular, is read to the letter', () => {
  for (const v of [['IFC2X3', 'IFC4'], undefined]) { const s = rule(v, ['IFCFLOWSEGMENT']); expect(acrossVersions(s)).toBe(s); expect(cannotTell(s, 'IFC2X3')).toBe(false) }
})
