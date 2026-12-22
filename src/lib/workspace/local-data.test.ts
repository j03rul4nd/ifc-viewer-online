import { beforeEach, expect, it } from 'vitest'
import { eraseLocalData, localData } from './local-data'
import { changeProjects } from './projects/store'
import { createProject } from './projects/model'

beforeEach(() => localStorage.clear())
it('counts what is here and deletes the workspace, not the rest of the site', async () => {
  localStorage.setItem('ifc-ws-quick:recents', '[]')
  expect((await localData()).any).toBe(false)
  changeProjects((l) => createProject(l, { name: 'Library', client: '', discipline: '', check: { kind: 'health' } } as unknown as Parameters<typeof createProject>[1])[0])
  for (const k of ['ifc:workspace-person', 'ifc-ws-quick:recent', 'ifc:client-pages:v1', 'ifc-brand-logo-v1', 'ifc-gate-policy:A', 'theme']) localStorage.setItem(k, 'x')
  localStorage.setItem('ifc:workspace-cde:v1', JSON.stringify({ nodes: { a: { id: 'a', kind: 'file', size: 10 }, b: { id: 'b', kind: 'folder' } } }))
  expect(await localData()).toEqual({ projects: 1, deliveries: 0, issues: 0, files: 1, bytes: 10, any: true })
  expect(await eraseLocalData()).toBe(true)
  expect(Object.keys(localStorage).sort()).toEqual(['ifc-brand-logo-v1', 'ifc-gate-policy:A', 'theme'])
  expect((await localData()).projects).toBe(0)
})
