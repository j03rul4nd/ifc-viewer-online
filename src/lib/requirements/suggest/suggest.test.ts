import { describe, expect, it } from 'vitest'
import { fits, marksOf, propose } from './suggest'
import type { Clues } from './clues'
import type { RuleSet } from '../../../components/workspace/sections/rules/rules-lib'
import type { Project } from '../../workspace/projects/model'
import type { EirRule } from '../../eir/eir-types'

const rule = (pset: string, id = pset): EirRule => ({ id, type: 'requiredProperty', entity: 'IfcWall', severity: 'error', pset, property: 'X' }) as EirRule
const set = (id: string, rules: EirRule[], more: Partial<RuleSet> = {}, status: 'approved' | 'draft' = 'approved'): RuleSet => ({ id, name: `Set ${id}`, discipline: '', comments: [], versions: [{ version: 1, author: 'A', date: '2026-12-25', note: '', status, rules }], ...more }) as RuleSet
const profile = { kind: 'profile', id: 'quality' } as const
const project = (id: string, more: Partial<Project> = {}): Project => ({ id, name: `P ${id}`, client: '', discipline: '', check: profile, minScore: null, created: '', updated: '', deliveries: [], ...more })
const clues = (more: Partial<Clues> = {}): Clues => ({ sets: [], systems: [], ...more })
const ask = (p: Project, c: Clues, sets: RuleSet[] = [], projects: Project[] = [], more: { home?: string; not?: string[] } = {}) => propose({ project: p, clues: c, sets, projects: [p, ...projects], ...more })

describe('what is proposed for a project', () => {
  it('nothing without a clue', () => { expect(ask(project('a'), clues())).toEqual([]) })
  it('nothing when it already has rules of somebody', () => { expect(ask(project('a', { check: { kind: 'ids', name: 'x', xml: '' } }), clues({ sets: ['01_JAND_IDENTIFICACION'], country: 'ES' }))).toEqual([]) })
  it('theirs first, when the model has the data it asks for', () => {
    const l = ask(project('a'), clues({ sets: ['ACME_Datos', '01_JAND_IDENTIFICACION'] }), [set('s', [rule('ACME_Datos'), rule('Pset_WallCommon')])])
    expect(l.map((x) => x.id)).toEqual(['set:s', 'source:es-junta']); expect(l[0].why).toEqual({ kind: 'data', names: ['ACME_Datos'] }); expect(l.every((x) => x.sure)).toBe(true)
  })
  it('not for one group in common out of many, nor for the ones every program writes', () => {
    expect(ask(project('a'), clues({ sets: ['ACME_1'] }), [set('s', ['ACME_1', 'ACME_2', 'ACME_3'].map((x) => rule(x)))])).toEqual([])
    expect(marksOf([rule('Pset_WallCommon'), rule('Qto_WallBaseQuantities')]).sets).toEqual([])
  })
  it('not a draft nor one out of use', () => {
    const c = clues({ sets: ['ACME_1'] })
    expect(ask(project('a'), c, [set('s', [rule('ACME_1')], {}, 'draft')])).toEqual([])
    expect(ask(project('a'), c, [set('s', [rule('ACME_1')], { withdrawn: { by: 'A', at: '2026-12-25' } })])).toEqual([])
  })
  it('what another project of the same client uses, written in another way', () => {
    const other = project('b', { client: 'AYUNTAMIENTO DE MÁLAGA', check: { kind: 'ids', name: 'x', xml: '', set: { id: 's', version: 1 } } })
    expect(ask(project('a', { client: 'Ayuntamiento de Malaga ' }), clues(), [set('s', [rule('Pset_WallCommon')])], [other])[0]).toMatchObject({ id: 'set:s', why: { kind: 'client', project: 'P b' } })
    expect(ask(project('a', { client: '' }), clues(), [set('s', [])], [project('b', { check: { kind: 'ids', name: 'x', xml: '', set: { id: 's', version: 1 } } })])).toEqual([])
  })
  it('a country alone is a maybe, and only when there is nothing better', () => {
    expect(ask(project('a'), clues({ country: 'DE' }))).toEqual([{ id: 'browse:DE', browse: { country: 'DE', count: expect.any(Number) as number }, sure: false, why: { kind: 'country', country: 'DE' } }])
    expect(ask(project('a'), clues({ country: 'ES', sets: ['02_JAND_CANTIDADES'] })).map((x) => x.id)).toEqual(['source:es-junta'])
    expect(ask(project('a'), clues({ country: 'XX' }))).toEqual([])
  })
  it('the place of the model counts more than the one of the person', () => { expect(ask(project('a'), clues({ country: 'NL' }), [], [], { home: 'ES' })[0].id).toBe('browse:NL') })
  it('no train rules for a house', () => {
    const n = (work?: Clues['work']): number => ask(project('a'), clues({ country: 'ES', ...(work ? { work } : {}) }))[0].browse!.count
    expect(n('building')).toBeLessThan(n()); expect(n('rail')).toBe(n())
    expect(ask(project('a'), clues({ country: 'IE', work: 'building' }))).toEqual([]); expect(ask(project('a'), clues({ country: 'IE', work: 'road' }))).toHaveLength(1)
  })
  it('"not for this project" is not asked again, and leaves no place for a worse one', () => {
    const c = clues({ country: 'DE' }); expect(ask(project('a'), c, [], [], { not: ['browse:DE'] })).toEqual([])
  })
  it('two at most', () => { expect(ask(project('a'), clues({ sets: ['A_1', 'B_1', 'C_1'] }), ['A_1', 'B_1', 'C_1'].map((x) => set(x, [rule(x)])))).toHaveLength(2) })
})
describe('whose projects a set fits', () => {
  it('with the reason, and never one that has rules, is put away or is the example', () => {
    const s = set('s', [rule('ACME_1')]), c = clues({ sets: ['ACME_1'] })
    const l = [project('a'), project('b', { archived: true }), project('c', { example: true }), project('d', { check: { kind: 'ids', name: 'x', xml: '' } }), project('e', { client: 'Acme' }), project('f', { client: 'ACME', check: { kind: 'ids', name: 'x', xml: '', set: { id: 's', version: 1 } } })]
    expect(fits(s, l, (id) => (id === 'e' ? undefined : c)).map((x) => [x.project.id, x.why.kind])).toEqual([['a', 'data'], ['e', 'client']])
  })
})
