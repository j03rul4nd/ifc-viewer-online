// @vitest-environment node
// A school whose name says that it is the next version of a hall never becomes
// the current one in silence, with the real engines, stores and queue; and what
// the page of the project doubts, the report for the client doubts too.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, installBrowser, rowsOf, storage } from '../../../../lib/workspace/round/test-kit'
import { latest } from '../../../../lib/workspace/projects/model'
import type { Project } from '../../../../lib/workspace/projects/model'
import { projectBlocks, projectMinutes } from '../../../../lib/workspace/round-send/project-minutes'
import { sendT } from '../../../../lib/workspace/round-send/strings'
import { textOf } from '../../../../lib/workspace/round-send/minutes'
import type { Session } from './session'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
vi.mock('./clash/alone', () => ({ searchArrived: () => undefined }))
let s: Session, load: () => Project[], change: (f: (l: Project[]) => Project[]) => unknown
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../../workers/validator.worker'), ids: () => import('../../../../workers/ids.worker') })
  const store = await import('../../../../lib/workspace/projects/store'); load = store.loadProjects; change = store.changeProjects as typeof change
}, 60_000)
beforeEach(async () => { clearDbs(); storage.clear(); change(() => []); storage.clear(); const [{ createSession }, { engine }] = [await import('./session'), await import('./engine')]; s = createSession(async () => engine) })

const HALL = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2/a.ifc'), 'latin1'), NEXT = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2/b.ifc'), 'latin1')
/** Another building: no identifier and no name of the hall is in it. */
const SCHOOL = readFileSync(join(process.cwd(), 'tests/fixtures/revision/A3/a.ifc'), 'latin1')
const name = (n: number): string => `NAVE-IVO-ZZ-XX-M3-A-0001-P0${n}.ifc`, file = (t: string, n: string): File => new File([Buffer.from(t, 'latin1')], n)
const until = async (f: () => boolean): Promise<void> => { for (let i = 0; i < 2000 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); expect(f()).toBe(true) }
const still = (): boolean => s.get().every((l) => l.state === 'done' || l.state === 'failed')
const start = async (): Promise<string> => {
  const check = { kind: 'profile' as const, id: 'quality' }
  const { prepareRound, openFile } = await import('../../../../lib/workspace/round/prepare'), r = await prepareRound({ opened: await openFile(file(HALL, name(1))), to: { newProject: { name: 'Nave', check } as never }, by: 'm', droppedAt: Date.now() }); if (!r.ok) throw new Error(r.why)
  return r.projectId
}

describe('a school with the name of the next version of the hall', () => {
  it.each(['dropped anywhere', 'dropped on the project'])('is asked before it is in, %s: left out, nothing was saved', async (how) => {
    const id = await start(), files = rowsOf('ifc-workspace-cde', 'blobs').size
    s.take([file(SCHOOL, name(2))], how === 'dropped on the project' ? { into: id } : undefined); await until(() => !!s.get()[0]?.other || still())
    expect(s.get()[0]).toMatchObject({ state: 'asking', other: { current: { label: 'v1' }, label: 'v2' } }); expect(load()[0].deliveries).toHaveLength(1)
    s.answerBack(s.get()[0].id, null); await until(() => !s.get().length)
    expect(load().map((p) => p.deliveries.map((d) => d.label))).toEqual([['v1']]); expect(rowsOf('ifc-workspace-cde', 'blobs').size).toBe(files)
  }, 60_000)
  it('in it goes when they say so, and it is asked once; or it goes to a project of its own', async () => {
    const id = await start(); s.take([file(SCHOOL, name(2))], { into: id }); await until(() => !!s.get()[0]?.other || still()); s.answerBack(s.get()[0].id, 'next'); await until(still)
    expect(latest(load()[0])!.fileName).toBe(name(2)); expect(load()).toHaveLength(1)
    change(() => []); clearDbs(); s.close(s.get()[0].id)
    await start(); s.take([file(SCHOOL, name(2))], { into: load()[0].id }); await until(() => !!s.get()[0]?.other || still()); s.answerBack(s.get()[0].id, 'own'); await until(still)
    expect(load().map((p) => p.deliveries.map((d) => d.fileName)).sort()).toEqual([[name(1)], [name(2)]])
  }, 60_000)
  it('the next version of the same hall is not asked', async () => { const id = await start(); s.take([file(NEXT, name(2))], { into: id }); await until(() => still() || s.get()[0]?.state === 'asking'); expect([s.get()[0].state, latest(load()[0])!.label]).toEqual(['done', 'v2']) }, 60_000)
  it('the report for the client says the doubt of the page, until somebody says that it is the same', async () => {
    const id = await start(); s.take([file(SCHOOL, name(2))], { into: id }); await until(() => !!s.get()[0]?.other || still()); s.answerBack(s.get()[0].id, 'next'); await until(still)
    const p = load()[0], tr = (t: string, v?: Record<string, unknown>): string => sendT('es', t, v), said = (odd: string[]): string => textOf(projectBlocks(projectMinutes({ project: p, issues: [], now: new Map(), run: null, odd: new Set(odd) }), tr, 'es', { people: false }), 'es')
    expect(said([latest(p)!.id])).toMatch(/v2 parece de otro edificio: nadie ha dicho que sea el mismo/); expect(said([])).not.toContain('otro edificio')
    const { readNow } = await import('./send/ProjectMinutes'), { changeRound } = await import('../../../../lib/workspace/round/store'); expect((await readNow(p, [])).data.models.map((x) => x.odd)).toEqual([true])
    await changeRound(latest(p)!.id, (r) => ({ ...r, sameProject: true })); expect((await readNow(p, [])).data.models.map((x) => x.odd)).toEqual([undefined])
  }, 60_000)
})
