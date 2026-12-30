// @vitest-environment node
// A file made from an older version never becomes the current one in silence,
// with the real engines and stores. The truth: v2 moved the south wall 120 mm
// to the east; the file has the wall where v1 had it, and a floor of its own.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, installBrowser, storage } from './test-kit'
import type { GoesBack } from './goes-back'
import { lineOf } from '../projects/lines'
import { latest, type Project } from '../projects/model'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
type Mods = typeof import('./prepare') & typeof import('./store') & typeof import('../projects/store')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./prepare'), ...await import('./store'), ...await import('../projects/store') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear() })

const text = (which: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2', `${which}.ifc`), 'latin1')
const V1 = text('a'), V2 = text('b'), own = (t: string): string => t.replace("'Tunnel Floor'", "'Floor of the new pump'"), project = (): Project => m.loadProjects()[0], asked: GoesBack[] = []
const drop = async (t: string, name: string, say?: 'next' | 'option' | null, stream = '') => {
  const p = project()
  return m.prepareRound({ opened: await m.openFile(new File([Buffer.from(t, 'latin1')], name)), to: p ? { projectId: p.id, stream } : { newProject: { name: 'Hall', check: { kind: 'profile', id: 'quality' } } }, by: 'm1', droppedAt: Date.now(), onBack: async (x) => { asked.push(x); return say ?? null } })
}
beforeEach(async () => { asked.length = 0; await drop(V1, 'hall_v1.ifc'); expect((await drop(V2, 'hall_v2.ifc')).ok).toBe(true); expect(asked).toEqual([]) })

describe('a file made from v1 when v2 counts', () => {
  it('is asked, saying from which one and what would be lost; left out, nothing was saved', async () => {
    expect(await drop(own(V1), 'hall_v3.ifc', null)).toEqual({ ok: false, why: 'stopped' })
    expect(asked.map((x) => [x.current.label, x.from.label, x.sure, x.label, x.n, x.lost!.map((l) => [l.el.n, l.did, l.summary?.key, l.summary?.params.mm, l.summary?.params.dir])])).toEqual([['v2', 'v1', true, 'v3', 1, [['Tunnel Wall South', 'changed', 'moved_mm', 120, 'E']]]])
    expect(project().deliveries.map((d) => d.label)).toEqual(['v1', 'v2'])
  })
  it('also with an option open; and if they say so, it is v3', async () => {
    await drop(own(V1).replace("'Tunnel Roof'", "'Another roof'"), 'hall_opcion B.ifc', null, '~oB'); expect(asked).toEqual([])
    const r = await drop(own(V1), 'hall_v3.ifc', 'next'); expect([r.ok, asked.length, latest(project())!.label]).toEqual([true, 1, 'v3'])
  })
  it('or it is another solution, made from v1, and v2 is still the current one', async () => {
    const r = await drop(own(V1), 'hall_v3.ifc', 'option'), p = project(); expect(r).toMatchObject({ ok: true, delivery: { label: 'A1', stream: '~oA' }, round: { fromId: p.deliveries[0].id } })
    expect([latest(p)!.label, lineOf(p, '~oA')!.from, asked.length]).toEqual(['v2', p.deliveries[0].id, 1])
  })
})
describe('nothing is claimed', () => {
  it('and with its file, v1 is read again to know it', async () => { await m.dropRounds([project().deliveries[0].id]); expect(await drop(own(V1), 'hall_v3.ifc', null)).toMatchObject({ why: 'stopped' }); expect(asked).toHaveLength(1) })
  it('of a file made from v2', async () => { expect((await drop(own(V2), 'hall_v3.ifc')).ok).toBe(true); expect(asked).toEqual([]) })
  it('of one as near to the two: its wall is somewhere else', async () => { expect((await drop(V2.replace('(-20.88,-4.,0.)', '(-20.5,-4.,0.)'), 'hall_v3.ifc')).ok).toBe(true); expect(asked).toEqual([]) })
  it('when neither the model of v1 nor its file is here any more', async () => {
    const [v1] = project().deliveries; await m.dropRounds([v1.id]); m.changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((d) => (d.id === v1.id ? { ...d, fileId: undefined } : d)) }))); expect(await m.getSnapshot(v1.id)).toBeNull()
    expect((await drop(own(V1), 'hall_v3.ifc')).ok).toBe(true); expect(asked).toEqual([])
  })
})
