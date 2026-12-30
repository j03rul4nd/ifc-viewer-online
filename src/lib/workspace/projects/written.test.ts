// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser, storage } from '../round/test-kit'
import type { Project } from './model'

type Mods = typeof import('../../evidence/rows') & typeof import('../work/model') & typeof import('./backup') & typeof import('./gate') & typeof import('./store') & Pick<typeof import('../keep/keep'), 'kept'>
let m: Mods, createProject: typeof import('./model').createProject, addDelivery: typeof import('./model').addDelivery
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') });
  ({ createProject, addDelivery } = await import('./model'))
  m = { ...await import('../../evidence/rows'), ...await import('../work/model'), ...await import('./gate'), ...await import('./store'), ...await import('./backup'), kept: (await import('../keep/keep')).kept } as Mods
}, 60_000)
const WORK = 'ifc:workspace-work:v1', NO_PROJECT = '-'
const form = (name: string) => ({ name, client: '', discipline: '', check: { kind: 'health' } }) as unknown as Parameters<typeof import('./model').createProject>[1]
const tasks = (): Array<{ title: string; projectId?: string; events: Array<{ body?: string }>; assignees: string[] }> => JSON.parse(storage.getItem(WORK) ?? '[]')
const log = (projectId: string, at: string) => ({ at, type: 'published', by: 'Marta', projectId, deliveryId: 'd1', note: 'Agreed with the client' })
let ids: string[] = []
/** Another computer: nothing in it. */
const wipe = async (): Promise<void> => { await m.kept(); clearDbs(); storage.clear(); m.loadProjects() }

beforeEach(async () => {
  await wipe(); m.savePerson('Marta')
  m.changeProjects((l) => createProject(createProject(l, form('Hospital'))[0], form('Bridge'))[0])
  ids = m.loadProjects().map((p: Project) => p.id)
  const one = m.createWork([], { title: 'Ask the client', author: 'm1', projectId: ids[0] } as never, '2026-12-01T10:00:00.000Z')[0], two = m.createWork(one, { title: 'Of the bridge', author: 'm1', projectId: ids[1] } as never, '2026-12-02T10:00:00.000Z')[0]
  storage.setItem(WORK, JSON.stringify(m.comment(two, two.find((x) => x.title === 'Ask the client')!.n, 'm1', 'They answer on Monday', '2026-12-03T10:00:00.000Z')))
  storage.setItem('ifc:workspace-gate-log:v1', JSON.stringify({ v: 1, events: [log(ids[1], '2026-12-05'), log(ids[0], '2026-12-04')] }))
  storage.setItem('ifc-ws-goals', JSON.stringify([{ id: 'g1', name: 'Finish' }]))
  storage.setItem('ifc-gate-waivers:house:abc', '[{"why":"agreed"}]')
  await m.tellRows(ids[0], 'Marta', 'person', [{ id: 'room:1', kind: 'look', set: {} }]); await m.tellRows(NO_PROJECT, 'Marta', 'person', [{ id: 'room:2', kind: 'look', set: {} }])
})

describe('what people write goes in the small copy', () => {
  it('to an empty browser: tasks, comments, log, goals, conversations and who signs; twice changes nothing', async () => {
    const b = await m.makeBackup(), text = JSON.stringify(b)
    expect(b.missing).toBeUndefined(); expect(Object.keys(b.written!.rows).sort()).toEqual([ids[0], NO_PROJECT].sort())
    await wipe()
    expect(await m.restoreBackup(text)).toMatchObject({ ok: true, projects: 2, tasks: 2, signs: 'Marta' })
    expect(tasks().map((x) => x.title).sort()).toEqual(['Ask the client', 'Of the bridge'])
    expect(JSON.stringify(tasks())).toContain('They answer on Monday')
    expect([m.loadPerson(), m.loadLog().length, m.loadLog()[0].at, JSON.parse(storage.getItem('ifc-ws-goals')!)[0].name]).toEqual(['Marta', 2, '2026-12-05', 'Finish'])
    expect(storage.getItem('ifc-gate-waivers:house:abc')).toContain('agreed')
    expect([(await m.rowsOut(ids[0]))!.length, (await m.rowsOut(NO_PROJECT))!.length]).toEqual([1, 1])
    const again = await m.restoreBackup(text)
    expect(again).toMatchObject({ ok: true, projects: 0 }); expect(again).not.toHaveProperty('tasks'); expect([tasks().length, m.loadLog().length]).toEqual([2, 2])
  })
  it('in a browser of somebody else: what was mine is mine by name, and theirs stays', async () => {
    const text = JSON.stringify(await m.makeBackup())
    await wipe(); m.savePerson('Iker')
    storage.setItem(WORK, JSON.stringify(m.createWork([], { title: 'Of Iker', author: 'm1' }, '2026-12-01T09:00:00.000Z')[0]))
    expect(await m.restoreBackup(text)).toMatchObject({ ok: true, tasks: 2 })
    expect(m.loadPerson()).toBe('Iker'); expect(tasks().length).toBe(3)
    expect(JSON.stringify(tasks().find((x) => x.title === 'Ask the client'))).toContain('"Marta"')
  })
  it('the copy of one project has nothing of the other, nor of the company', async () => {
    m.changeProjects((l) => addDelivery(l, ids[0], { fileName: 'a.ifc', size: 1, sha256: 'abc', score: 90, errors: 0, warnings: 0, byRule: {}, issues: [] } as never, null)[0])
    const w = m.onlyProject(await m.makeBackup(), ids[0]).written!
    expect(w.work.map((x) => (x as { title: string }).title)).toEqual(['Ask the client'])
    expect([w.log.events.length, Object.keys(w.rows), Object.keys(w.lists)]).toEqual([1, [ids[0]], []])
    expect(Object.keys(w.policy ?? {})).toEqual(['ifc-gate-waivers:house:abc'])
  })
  it('a copy of before says that it was made without the tasks, and the ones here stay', async () => {
    const { written: _, ...old } = await m.makeBackup()
    expect(m.readBackup(JSON.stringify(old))!.missing).toContain('work')
    expect(await m.restoreBackup(JSON.stringify(old))).toMatchObject({ ok: true, without: ['work'] }); expect(tasks().length).toBe(2)
  })
  it('a damaged one does not break anything', async () => {
    const b = await m.makeBackup()
    for (const written of [3, { work: 'x' }, { work: [null, 4], lists: { evil: [{ id: 'x' }] }, rows: { a: 'b' }, log: [] }]) expect(await m.restoreBackup(JSON.stringify({ ...b, written }))).toMatchObject({ ok: true })
    expect(storage.getItem('evil')).toBeNull(); expect(tasks().length).toBe(2)
  })
})
