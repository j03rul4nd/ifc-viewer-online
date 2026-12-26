import { expect, it } from 'vitest'
import { findThings, kindText, partText, type Found } from './Find'

const f = (name: string, part: string): Found => ({ id: name, g: name, name, part })
const all = [f('Paving P05', 'Covering'), f('C-P05-L1', 'Pier · Left'), f('P05', 'Pier'), f('P5', 'Pier'), f('Estribo', 'Módulo')]
it('a thing is found by its name, its kind or its part, and the one that begins so is first', () => {
  expect(findThings(all, 'p05').map((x) => x.name)).toEqual(['P05', 'C-P05-L1', 'Paving P05'])
  expect(findThings(all, 'p05 left').map((x) => x.name)).toEqual(['C-P05-L1']); expect(findThings(all, 'modulo').map((x) => x.name)).toEqual(['Estribo'])
  expect(findThings(all, '  ')).toEqual([]); expect(findThings(all, 'nada')).toEqual([])
})
it('a joint, an abutment and a pier are found by the word of who inspects them', () => {
  const things = [f('EJ-A00-L', [kindText('es', 'EXPANSIONJOINT'), partText('es', { part: 'A00', pk: 'ABUTMENT' })].join(' · ')), f('C-P03-L1', [kindText('es', 'IFCCOLUMN'), partText('es', { part: 'P03', pk: 'PIER' })].join(' · '))]
  expect(things.map((x) => x.part)).toEqual(['junta de dilatación · A00 (estribo)', 'pilar · P03 (pila)'])
  expect(findThings(things, 'junta').map((x) => x.name)).toEqual(['EJ-A00-L']); expect(findThings(things, 'estribo').map((x) => x.name)).toEqual(['EJ-A00-L']); expect(findThings(things, 'pila p03').map((x) => x.name)).toEqual(['C-P03-L1'])
  expect(partText('es', { part: 'Tramo 2' })).toBe('Tramo 2'); expect(partText('es', {})).toBe('')
})
