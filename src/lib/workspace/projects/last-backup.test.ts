import { beforeEach, expect, it } from 'vitest'
import { backupDue, lastBackup, markBackup } from './last-backup'
import { makeBackup, restoreBackup } from './backup'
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
