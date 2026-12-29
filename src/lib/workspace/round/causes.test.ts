// @vitest-environment node
// Two versions, two sets of rules and a truth written by hand, on the real
// engines: what is new because more is asked for, and what got worse.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, installBrowser, storage } from './test-kit'
import type { Delivery, Project, ProjectCheck } from '../projects/model'
import { askedNow, rulesChanged } from './rules-changed'
import { causesOf } from './causes'

type Mods = typeof import('./recheck') & typeof import('./prepare') & typeof import('./store') & typeof import('../projects/store') & typeof import('../projects/model')
let m: Mods, turn = 0, validator: unknown
beforeAll(async () => {
  ;(await import('web-ifc')).IfcAPI.prototype.SetWasmPath = () => undefined
  const g = globalThis as { onmessage?: unknown }
  // The worker of the requirements checks once and is thrown away: a new module each time.
  await installBrowser({ validator: async () => { if (validator) g.onmessage = validator; else { await import('../../../workers/validator.worker'); validator = g.onmessage } }, ids: () => { const ids = `../../../workers/ids.worker.ts?causes${++turn}`; return import(/* @vite-ignore */ ids) } })
  const jsdom = 'jsdom', { JSDOM } = (await import(/* @vite-ignore */ jsdom)) as { JSDOM: new () => { window: { DOMParser: unknown } } }
  vi.stubGlobal('DOMParser', new JSDOM().window.DOMParser)
  m = { ...await import('./recheck'), ...await import('./prepare'), ...await import('./store'), ...await import('../projects/model'), ...await import('../projects/store') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); clearDbs(); storage.clear() })

const V1 = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2/a.ifc'), 'latin1')
/** The roof lost its name, the north wall is gone and there is a new one to the east. */
const V2 = V1.replace("'Tunnel Roof'", '$').split('\n').filter((l) => !l.startsWith('#135=')).join('\n').replace(/#135,/g, '').replace(/,#135\b/g, '')
  .replace(/^(#115=IFCWALL\(')[^']+(',\$,)'Tunnel Wall South'(.*)$/m, (l) => `${l}\n${l.replace('#115=', '#9115=').replace(/IFCWALL\('[^']+'/, "IFCWALL('0aaaaaaaaaaaaaaaaaaaaa'").replace('Tunnel Wall South', 'Tunnel Wall East')}`)
const SOUTH = '3CRjRC0nPVKgXvAR3Evmu0', NORTH = '2m8cVCd9TMCOq8D0uvKFoQ', EAST = '0aaaaaaaaaaaaaaaaaaaaa', FLOOR = '1B_9tdw69OyucBpAf2eq9T', ROOF = '1SclAr3ZXKB8xi9Hvb8eKP'

const spec = (name: string, of: string, attribute: string, values: string[] = []): string => `<ids:specification name="${name}" ifcVersion="IFC4 IFC2X3 IFC4X3_ADD2"><ids:applicability minOccurs="0" maxOccurs="unbounded"><ids:entity><ids:name><ids:simpleValue>${of}</ids:simpleValue></ids:name></ids:entity></ids:applicability><ids:requirements><ids:attribute cardinality="required"><ids:name><ids:simpleValue>${attribute}</ids:simpleValue></ids:name>${values.length ? `<ids:value><xs:restriction base="xs:string">${values.map((v) => `<xs:enumeration value="${v}"/>`).join('')}</xs:restriction></ids:value>` : ''}</ids:attribute></ids:requirements></ids:specification>`
const set = (name: string, ...specs: string[]): ProjectCheck & { kind: 'ids' } => ({ kind: 'ids', name, xml: `<ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema"><ids:info><ids:title>${name}</ids:title></ids:info><ids:specifications>${specs.join('')}</ids:specifications></ids:ids>` })
const HERE = 'Utility tunnel envelope'
const A = set('Rules 1', spec('Slabs have a name', 'IFCSLAB', 'Name'), spec('Walls have a tag', 'IFCWALL', 'Tag'), spec('Slabs have a tag', 'IFCSLAB', 'Tag'), spec('What a slab is', 'IFCSLAB', 'Description', [HERE]), spec('Who drew it', 'IFCWALL', 'Description', ['Nobody']))
const B = set('Rules 2', spec('Name of the slabs', 'IFCSLAB', 'Name'), spec('Walls have a tag', 'IFCWALL', 'Tag'), spec('Use of the walls', 'IFCWALL', 'ObjectType'), spec('What a slab is', 'IFCSLAB', 'Description', ['Slab']), spec('Who drew it', 'IFCWALL', 'Description', ['Nobody', HERE]))

const now = (id: string): Project => m.loadProjects().find((p) => p.id === id)!
async function drop(t: string, n: number, projectId?: string): Promise<{ id: string; d: Delivery }> {
  const opened = await m.openFile(new File([Buffer.from(t, 'latin1')], `CASA-IVO-ZZ-XX-M3-A-0001-P0${n}.ifc`))
  const r = await m.prepareRound({ opened, to: projectId ? { projectId, stream: '' } : { newProject: { name: 'Tunnel', client: '', discipline: 'Architecture', check: A, minScore: null } }, by: 'me', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
  return { id: r.projectId, d: r.delivery }
}
type Row = [string, string, string]
const rows = (r: import('./types').Round, state: string, asked = false): Row[] => r.items.filter((i) => m.isRequirement(i.rule) && i.state === state && !!i.asked === asked).map((i): Row => [i.rule.slice(4), i.el?.g ?? '', i.why ?? '']).sort()

const TRUTH = {
  asked: [['Use of the walls', SOUTH, ''], ['What a slab is', FLOOR, ''], ['What a slab is', ROOF, '']],
  model: [['Name of the slabs', ROOF, ''], ['Use of the walls', EAST, ''], ['Walls have a tag', EAST, '']],
}
describe('more is asked for, or the model is worse', () => {
  it('the version arrives with other rules: each new problem says which of the two it is', async () => {
    const { id } = await drop(V1, 1), first = now(id).deliveries[0], had = await m.getFindings(first.id)
    m.changeProjects((l) => m.updateProject(l, id, { check: B }))
    const { d } = await drop(V2, 2, id), r = (await m.getRound(d.id))!
    expect(rows(r, 'new', true)).toEqual(TRUTH.asked); expect(rows(r, 'new')).toEqual(TRUTH.model)
    expect(rows(r, 'same')).toEqual([['Walls have a tag', SOUTH, '']])
    expect(rows(r, 'gone')).toEqual([['Walls have a tag', NORTH, '']])
    // Nothing was put right, and nothing is said to be.
    expect(rows(r, 'fixed')).toEqual([]); expect(rows(r, 'unknown')).toEqual([])
    expect(r.rules).toMatchObject({ key: first.checkKey, name: 'Rules 1', split: true, asked: 3, dropped: 4, from: ['ids:Slabs have a tag', 'ids:Who drew it'] })
    // The version before still says what it said.
    expect(now(id).deliveries[0]).toEqual(first); expect(await m.getFindings(first.id)).toEqual(had)
    expect((await m.keptRules(first.checkKey))?.xml).toBe(A.xml)
  }, 60_000)

  it('the rules change afterwards and the last version is checked again: the same truth', async () => {
    const { id } = await drop(V1, 1), { d } = await drop(V2, 2, id), before = (await m.getRound(d.id))!
    expect(before.rules).toBeUndefined()
    m.changeProjects((l) => m.updateProject(l, id, { check: B }))
    expect(await m.recheck(id, d.id)).toBe('done')
    const r = (await m.makeRound(id, d.id))!
    expect(rows(r, 'new', true)).toEqual(TRUTH.asked); expect(rows(r, 'new')).toEqual(TRUTH.model); expect(r.rules).toMatchObject({ split: true, asked: 3, dropped: 4 })
  }, 60_000)

  it('without the file of the version before nothing is put apart, and it says why', async () => {
    const { id } = await drop(V1, 1)
    m.changeProjects((l) => m.updateProject(l, id, { check: B }).map((p) => ({ ...p, deliveries: p.deliveries.map((x) => ({ ...x, fileId: 'not-here' })) })))
    const { d } = await drop(V2, 2, id), r = (await m.getRound(d.id))!
    expect(r.rules).toEqual({ key: now(id).deliveries[0].checkKey, name: 'Rules 1', split: false, why: 'no-file', asked: 0 })
    // What is born in this version cannot have failed before, whatever was asked.
    expect(rows(r, 'new')).toEqual([['Use of the walls', EAST, ''], ['Walls have a tag', EAST, '']])
    expect(rows(r, 'fixed')).toEqual([]); expect(rows(r, 'unknown').every(([, , why]) => why === 'other-check')).toBe(true)
  }, 60_000)
})

describe('what changed in the rules', () => {
  it('is told by what they ask, not by their names', () => {
    const c = rulesChanged(A.xml, B.xml)!
    expect(c.renamed).toEqual([{ was: 'Slabs have a name', now: 'Name of the slabs' }])
    expect(c.changed.map((x) => x.now.name)).toEqual(['What a slab is', 'Who drew it'])
    expect([c.came.map((s) => s.name), c.went.map((s) => s.name)]).toEqual([['Use of the walls'], ['Slabs have a tag']])
    expect(rulesChanged(A.xml, A.xml)).toEqual({ came: [], changed: [], went: [], renamed: [] })
    expect(rulesChanged('not a file', A.xml)).toBeNull()
  })
  it('one rule of before: not asked for any more, something else, or still the same', () => {
    const now = (name: string): string | null => askedNow(A.xml, B.xml, name)
    expect(now('Slabs have a tag')).toBe('gone')
    expect([now('What a slab is'), now('Who drew it')]).toEqual(['other', 'other'])
    // The same thing under another name is still asked for, and of what is not there nothing is said.
    expect([now('Slabs have a name'), now('Walls have a tag'), now('Nobody wrote this')]).toEqual([null, null, null])
    expect(askedNow('not a file', B.xml, 'Slabs have a tag')).toBeNull()
  })
  it('a list that is not whole proves nothing', () => {
    const f = (g: string, r = 'ids:X') => ({ r, s: 'error' as const, g, c: 'IfcWall', n: g, m: 'missing', q: ['attribute "Tag"', ''] as [string, string] })
    const side = (n: number, findings: ReturnType<typeof f>[]) => ({ delivery: { byRule: {}, checkKey: 'k', ids: { failed: 1, failing: [{ name: 'X', failed: n }] } as never }, findings })
    expect(causesOf(side(9, [f('a')]), side(2, [f('a'), f('b')]))).toMatchObject({ asked: new Set(), dropped: [] })
    expect([...causesOf(side(9, [f('a')]), side(2, [f('a'), f('b')])).unsure].map((x) => x.g)).toEqual(['b'])
    expect([...causesOf(side(1, [f('a')]), side(2, [f('a'), f('b')])).asked].map((x) => x.g)).toEqual(['b'])
  })
})
