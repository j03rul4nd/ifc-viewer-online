import { describe, expect, it } from 'vitest'
import { paperHtml } from '../../../components/workspace/sections/round/minutes'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'
import type { ClashRun } from '../round-clash/types'
import { textOf } from './minutes'
import { lastTime, projectBlocks, projectMinutes, type NowRead } from './project-minutes'
import { sendT } from './strings'

const tr = (t: string, v?: Record<string, unknown>): string => sendT('es', t, v), d = (id: string, stream: string, label: string, at: string) => ({ id, stream, label, at, fileName: `CASA-${stream || 'A'}.ifc`, total: 0, byRule: {}, checkKey: 'k' })
const p = { id: 'p', name: 'Escuela', client: 'Ayuntamiento', discipline: 'A', deliveries: [d('a1', '', 'v1', '2026-12-01T10:00:00Z'), d('s1', 'S', 'v1', '2026-12-01T10:00:00Z'), d('a2', '', 'v2', '2026-12-15T10:00:00Z')] } as unknown as Project
const PIC = 'data:image/jpeg;base64,AAAA'
const issue = (guid: string, o: object = {}): Issue => ({ guid, projectId: 'p', title: `Asunto ${guid}`, status: 'open', assignee: 'Marta', due: null, created: '2026-12-02', events: [], comments: [], elements: [], viewpoints: [], origin: { deliveryId: 'a1', label: 'v1', rule: 'R' }, ...o }) as unknown as Issue
const read: NowRead = { found: [], round: null, undecided: [] }, now = new Map([['a2', read], ['s1', read]])
const run = (o: object = {}): ClashRun => ({ sides: [{ stream: '', deliveryId: 'a2', label: 'v2' }, { stream: 'S', deliveryId: 's1', label: 'v1' }], total: 3, clashes: [], causes: [], notChecked: [], ...o }) as unknown as ClashRun
const said = (o: Partial<Parameters<typeof projectMinutes>[0]> = {}, people = false): string => textOf(projectBlocks(projectMinutes({ project: p, issues: [], now, run: run(), today: '2026-12-20', ...o }), tr, 'es', { people }), 'es')

describe('the minutes of a whole project', () => {
  it('one line for each model with its version of now, and the issues of each', () => {
    const m = projectMinutes({ project: p, issues: [issue('1'), issue('2', { status: 'closed' }), issue('x', { projectId: 'other' })], now, run: run(), today: '2026-12-20' })
    expect(m.models.map((x) => [x.ref.v, x.open])).toEqual([['v2', 1], ['v1', 0]])
  })
  it('what was closed is counted since the day of the versions before', () => {
    expect(lastTime(p)).toBe('2026-12-01'); const at = (day: string) => ({ status: 'closed', events: [{ at: `${day}T12:00:00Z`, what: 'status' }] })
    const t = said({ issues: [issue('before', at('2026-11-20')), issue('since', at('2026-12-10'))] }); expect(t).toContain('Asunto since'); expect(t).not.toContain('Asunto before')
  })
  it('names go only when it is asked, and what is late is said', () => {
    const l = [issue('1', { due: '2026-12-10' })]; expect(said({ issues: l })).not.toContain('Marta'); expect(said({ issues: l })).toContain('era para el 10 de diciembre')
    expect(said({ issues: l }, true)).toContain('Marta')
  })
  it('says what nobody knows: no search, models that nobody knows to be together, a review that could not be read', () => {
    expect(said({ run: null })).toContain('Nadie ha buscado choques'); expect(said()).toContain('3 choques')
    const blind = said({ run: run({ seats: [{ ok: true, say: 'fits' }, { ok: false, say: 'height' }] }) }); expect(blind).not.toContain('3 choques'); expect(blind).toContain('Fuera de su sitio')
    expect(said({ now: new Map([['a2', read]]) })).toContain('no se ha podido saber'); expect(said({ issues: null })).toContain('No se han podido leer')
    expect(said({ now: new Map([['a2', { ...read, undecided: ['c1', 'c2', 'a|1'] }], ['s1', { ...read, undecided: ['c1', 'c2', 's|1'] }]]) })).toContain('quedan 4 decisiones')
    // One clash is of two models: accepted once, it is one.
    expect(said({ now: new Map([['a2', { ...read, accepted: ['x~y'] }], ['s1', { ...read, accepted: ['x~y', 'x~z'] }]]) })).toContain('2 de ellos están aceptados')
  })
  it('each open thing goes with its picture, and only a picture', () => {
    const l = [issue('1', { viewpoints: [{ guid: 'v' }] }), issue('2', { viewpoints: [{ guid: 'w' }], title: '<b>' })], m = projectMinutes({ project: p, issues: l, now, run: run(), pictures: { v: PIC, w: 'javascript:alert(1)' }, today: '2026-12-20' })
    const h = paperHtml(projectBlocks(m, tr, 'es', { people: false }), 'Escuela', { studio: '', logo: null }, 'es'); expect(h.match(/<img src="data:image/g)).toHaveLength(1); expect(h).not.toContain('javascript'); expect(h).toContain('&lt;b&gt;')
  })
})
