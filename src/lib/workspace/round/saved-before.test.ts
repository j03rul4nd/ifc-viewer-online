// @vitest-environment node
// People's work was saved before La Ronda existed. Here it is, letter by letter
// as production writes it (main, 23 Dec 2026): nothing of it may be lost or
// change, and what is saved now must still be read by the version before.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, engines, installBrowser, rowsOf, storage } from './test-kit'
import type { Issue } from '../issues/model'
import type { Project, StoredIssue } from '../projects/model'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

const PROJECTS = `{"v":1,"projects":[{"id":"p_1","name":"Torre Norte","client":"Promotora","discipline":"Architecture","check":{"kind":"profile","id":"quality"},"minScore":70,"created":"2026-10-01T08:00:00.000Z","updated":"2026-11-02T08:00:00.000Z","onDelivery":{"open":"errors","sync":true,"assignee":"Ana","days":7},"deliveries":[{"id":"d_1","label":"v1","at":"2026-10-01T09:00:00.000Z","fileName":"Torre_ARQ_v1.ifc","size":1200,"sha256":"aa","score":61,"total":3,"errors":1,"warnings":2,"byRule":{"RULE_EMPTY_NAME":3},"newIssues":3,"fixedIssues":0,"checkKey":"profile:quality","note":"First","fileId":"f_1"},{"id":"d_2","label":"v2","at":"2026-11-02T08:00:00.000Z","fileName":"Torre_EST_v1.ifc","size":1300,"sha256":"bb","score":75,"total":2,"errors":1,"warnings":1,"byRule":{"RULE_EMPTY_NAME":2},"newIssues":1,"fixedIssues":2,"checkKey":"profile:quality"}]},{"id":"p_2","name":"Puente","client":"","discipline":"","check":{"kind":"ids","name":"Bridge.ids","xml":"<ids/>","set":{"id":"rs_1","version":2}},"minScore":null,"created":"2026-10-05T08:00:00.000Z","updated":"2026-10-06T08:00:00.000Z","archived":true,"deliveries":[{"id":"d_3","label":"v1","at":"2026-10-06T08:00:00.000Z","fileName":"puente.ifc","size":900,"sha256":"cc","score":88,"total":0,"errors":0,"warnings":0,"byRule":{},"newIssues":0,"fixedIssues":0,"checkKey":"ids:6:abc","ids":{"passed":1,"failed":1,"total":2,"failing":[{"name":"Fire rating","failed":4}]}}]}]}`
const TRACKED = `[{"guid":"11111111-1111-4111-8111-111111111111","n":1,"title":"Walls without a name","description":"See level 2","status":"resolved","priority":"high","assignee":"Ana","author":"Joan","created":"2026-10-01T10:00:00.000Z","updated":"2026-11-02T08:00:00.000Z","due":"2026-10-20","projectId":"p_1","elements":[{"g":"3CRjRC0nPVKgXvAR3Evmu0","c":"IfcWall"}],"viewpoints":[{"guid":"vp1","camera":{"position":[1,2,3],"direction":[0,0,-1],"up":[0,1,0],"fov":60}}],"comments":[{"guid":"c1","at":"2026-10-02T10:00:00.000Z","by":"Ana","text":"Done in v2"}],"events":[{"at":"2026-10-01T10:00:00.000Z","by":"Joan","what":"created"},{"at":"2026-11-02T08:00:00.000Z","by":"v2","what":"status","to":"resolved"}],"origin":{"deliveryId":"d_1","label":"v1","rule":"RULE_EMPTY_NAME","checkKey":"profile:quality"}},{"guid":"22222222-2222-4222-8222-222222222222","n":2,"title":"From another tool","description":"","status":"open","priority":"normal","assignee":"","author":"","created":"2026-10-03T10:00:00.000Z","updated":"2026-10-03T10:00:00.000Z","due":null,"elements":[],"viewpoints":[],"comments":[],"events":[{"at":"2026-10-03T10:00:00.000Z","by":"x","what":"imported"}],"type":"Clash","labels":["MEP"]}]`
const FINDINGS = `{"d_1":[{"r":"RULE_EMPTY_NAME","s":"error","g":"3CRjRC0nPVKgXvAR3Evmu0","c":"IfcWall","n":"(unnamed)","m":"Element has no name"}],"d_3":[{"r":"ids:Fire rating","s":"error","g":"1B_9tdw69OyucBpAf2eq9T","c":"IfcSlab","n":"","m":"value"}]}`
const BACKUP = `{"kind":"ifc-viewer-online/projects","v":1,"at":"2026-11-03T08:00:00.000Z","projects":${JSON.stringify(JSON.parse(PROJECTS).projects)},"issues":${FINDINGS},"rules":[],"tracked":${TRACKED},"pictures":{"vp1":"data:image/jpeg;base64,AA"}}`

// ── What production checks when it reads (copied from main: it cannot be changed any more) ──
const str = (v: unknown): v is string => typeof v === 'string', num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const oldDelivery = (d: Record<string, unknown>): boolean => ['id', 'label', 'at', 'fileName', 'sha256', 'checkKey'].every((k) => str(d[k])) && ['size', 'score', 'total', 'errors', 'warnings', 'newIssues', 'fixedIssues'].every((k) => num(d[k])) && !!d.byRule && typeof d.byRule === 'object'
const oldProject = (p: Record<string, unknown>): boolean => ['id', 'name', 'client', 'discipline', 'created', 'updated'].every((k) => str(p[k])) && Array.isArray(p.deliveries) && p.deliveries.every(oldDelivery)
const oldIssue = (i: Record<string, unknown>): boolean => ['guid', 'title', 'created', 'updated'].every((k) => str(i[k])) && Number.isInteger(i.n) && ['open', 'in_progress', 'resolved', 'closed'].includes(i.status as string) && ['low', 'normal', 'high', 'critical'].includes(i.priority as string)
  && (i.events as Array<Record<string, unknown>>).every((e) => ['at', 'by', 'what'].every((k) => str(e[k]))) && (i.elements as Array<Record<string, unknown>>).every((e) => str(e.g))

type Mods = typeof import('./prepare') & typeof import('./store') & typeof import('../projects/store') & typeof import('../projects/backup') & Pick<typeof import('../issues/store'), 'allIssues' | 'changeIssues'> & typeof import('../projects/check')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('../projects/check'), ...await import('./prepare'), ...await import('./store'), ...await import('../projects/store'), ...await import('../projects/backup'), ...await import('../issues/store') }
}, 60_000)
beforeEach(async () => { clearDbs(); storage.clear(); engines.fail = {}; engines.edit = null; await m.changeIssues(() => ({ issues: [] })); clearDbs() })

const saved = JSON.parse(PROJECTS).projects as Project[], tracked = JSON.parse(TRACKED) as Issue[], findings = JSON.parse(FINDINGS) as Record<string, StoredIssue[]>
const A = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2/a.ifc')), B = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2/b.ifc'))

describe('what was saved before', () => {
  it('is read as it was, and written back the same', () => {
    storage.setItem('ifc:workspace-projects:v1', PROJECTS)
    expect(JSON.parse(JSON.stringify(m.loadProjects()))).toEqual(saved)
    expect(m.changeProjects((l) => [...l])).toBe(true)
    expect(JSON.parse(storage.getItem('ifc:workspace-projects:v1')!)).toEqual(JSON.parse(PROJECTS))
  })
  it('a backup of then is restored whole, and the next backup has the same and no rounds', async () => {
    // That copy had no place for the tasks: it is said, and nothing else is missing.
    expect(await m.restoreBackup(BACKUP)).toEqual({ ok: true, projects: 2, deliveries: 3, tracked: 2, without: ['work'] })
    expect(JSON.parse(JSON.stringify(m.loadProjects()))).toEqual(saved)
    expect(JSON.parse(JSON.stringify([...(await m.allIssues())].sort((a, b) => a.n - b.n)))).toEqual(tracked)
    for (const [id, l] of Object.entries(findings)) expect(await m.getFindings(id)).toEqual(l)
    const next = JSON.parse(JSON.stringify(await m.makeBackup('x'))) as Record<string, unknown>
    expect(Object.keys(next).sort()).toEqual([...Object.keys(JSON.parse(BACKUP)), 'written'].sort())
    expect([next.projects, next.issues, next.pictures]).toEqual([saved, findings, { vp1: 'data:image/jpeg;base64,AA' }])
  })
  it('a new version arrives: the past does not change, and production still reads all of it', async () => {
    await m.restoreBackup(BACKUP)
    m.changeProjects((l) => l.map((p) => ({ ...p, onDelivery: undefined })))
    const drop = async (b: Buffer, name: string, stream: string) => { const r = await m.prepareRound({ opened: await m.openFile(new File([new Uint8Array(b)], name)), to: { projectId: 'p_1', stream }, by: 'me', droppedAt: Date.now() }); if (!r.ok) throw new Error(r.why); return r }
    const own = await drop(A, 'Torre_ARQ_v2.ifc', ''), other = await drop(B, 'Torre_MEP_v1.ifc', 'M')
    // The old deliveries stay one chain, whatever their names say, and the new discipline starts its own.
    expect([own.delivery.label, own.round.fromId, own.round.model.failure, other.delivery.label, other.round.model.failure]).toEqual(['v3', 'd_2', 'no-file', 'v1', 'first'])
    // d_2 has no list on this device: nothing of it is called fixed.
    expect([own.round.counts.fixed, own.round.counts.gone]).toEqual([0, 0])
    const p = m.loadProjects().find((x) => x.id === 'p_1')!
    expect(JSON.parse(JSON.stringify(p.deliveries.slice(0, 2)))).toEqual(saved[0].deliveries)
    // A person resolved it without a round: it is not opened alone.
    expect(JSON.parse(JSON.stringify((await m.allIssues()).find((i) => i.n === 1)))).toEqual(tracked[0])
    const backup = JSON.parse(JSON.stringify(await m.makeBackup('x'))) as { projects: Array<Record<string, unknown>>; tracked: Array<Record<string, unknown>> }
    expect([backup.projects.every(oldProject), backup.tracked.every(oldIssue), JSON.stringify(backup).includes('"proposals"')]).toEqual([true, true, false])
    // And comes back with the new fields in it.
    clearDbs(); storage.clear()
    expect(await m.restoreBackup(JSON.stringify(backup))).toMatchObject({ ok: true, deliveries: 5 })
    expect(m.loadProjects().find((x) => x.id === 'p_1')!.deliveries.slice(-1)[0]).toMatchObject({ stream: 'M', gid: expect.any(String) })
  })
  it('an issue decided in a round is read by production', async () => {
    const { decide } = await import('./issues')
    const done = decide({ ...tracked[0], status: 'open' }, {} as never, 'resolved', 'Ana', 'v3')
    expect([oldIssue(JSON.parse(JSON.stringify(done))), done.events.slice(-1)[0].via]).toEqual([true, 'round'])
  })
})

describe('a rule that failed in the check', () => {
  it('is written in the delivery, and the next version does not read it as fixed', async () => {
    const bytes = new Uint8Array(A), check = { kind: 'profile' as const, id: 'quality' }
    expect((await m.checkFile({ name: 'a.ifc', bytes, sha256: 'x' }, check)).file.notRun).toBeUndefined()
    engines.edit = (x) => { const p = x as { type: string; ruleId?: string }; return p.type === 'partial' && p.ruleId === 'RULE_EMPTY_NAME' ? { ...p, issues: [], status: 'failed', error: 'boom' } : x }
    expect((await m.checkFile({ name: 'a.ifc', bytes, sha256: 'x' }, check)).file.notRun).toEqual(['RULE_EMPTY_NAME'])
    engines.edit = null
    const nameless = Buffer.from(A.toString('latin1').replace("'Tunnel Wall South'", '$'), 'latin1')
    const drop = async (b: Buffer, to: Parameters<Mods['prepareRound']>[0]['to']) => { const r = await m.prepareRound({ opened: await m.openFile(new File([new Uint8Array(b)], 'a.ifc')), to, by: '', droppedAt: Date.now() }); if (!r.ok) throw new Error(r.why); return r }
    const one = await drop(nameless, { newProject: { name: 'Hall', check } })
    engines.edit = (x) => { const p = x as { type: string; ruleId?: string }; return p.type === 'partial' && p.ruleId === 'RULE_EMPTY_NAME' ? { ...p, issues: [], status: 'failed', error: 'boom' } : x }
    const two = await drop(B, { projectId: one.projectId, stream: '' })
    expect([two.delivery.notRun, two.delivery.fixedIssues]).toEqual([['RULE_EMPTY_NAME'], 0])
    expect(two.round.items.filter((i) => i.rule === 'RULE_EMPTY_NAME')).toMatchObject([{ state: 'unknown', why: 'not-run' }])
    expect(rowsOf('ifc-workspace-rounds', 'rounds').size).toBe(2)
  })
})
