import { describe, expect, it } from 'vitest'
import { paperHtml } from '../../../components/workspace/sections/round/minutes'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'
import type { ClashRun } from '../round-clash/types'
import { textOf } from './minutes'
import { lastTime, projectBlocks, projectMinutes, type NowRead } from './project-minutes'
import { sendT } from './strings'

const tr = (t: string, v?: Record<string, unknown>): string => sendT('es', t, v), d = (id: string, stream: string, label: string, at: string) => ({ id, stream, label, at, fileName: `CASA-${stream || 'A'}.ifc`, total: 0, byRule: {}, checkKey: 'profile:quality' })
const p = { id: 'p', name: 'Escuela', client: 'Ayuntamiento', discipline: 'A', check: { kind: 'profile', id: 'quality' }, deliveries: [d('a1', '', 'v1', '2026-12-01T10:00:00Z'), d('s1', 'S', 'v1', '2026-12-01T10:00:00Z'), d('a2', '', 'v2', '2026-12-15T10:00:00Z')] } as unknown as Project
const PIC = 'data:image/jpeg;base64,AAAA'
const issue = (guid: string, o: object = {}): Issue => ({ guid, projectId: 'p', title: `Asunto ${guid}`, status: 'open', assignee: 'Marta', due: null, created: '2026-12-02', events: [], comments: [], elements: [], viewpoints: [], origin: { deliveryId: 'a1', label: 'v1', rule: 'R' }, ...o }) as unknown as Issue
const read: NowRead = { found: [], round: null, undecided: [] }, now = new Map([['a2', read], ['s1', read]])
const run = (o: object = {}): ClashRun => ({ sides: [{ stream: '', deliveryId: 'a2', label: 'v2' }, { stream: 'S', deliveryId: 's1', label: 'v1' }], total: 3, clashes: [], causes: [], notChecked: [], ...o }) as unknown as ClashRun
const said = (o: Partial<Parameters<typeof projectMinutes>[0]> = {}, people = false, dates = false): string => textOf(projectBlocks(projectMinutes({ project: p, issues: [], now, run: run(), today: '2026-12-20', ...o }), tr, 'es', { people, ...(dates ? { dates: { goal: '2026-12-31', open: 1, late: 1 } } : {}) }), 'es')

describe('the minutes of a whole project', () => {
  it('one line for each model with its version of now, and the issues of each', () => {
    const m = projectMinutes({ project: p, issues: [issue('1'), issue('2', { status: 'closed' }), issue('x', { projectId: 'other' })], now, run: run(), today: '2026-12-20' })
    expect(m.models.map((x) => [x.ref.v, x.open])).toEqual([['v2', 1], ['v1', 0]])
  })
  it('one of something built counts in its model, without any version saying that it is solved', () => {
    const m = projectMinutes({ project: p, issues: [issue('1', { origin: undefined, model: 'S' }), issue('2', { origin: undefined, model: 'gone' })], now, run: run(), today: '2026-12-20' })
    expect(m.models.map((x) => [x.ref.v, x.open])).toEqual([['v2', 0], ['v1', 1]]); expect(m.open.map((x) => x.models.length)).toEqual([1, 0])
  })
  it('with one model there is no second number of open issues that contradicts the one of the project', () => {
    const one = { ...p, deliveries: p.deliveries.filter((x) => !x.stream) } as Project, t = textOf(projectBlocks(projectMinutes({ project: one, issues: [issue('1', { origin: undefined })], now, run: null, today: '2026-12-20' }), tr, 'es', { people: false }), 'es')
    expect(t).toContain('Abiertas: 1'); expect(t).not.toContain('Incidencias abiertas'); expect(t).not.toContain('de ningún modelo de la tabla')
  })
  it('what was closed is counted since the day of the versions before', () => {
    expect(lastTime(p)).toBe('2026-12-01'); const at = (day: string) => ({ status: 'closed', events: [{ at: `${day}T12:00:00Z`, what: 'status' }] })
    const t = said({ issues: [issue('before', at('2026-11-20')), issue('since', at('2026-12-10'))] }); expect(t).toContain('Asunto since'); expect(t).not.toContain('Asunto before')
  })
  it('what was closed and is still in the model is said, and never as if nothing were left', () => {
    const shut = { status: 'closed', events: [{ at: '2026-12-16T12:00:00Z', what: 'status' }] }, crossed = run({ clashes: [{ a: { g: 'W' }, b: { g: 'P' } }] }), hit = (e: string) => issue('hit', { ...shut, origin: undefined, clash: { cause: 'c', pairs: [`|W~S|${e}`] } })
    const t = said({ issues: [hit('P')], run: crossed }); expect(t).toContain('Asunto hit (sigue en el modelo)'); expect(t).toContain('lo que decía 1 de las cerradas sigue en el modelo'); expect(t).not.toContain('No queda nada abierto')
    // Another pipe: the search does not have that crossing any more.
    expect(said({ issues: [hit('Q')], run: crossed })).toContain('No queda nada abierto')
    // From a rule: closed with no version after the one it was found in, and closed with one that nobody could read.
    expect(said({ issues: [issue('rule', { ...shut, origin: { deliveryId: 'a2', label: 'v2', rule: 'R' } })] })).toContain('Asunto rule (sigue en el modelo)')
    expect(said({ issues: [issue('old', shut)], now: new Map() })).not.toContain('sigue en el modelo')
  })
  it('beside the number of clashes goes what was not looked at', () => {
    const t = said({ run: run({ steel: [{ d: 1, n: 2093 }], noShape: 4, tolerance: 0.005 }) })
    expect(t).toContain('El armado no se ha comprobado: 2093 barras y mallas.'); expect(t).toContain('4 elementos no tienen forma'); expect(t).toContain('menos de 5 mm')
  })
  it('the end and what is late go only when whoever sends it wants', () => {
    const m = projectMinutes({ project: p, issues: [], now, run: run(), today: '2026-12-20' }), text = (dates?: { goal: string; open: number; late: number }) => textOf(projectBlocks(m, tr, 'es', { people: false, dates }), 'es')
    expect(text()).not.toContain('Tiene que acabar'); expect(text({ goal: '2027-01-15', open: 9, late: 3 })).toContain('Tiene que acabar el 15 de enero de 2027. Trabajo abierto: 9. Va tarde: 3.')
  })
  it('names go only when it is asked, and what is late is said', () => {
    const l = [issue('1', { due: '2026-12-10' })]; expect(said({ issues: l })).not.toContain('Marta'); expect(said({ issues: l }, false, true)).toContain('era para el 10 de diciembre'); expect(said({ issues: l }, false, true)).toContain('fuera de plazo'); for (const no of ['10 de diciembre', 'fuera de plazo']) expect(said({ issues: l })).not.toContain(no)
    expect(said({ issues: l }, true)).toContain('Marta')
  })
  it('says what nobody knows: no search, models that nobody knows to be together, a review that could not be read', () => {
    expect(said({ run: null })).toContain('No consta ninguna búsqueda'); expect(said()).toContain('3 choques')
    const blind = said({ run: run({ seats: [{ ok: true, say: 'fits' }, { ok: false, say: 'height' }] }) }); expect(blind).not.toContain('3 choques'); expect(blind).toContain('Fuera de su sitio')
    expect(said({ now: new Map([['a2', read]]) })).toContain('no se ha podido saber'); expect(said({ issues: null })).toContain('No se han podido leer')
    expect(said({ now: new Map([['a2', { ...read, undecided: ['c1', 'c2', 'a|1'] }], ['s1', { ...read, undecided: ['c1', 'c2', 's|1'] }]]) })).toContain('Quedan por mirar 4 avisos de la revisión de los modelos')
    // With decisions left, nothing says that all is done; and what nobody has confirmed is counted, and said to be so.
    const left = said({ now: new Map([['a2', { ...read, undecided: ['c1'] }]]), issues: [issue('1', { status: 'closed' })] }); expect(left).not.toContain('No queda nada abierto'); expect(left).toContain('quedan decisiones en la revisión')
    expect(said({ run: run({ seats: [{ ok: true, say: 'fits' }, { ok: false, say: 'unknown' }] }) })).toContain('hay 3, por confirmar')
    // One clash is of two models: accepted once, it is one.
    expect(said({ now: new Map([['a2', { ...read, accepted: ['x~y'] }], ['s1', { ...read, accepted: ['x~y', 'x~z'] }]]) })).toContain('2 de ellos están aceptados')
  })
  it('each open thing goes with its picture, and only a picture', () => {
    const l = [issue('1', { viewpoints: [{ guid: 'v' }] }), issue('2', { viewpoints: [{ guid: 'w' }], title: '<b>' })], m = projectMinutes({ project: p, issues: l, now, run: run(), pictures: { v: PIC, w: 'javascript:alert(1)' }, today: '2026-12-20' })
    const h = paperHtml(projectBlocks(m, tr, 'es', { people: false }), 'Escuela', { studio: '', logo: null }, 'es'); expect(h.match(/<img src="data:image/g)).toHaveLength(1); expect(h).not.toContain('javascript'); expect(h).toContain('&lt;b&gt;')
  })
})

describe('what the version page knows, the minutes know', () => {
  const clash = (guid: string) => issue(guid, { origin: undefined, due: '2026-12-10', clash: { cause: 'c', pairs: ['|a~S|b', '|a~S|c'], versions: { '': 'a2', S: 's1' } } })
  const round = { id: 'a2', proposals: [{ guid: 'gone', clash: { with: { '': 'a2', S: 's1' } }, suggest: 'none', left: 0, gone: 2, unknown: 0, of: 2 }, { guid: 'done', clash: { with: { '': 'a2', S: 's1' } }, suggest: 'resolve', left: 0, gone: 0, unknown: 0, of: 2 }], still: [{ guid: 'some', with: { '': 'a2', S: 's1' }, left: 1, of: 6 }] } as never
  const with_ = new Map([['a2', { ...read, round }], ['s1', read]])

  it('of a clash too: how many are left, that it is not found any more, or that its elements are gone', () => {
    const t = said({ now: with_, issues: ['some', 'gone', 'done'].map(clash) })
    expect(t).toMatch(/Asunto some.*queda 1 de 6|Asunto some[\s\S]*1 de 6/); expect(t).toMatch(/sus elementos ya no están/); expect(t).toContain('1 de ellas ya no se encuentra en la última versión')
  })
  it('one of two models counts in both, and it is said; with one model each there is nothing to say', () => {
    expect(said({ issues: [clash('x')] })).toContain('Una incidencia entre dos modelos cuenta en los dos.'); expect(said({ issues: [issue('1')] })).not.toContain('cuenta en los dos')
  })
  it('without the result of the search, it does not say that nobody looked when an issue came out of it', () => {
    const t = said({ run: null, issues: [clash('x')] }); expect(t).toContain('Se buscaron choques con estas versiones'); expect(t).not.toContain('No consta')
  })
})

it('tasks that are open are counted, also when there is no issue', () => {
  const t = (n?: number): string => textOf(projectBlocks(projectMinutes({ project: p, issues: [], now, run: run(), today: '2026-12-20' }), tr, 'es', { people: false, openTasks: n }), 'es')
  expect(t(20)).toContain('Tareas aún abiertas hoy: 20.'); expect(t(0)).not.toContain('Tareas aún'); expect(t()).not.toContain('Tareas aún')
})
