// @vitest-environment node
// Whoever may only look in a project of the company adds no version to it, by
// whichever door its file comes in, with the real engine, queue and stores.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, installBrowser, storage } from '../../../../lib/workspace/round/test-kit'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { Session } from './session'

vi.mock('web-ifc', async (orig) => { const m = await orig<typeof import('web-ifc')>(); class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } } return { ...m, IfcAPI } })
vi.mock('./clash/alone', () => ({ searchArrived: () => undefined }))
const locked = vi.hoisted(() => new Set<string>())
vi.mock('../../../../lib/workspace/live/together', async (orig) => ({ ...(await orig<object>()), mayChange: (id: string) => !locked.has(id) }))
let s: Session, load: () => Project[], change: (f: (l: Project[]) => Project[]) => unknown
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../../workers/validator.worker'), ids: () => import('../../../../workers/ids.worker') })
  const store = await import('../../../../lib/workspace/projects/store'); load = store.loadProjects; change = store.changeProjects as typeof change
}, 60_000)
beforeEach(async () => { locked.clear(); clearDbs(); storage.clear(); change(() => []); storage.clear(); const [{ createSession }, { engine }] = [await import('./session'), await import('./engine')]; s = createSession(async () => engine, undefined, (id) => !locked.has(id)) })
const HALL = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2/a.ifc'), 'latin1'), NEXT = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2/b.ifc'), 'latin1')
const name = (n: number): string => `NAVE-IVO-ZZ-XX-M3-A-0001-P0${n}.ifc`, file = (t: string, n: string): File => new File([Buffer.from(t, 'latin1')], n)
const until = async (f: () => boolean): Promise<void> => { for (let i = 0; i < 2000 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); expect(f()).toBe(true) }
const ended = (): boolean => s.get().length > 0 && s.get().every((l) => l.state === 'done' || l.state === 'failed')
const input = { name: 'Nave', check: { kind: 'profile' as const, id: 'quality' } } as never
const start = async (): Promise<string> => { const { prepareRound, openFile } = await import('../../../../lib/workspace/round/prepare'), r = await prepareRound({ opened: await openFile(file(HALL, name(1))), to: { newProject: input }, by: 'm', droppedAt: Date.now() }); if (!r.ok) throw new Error(r.why); return r.projectId }
const labels = (): string[][] => load().map((p) => p.deliveries.map((d) => d.label))

describe('whoever may only look', () => {
  it('is told at once when it is left on the project, in one line and with nothing read', async () => {
    const id = await start(); locked.add(id); s.take([file(NEXT, name(2)), file(NEXT, name(3))], { into: id })
    expect(s.get()).toEqual([expect.objectContaining({ state: 'failed', trouble: 'looks', into: id, name: `${name(2)} +1` })]); expect(labels()).toEqual([['v1']])
  }, 60_000)
  it.each([1, 2])('left anywhere, %i at a time, one that is of that project is not added to it, nor is a project made of it', async (n) => {
    const id = await start(); locked.add(id); s.take([file(NEXT, name(2)), file(NEXT + '\n', name(3))].slice(0, n)); await until(ended)
    expect(s.get().map((l) => [l.trouble, l.into])).toEqual(Array.from({ length: n }, () => ['looks', id])); expect(labels()).toEqual([['v1']])
  }, 60_000)
  it('the work itself refuses it too, also when it is taken from them while it is read', async () => {
    const id = await start(), { prepareRound, openFile } = await import('../../../../lib/workspace/round/prepare'), { deliver } = await import('../../../../lib/workspace/projects/deliver')
    const go = async (onStep?: () => void) => prepareRound({ opened: await openFile(file(NEXT, name(2))), to: { projectId: id, stream: '' }, by: 'm', droppedAt: Date.now(), onStep })
    expect(await go((): void => { locked.add(id) })).toMatchObject({ ok: false, why: 'looks' }); expect(await go()).toMatchObject({ ok: false, why: 'looks' }); expect(await deliver(id, file(NEXT, name(2)), 'm')).toEqual({ ok: false, why: 'looks' })
    expect(labels()).toEqual([['v1']]); locked.clear(); expect(await go()).toMatchObject({ ok: true }); expect(labels()).toEqual([['v1', 'v2']])
  }, 60_000)
})
