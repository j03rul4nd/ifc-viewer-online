import { expect, it } from 'vitest'
import { findThings, type Found } from './Find'

const f = (name: string, part: string): Found => ({ id: name, g: name, name, part })
const all = [f('Paving P05', 'Covering'), f('C-P05-L1', 'Pier · Left'), f('P05', 'Pier'), f('P5', 'Pier'), f('Estribo', 'Módulo')]
it('a thing is found by its name, its kind or its part, and the one that begins so is first', () => {
  expect(findThings(all, 'p05').map((x) => x.name)).toEqual(['P05', 'C-P05-L1', 'Paving P05'])
  expect(findThings(all, 'p05 left').map((x) => x.name)).toEqual(['C-P05-L1']); expect(findThings(all, 'modulo').map((x) => x.name)).toEqual(['Estribo'])
  expect(findThings(all, '  ')).toEqual([]); expect(findThings(all, 'nada')).toEqual([])
})
