import { expect, it } from 'vitest'
import { fileToName } from './revisionStore'

it('a removed element is missing from the new revision, not from the old one', () => {
  const removed: { baseFile: string; headFile?: string } = { baseFile: 'P01.ifc' }, added = { headFile: 'P02-S.ifc' }
  expect(fileToName(removed, [{ name: 'P02.ifc' }])).toBe('P02.ifc')
  expect(fileToName(removed, [{ name: 'P02-S.ifc' }, { name: 'P02-M.ifc' }])).toBe('P02-S.ifc, P02-M.ifc')
  expect(fileToName(added, [{ name: 'P02-S.ifc' }, { name: 'P02-M.ifc' }])).toBe('P02-S.ifc')
})
