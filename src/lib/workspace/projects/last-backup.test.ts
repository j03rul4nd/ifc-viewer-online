import { beforeEach, expect, it } from 'vitest'
import { backupDue, lastBackup, markBackup } from './last-backup'
import { loadCompanyBrand, saveCompanyBrand } from '../../brand/company-brand'
import { makeBackup, onlyProject, restoreBackup } from './backup'
import { hasOwns, loadOwns, saveOwns } from '../../brand/own'
import { createProject } from './model'
import { changeProjects } from './store'

const now = Date.parse('2026-12-17T10:00:00Z')
const w = (created: string, updated = created) => ({ created: `2026-12-${created}T10:00:00Z`, updated: `2026-12-${updated}T10:00:00Z` })
beforeEach(() => localStorage.clear())

it('reminds after a week of work that no copy has', () => {
  expect(backupDue(null, [], now)).toBe(false)
  expect(backupDue(null, [w('11')], now)).toBe(false)
  expect(backupDue(null, [w('16'), w('10')], now)).toBe(true)
  // Old work that is in the copy asks for nothing; a change since then does, a week after the copy.
  // Without any copy, the day after is enough where it is asked so.
  expect([backupDue(null, [w('11')], now, 1), backupDue('2026-12-15T10:00:00Z', [w('01', '16')], now, 1)]).toEqual([true, false])
  expect(backupDue('2026-12-05T10:00:00Z', [w('01', '04')], now)).toBe(false)
  expect(backupDue('2026-12-05T10:00:00Z', [w('01', '16')], now)).toBe(true)
  expect(backupDue('2026-12-15T10:00:00Z', [w('01', '16')], now)).toBe(false)
})
it('a date that is not one never counts as a copy', () => {
  markBackup('soon'); expect(lastBackup()).toBeNull()
  localStorage.setItem('ifc:workspace-last-backup:v1', 'x'); expect(lastBackup()).toBeNull()
})
it('restoring on an empty browser counts as a copy of that day; over other work it does not', async () => {
  const form = { name: 'Library', client: '', discipline: '', check: { kind: 'health' } } as unknown as Parameters<typeof createProject>[1]
  changeProjects((l) => createProject(l, form)[0])
  const text = JSON.stringify(await makeBackup('2026-12-01T00:00:00.000Z'))
  localStorage.clear()
  expect((await restoreBackup(text)).ok).toBe(true)
  expect(lastBackup()).toBe('2026-12-01T00:00:00.000Z')
  localStorage.clear(); changeProjects((l) => createProject(l, { ...form, name: 'Other' })[0])
  await restoreBackup(text)
  expect(lastBackup()).toBeNull()
})
it('the name and the logo of the company go in the copy of everything, and never over the ones of here, nor in the copy of one project', async () => {
  const form = { name: 'Library', client: '', discipline: '', check: { kind: 'health' } } as unknown as Parameters<typeof createProject>[1]
  changeProjects((l) => createProject(l, form)[0]); saveCompanyBrand({ name: 'Studio Ivorra', accent: '#112233' })
  const b = await makeBackup(), text = JSON.stringify(b); expect(b.brand?.name).toBe('Studio Ivorra'); expect('brand' in onlyProject(b, b.projects[0].id)).toBe(false)
  saveCompanyBrand({ name: 'Another' }); await restoreBackup(text); expect(loadCompanyBrand()?.name).toBe('Another')
  saveCompanyBrand(null); await restoreBackup(text); expect(loadCompanyBrand()).toMatchObject({ name: 'Studio Ivorra', accent: '#112233' })
})
it('the whole look goes too: colours, cover, texts, and the ones of a project or a client', async () => {
  const form = { name: 'Library', client: '', discipline: '', check: { kind: 'health' } } as unknown as Parameters<typeof createProject>[1]
  changeProjects((l) => createProject(l, form)[0])
  const look = { inks: ['#112233'], clear: true, workspace: true, work: 'site' as const, cover: 'day', on: ['client' as const] }, texts = [{ id: 'a', kind: 'conditions' as const, lang: '', doc: '' as const, text: 'Vale 30 días desde el {fecha}.' }]
  saveCompanyBrand({ name: 'Studio Ivorra', accent: '#112233', look, texts }); saveOwns({ projects: { p1: { is: 'none' } }, clients: { 'acme sa': { is: 'theirs', name: 'Acme SA', brand: { name: 'Acme SA', accent: '#aa3300' } } } })
  const was = [loadCompanyBrand(), loadOwns()], b = await makeBackup(), text = JSON.stringify(b); expect('looks' in onlyProject(b, b.projects[0].id)).toBe(false)
  localStorage.clear(); expect(hasOwns(loadOwns())).toBe(false)
  await restoreBackup(text); expect([loadCompanyBrand(), loadOwns()]).toEqual(was); expect(loadCompanyBrand()).toMatchObject({ look, texts })
  saveOwns({ projects: { p2: { is: 'none' } }, clients: {} }); await restoreBackup(text); expect(Object.keys(loadOwns().projects)).toEqual(['p2'])
})
