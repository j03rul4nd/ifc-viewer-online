// @vitest-environment node
// The rules of a project change and its versions are checked with them, on the
// real engines. What it must never do: lose what a version said before, or say
// of the new rules what the old ones answered.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, engines, fullStores, installBrowser, storage } from './test-kit'
import type { Delivery, Project, ProjectCheck } from '../projects/model'

type Mods = typeof import('./recheck') & typeof import('./prepare') & typeof import('./stale') & typeof import('./store') & typeof import('../projects/store') & typeof import('../projects/model') & typeof import('../projects/lines') & typeof import('../projects/backup') & typeof import('../cde/store')
let m: Mods, turn = 0, validator: unknown
/** The worker of the requirements checks once and is thrown away: here it is a module, so a new one each time. */
async function fresh(): Promise<void> {
  const g = globalThis as { onmessage?: unknown }
  await installBrowser({ validator: async () => { if (validator) g.onmessage = validator; else { await import('../../../workers/validator.worker'); validator = g.onmessage } }, ids: () => { const ids = `../../../workers/ids.worker.ts?${++turn}`; return import(/* @vite-ignore */ ids) } })
}
beforeAll(async () => {
  // The default of Node.
  ;(await import('web-ifc')).IfcAPI.prototype.SetWasmPath = () => undefined
  await fresh()
  const jsdom = 'jsdom', { JSDOM } = (await import(/* @vite-ignore */ jsdom)) as { JSDOM: new () => { window: { DOMParser: unknown } } }
  vi.stubGlobal('DOMParser', new JSDOM().window.DOMParser)
  m = { ...await import('./recheck'), ...await import('./prepare'), ...await import('./stale'), ...await import('./store'), ...await import('../projects/model'), ...await import('../projects/lines'), ...await import('../projects/store'), ...await import('../projects/backup'), ...await import('../cde/store') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); clearDbs(); storage.clear(); engines.started = []; engines.fail = {} })

const text = (which: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2', `${which}.ifc`), 'latin1')
const ids = (name: string, inner: string, min = 0): ProjectCheck => ({ kind: 'ids', name, xml: `<ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema"><ids:info><ids:title>${name}</ids:title></ids:info><ids:specifications><ids:specification name="${name} one" ifcVersion="IFC2X3 IFC4 IFC4X3_ADD2"><ids:applicability minOccurs="${min}" maxOccurs="unbounded">${inner}</ids:applicability><ids:requirements><ids:property dataType="IFCLABEL" cardinality="required"><ids:propertySet><ids:simpleValue>Pset_Client</ids:simpleValue></ids:propertySet><ids:baseName><ids:simpleValue>Code</ids:simpleValue></ids:baseName></ids:property></ids:requirements></ids:specification></ids:specifications></ids:ids>` })
const entity = (c: string): string => `<ids:entity><ids:name><ids:simpleValue>${c}</ids:simpleValue></ids:name></ids:entity>`
const ANY = '<ids:entity><ids:name><xs:restriction base="xs:string"><xs:pattern value="IFC(WALL|SLAB|BEAM|COLUMN|MEMBER|PLATE|BUILDINGELEMENTPROXY).*"/></xs:restriction></ids:name></ids:entity>'
const JUNTA = ids('Junta', ANY), ROOMS = ids('Rooms', entity('IFCSPACE'), 1)
const now = (id: string): Project => m.loadProjects().find((p) => p.id === id)!
const rules = (id: string, check: ProjectCheck): void => { m.changeProjects((l) => m.updateProject(l, id, { check })) }

const recheck = async (id: string, d: string) => { await fresh(); return m.recheck(id, d) }

async function drop(t: string, n: number, projectId?: string): Promise<{ id: string; d: Delivery }> {
  const opened = await m.openFile(new File([Buffer.from(t, 'latin1')], `CASA-IVO-ZZ-XX-M3-A-0001-P0${n}.ifc`))
  const r = await m.prepareRound({ opened, to: projectId ? { projectId, stream: '' } : { newProject: { name: 'Tunnel', client: '', discipline: 'Architecture', check: { kind: 'profile', id: 'quality' }, minScore: null } }, by: 'me', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
  return { id: r.projectId, d: r.delivery }
}

describe('a version with the rules of now', () => {
  it('is said to be of other rules, is checked in its place, and goes back as it was', async () => {
    const { id, d: v1 } = await drop(text('a'), 1), { d: v2 } = await drop(text('b'), 2, id)
    const before = now(id).deliveries[1], found = await m.getFindings(v2.id)
    expect(m.withOtherRules(now(id))).toEqual([])
    rules(id, JUNTA)
    expect(m.withOtherRules(now(id)).map((d) => d.id)).toEqual([v2.id])

    expect(await recheck(id, v2.id)).toBe('done')
    const d = now(id).deliveries[1]
    expect(now(id).deliveries).toHaveLength(2)
    expect([d.rules, d.ids?.failed, d.label, d.at, d.sha256, d.recount]).toEqual(['Junta', 1, before.label, before.at, before.sha256, true])
    expect(d.was).toHaveLength(1); expect(d.was![0]).toMatchObject({ checkKey: before.checkKey, score: before.score, byRule: before.byRule })
    expect(m.withOtherRules(now(id))).toEqual([])
    expect((await m.getFindings(v2.id))!.some((f) => m.isRequirement(f.r))).toBe(true)
    expect(await m.getFindings(m.pastFindings(v2.id, before.checkKey))).toEqual(found)
    // The round it had speaks of the check before: it is not shown as if it were of this one.
    expect(m.isStale(now(id), (await m.getRound(v2.id))!)).toBe(true)
    const round = (await m.makeRound(id, v2.id))!
    expect(m.isStale(now(id), round)).toBe(false)
    // Its failures are of rules the version before was not asked for: that one is here and is asked now, only for this.
    const asked = round.items.filter((i) => m.isRequirement(i.rule))
    expect(asked.length).toBeGreaterThan(0); expect(asked.every((i) => i.state === 'new' && i.asked)).toBe(true); expect(round.rules).toMatchObject({ key: before.checkKey, split: true, asked: round.items.filter((i) => i.asked).length })

    expect(await m.backToBefore(id, v2.id)).toBe(true)
    const back = now(id).deliveries[1]
    expect(back).toEqual(before); expect(await m.getFindings(v2.id)).toEqual(found)
    expect(await m.getFindings(m.pastFindings(v2.id, before.checkKey))).toBeNull()
    expect(m.isStale(now(id), (await m.getRound(v2.id))!)).toBe(true)
    // The first one was never touched.
    expect(now(id).deliveries[0].checkKey).toBe(v1.checkKey)
  }, 60_000)

  it('two changes of rules keep the two results, and the copy of the project takes them', async () => {
    const { id, d } = await drop(text('a'), 1)
    rules(id, JUNTA); await recheck(id, d.id); rules(id, ROOMS); await recheck(id, d.id)
    const v = now(id).deliveries[0]
    expect(v.was!.map((w) => w.rules ?? '')).toEqual(['', 'Junta']); expect(v.newIssues).toBe(v.total)
    // A model without rooms fails the rule that wants one, and it is written so.
    expect((await m.getFindings(d.id))!.filter((f) => f.m === m.ABSENT)).toHaveLength(1)
    const copy = m.readBackup(JSON.stringify(await m.makeBackup()))
    if (!copy || !('issues' in copy)) throw new Error('not a copy')
    expect(Object.keys(copy.issues).sort()).toEqual(m.findingsKeys(v).sort())
    await m.dropIssues([d.id])
    for (const k of m.findingsKeys(v)) expect(await m.getFindings(k), k).toBeNull()
  }, 60_000)

  it('without its file, or without room, it keeps what it said', async () => {
    const { id, d } = await drop(text('a'), 1), was = now(id).deliveries[0], found = await m.getFindings(d.id)
    rules(id, JUNTA)
    fullStores.add('issues')
    expect(await recheck(id, d.id)).toBe('no-room')
    fullStores.clear()
    expect(now(id).deliveries[0]).toEqual(was); expect(await m.getFindings(d.id)).toEqual(found)
    m.changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((x) => ({ ...x, fileId: 'not-here' })) })))
    expect(await recheck(id, d.id)).toBe('no-file')
    expect(await m.getFindings(d.id)).toEqual(found)
    expect(await recheck(id, 'nobody')).toBe('gone')
  }, 60_000)
})
