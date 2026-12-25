// @vitest-environment node
// What a round, and the Issues page, said that was not so. Small files whose
// truth is known, through the real engines: a hole that moves, a building that
// goes to another town, a storey that disappears, an empty field filled in by one
// person while others are left empty. (tests/fixtures/round-truth)
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkAgainst, fromRule, newIssue, type Issue } from '../issues/model'
import { emptyProperty } from '../projects/model'
import { lookOver } from '../decide/review'
import { caseOf } from '../decide/truth/cases'
import { ifcOf } from '../decide/truth/ifc'
import { gather } from '../round-send/gather'
import { sheetOf } from '../round-send/link'
import { messageParts, messageText } from '../round-send/message'
import { minutesData, minutesText } from '../round-send/minutes'
import { parcels } from '../round-send/send'
import { trFor } from '../round-send/strings'
import { clearDbs, installBrowser, storage } from './test-kit'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Mods = typeof import('./prepare') & typeof import('./store') & typeof import('../projects/store') & typeof import('../issues/store')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./prepare'), ...await import('./store'), ...await import('../projects/store'), ...await import('../issues/store') } as Mods
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear() })

const read = (f: string): string => readFileSync(join(process.cwd(), 'tests/fixtures/round-truth', `${f}.ifc`), 'latin1')
/** Every identifier made again, as some programs do on every export. */
const newIds = (t: string): string => { let n = 0; return t.replace(/(=IFC(?!PROJECT\()\w+\(')([0-9A-Za-z_$]{22})(')/g, (_, a: string, __, c: string) => `${a}1ZzRonda${String(n++).padStart(14, '0')}${c}`) }
let at = 0
const bring = async (t: string, name: string, projectId?: string) => {
  const opened = await m.openFile(new File([Buffer.from(t.replace(/2026-1[12]-\d\dT/, `2026-12-${String(++at % 28 + 1).padStart(2, '0')}T`), 'latin1')], name))
  const r = await m.prepareRound({ opened, to: projectId ? { projectId, stream: '' } : { newProject: { name: 'Casa', check: { kind: 'profile', id: 'quality' } } }, by: 'me', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
  return { ...r, project: m.loadProjects().find((p) => p.id === r.projectId)! }
}
type Brought = Awaited<ReturnType<typeof bring>>
/** The issue the review makes: with every element of an empty field, when `ids` are given. */
const give = async (v: Brought, rule: string, ids?: readonly string[], only: (m: string) => boolean = () => true): Promise<Issue> => {
  const found = ((await m.getFindings(v.delivery.id)) ?? []).filter((f) => f.r === rule && only(f.m)), base = fromRule(v.project, v.delivery, rule, found)
  const i = newIssue({ title: 'x', assignee: 'Marta', ...base, ...(ids ? { elements: ids.map((g) => ({ g })), origin: { ...base.origin, all: true as const } } : {}) }, 1, 'me', v.delivery.at)!
  await m.changeIssues((l) => ({ issues: [...l, i] }))
  return i
}
const says = async (i: Issue, v: Brought) => checkAgainst(i, v.project, await m.getFindings(v.delivery.id), v.round)
/** What leaves the browser: the message, the sheet of the link and the minutes. */
const sent = async (v: Brought, issues: Issue[] = []) => {
  const { project, delivery, round } = v, tr = trFor('es'), known = await gather(project, issues, round), [x] = parcels({ project, round, issues, today: '2026-12-24' })
  return {
    text: x ? messageText(messageParts(x, { project, delivery, known, today: '2026-12-24' }), tr, 'es') : '', item: x && sheetOf(x, { project, delivery, by: 'Joel', round, known, lang: 'es', tr }).items[0],
    minutes: minutesText(minutesData({ project, delivery, from: project.deliveries.find((d) => d.id === round.fromId) ?? null, round, issues, clashes: null, found: await m.getFindings(delivery.id) }), tr, 'es'),
  }
}

describe('the model', () => {
  it('a hole that moves inside its slab, by 50 m or by 1: the slab changed', async () => {
    const a = read('hole'), one = await bring(a, 'casa_v1.ifc')
    for (const [k, x] of ['60.', '59.'].entries()) {
      const r = await bring(a.replace('#900=IFCCARTESIANPOINT((10.,10.,-0.1))', `#900=IFCCARTESIANPOINT((${x},10.,-0.1))`), `casa_v${k + 2}.ifc`, one.projectId)
      expect([x, r.round.model.byKind]).toEqual([x, { reshaped: 1, unchanged: expect.any(Number) }])
      expect(r.round.model.changes).toMatchObject([{ kind: 'reshaped', el: { c: expect.stringMatching(/slab/i) } }])
      expect(r.round.model.changes[0].delta?.sizeAfter).toBeUndefined()
    }
  }, 60_000)
  it('the same file again, or only exported again, says nothing of the kind', async () => {
    const a = read('hole'), one = await bring(a, 'casa_v1.ifc'), two = await bring(`${a}\n`, 'casa_v2.ifc', one.projectId), three = await bring(newIds(a), 'casa_v3.ifc', one.projectId)
    for (const r of [two, three]) expect([r.round.model.byKind.reshaped ?? 0, r.round.model.place]).toEqual([0, undefined])
  }, 60_000)
  it('a room that gets smaller, and a wall deleted with its opening: two changes, and every room can be measured', async () => {
    const t = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F8/a/BCN-IVO-ZZ-XX-M3-A-0001.ifc'), 'latin1'), hole = /^#\d+=IFCRELVOIDSELEMENT\([^#]*#(\d+),#\d+\);$/m.exec(t)!
    const room = /^#\d+=IFCSPACE\('([^']+)',[^#]*#\d+,#(\d+),/m.exec(t)!, line = (n: string): string => new RegExp(`^#${n}=.*$`, 'm').exec(t)![0]
    const solid = /#(\d+)\)\);$/.exec(line(/\(#(\d+)/.exec(line(room[2]))![1]))![1], was = line(solid), now = was.replace(/,([\d.]+)\);$/, (_, h: string) => `,${Number(h) * 0.8});`)
    const b = t.replace(was, now).split('\n').filter((l) => l !== hole[0] && !l.startsWith(`#${hole[1]}=`)).join('\n').replace(new RegExp(`,#${hole[1]}(?=[,)])|(?<=\\()#${hole[1]},`, 'g'), '')
    const one = await bring(t, 'a_v1.ifc'), { round: { model: m } } = await bring(b, 'a_v2.ifc', one.projectId)
    expect([was === now, m.byKind.reshaped, m.byKind.removed, m.byKind.relations_changed ?? 0]).toEqual([false, 1, 1, 0])
    expect(m.changes.find((c) => c.kind === 'reshaped')?.el).toMatchObject({ g: room[1], c: 'IFCSPACE' })
    expect(m.changes.find((c) => c.kind === 'removed')?.el.c).toMatch(/^IFCWALL/)
  }, 60_000)
  it('a storey with another name is one change; what goes to another storey at the same time is another', async () => {
    const t = read('hole'), floor = /^#(\d+)=IFCBUILDINGSTOREY\('[^']+',#\d+,'([^']*)'/m.exec(t)!, one = await bring(t, 'casa_v1.ifc')
    const named = t.replace(floor[0], floor[0].replace(`'${floor[2]}'`, "'Planta de acceso'")), two = await bring(named, 'casa_v2.ifc', one.projectId)
    expect([named === t, two.round.model.byKind]).toEqual([false, { properties_changed: 1, unchanged: expect.any(Number) }])
    const held = new RegExp(`^(#\\d+=IFCRELCONTAINEDINSPATIALSTRUCTURE\\([^(]*\\()#\\d+,(.*,#${floor[1]}\\);)$`, 'm'), less = named.replace(held, '$1$2'), three = await bring(less, 'casa_v3.ifc', (await bring(t, 'otra_v1.ifc')).projectId)
    expect([less === named, Object.entries(three.round.model.byKind).filter(([k]) => k !== 'unchanged').reduce((n, [, x]) => n + x, 0)]).toEqual([false, 2])
  }, 60_000)
  it('in metres what was in millimetres: nothing changed', async () => {
    const [, mm, m] = [null, ...caseOf('milimetros-y-metros').models.filter((x) => /-S-/.test(x.file)).map(ifcOf)]
    const one = await bring(mm!, 'a_v1.ifc'), two = await bring(m!, 'a_v2.ifc', one.projectId)
    expect([two.round.model.byKind, two.round.model.notCompared.meshOnly]).toEqual([{ unchanged: two.round.model.byKind.unchanged }, 0])
  }, 60_000)
  it('900 elements lose something: the ones that lose their type are among them', async () => {
    const s = caseOf('nada-y-todo').models.filter((x) => /-S-/.test(x.file)).map(ifcOf), two = await bring(s[1], 'a_v2.ifc'), three = await bring(s[2], 'a_v3.ifc', two.projectId), k = three.round.model.byKind
    expect((k.type_changed ?? 0) + (k.properties_changed ?? 0)).toBe(900)
  }, 60_000)
  it('from Madrid to Barcelona is not "nothing changed"', async () => {
    const a = read('place'), one = await bring(a, 'casa_v1.ifc'), two = await bring(a.replace('(40,25,0),(-3,-41,0)', '(41,23,0),(2,10,0)'), 'casa_v2.ifc', one.projectId)
    expect(two.round.model.place).toBe(true)
    const { minutes } = await sent(two)
    expect(minutes).toContain('El archivo dice otro lugar en el mapa que antes.'); expect(minutes).not.toContain('No ha cambiado nada')
  }, 60_000)
})

describe('"fixed" is only said when it is known', () => {
  const NAMES = 'RULE_DUPLICATE_NAME'
  it('two with one name whose storey disappeared: nobody looked', async () => {
    const a = read('storey'), one = await bring(a, 'casa_v1.ifc'), i = await give(one, NAMES)
    expect(i.elements.length).toBeGreaterThan(0)
    const two = await bring(a.split('\n').filter((l) => !/IFCRELCONTAINEDINSPATIALSTRUCTURE/.test(l)).join('\n'), 'casa_v2.ifc', one.projectId)
    expect(two.round.items.filter((x) => x.rule === NAMES).map((x) => [x.state, x.why])).toEqual(i.elements.map(() => ['unknown', 'not-asked']))
    expect(two.round.proposals).toMatchObject([{ suggest: 'ask' }])
    expect(await says(i, two)).toEqual({ state: 'unknown', label: 'v2' })
    const out = await sent(two, [i])
    expect([out.item!.fixed, out.item!.gone]).toEqual([undefined, undefined]); for (const t of [out.text, out.minutes]) expect(t).not.toMatch(/ya no (aparece|están)/)
  }, 60_000)
  it('with other identifiers, the problem is still there, and with its elements deleted it is not "fixed"', async () => {
    const a = read('storey'), one = await bring(a, 'casa_v1.ifc'), i = await give(one, NAMES), two = await bring(newIds(a), 'casa_v2.ifc', one.projectId)
    expect(await says(i, two)).toMatchObject({ state: 'still', left: i.elements.length, of: i.elements.length })
    // What the list alone says, as before La Ronda: the old identifiers are not in it.
    expect(checkAgainst(i, two.project, await m.getFindings(two.delivery.id))).toMatchObject({ state: 'fixed' })
    const gone = i.elements.reduce((t, e) => { const step = new RegExp(`#(\\d+)=IFC\\w+\\('${e.g.replace(/\$/g, '\\$')}'`).exec(t)![1]; return t.split('\n').filter((l) => !l.startsWith(`#${step}=`)).map((l) => (/=IFCREL/.test(l) ? l.replace(new RegExp(`,#${step}(?=[,)])`), '').replace(new RegExp(`\\(#${step},`), '(') : l)).join('\n') }, a)
    const other = await bring(a, 'torre_v1.ifc'), j = await give(other, NAMES), last = await bring(gone, 'torre_v2.ifc', other.projectId)
    expect(await says(j, last)).toEqual({ state: 'gone', label: 'v2' })
    const still = await sent(two, [i]), lost = await sent(last, [j])
    expect([still.item!.fixed, still.item!.gone, still.item!.els.length]).toEqual([undefined, undefined, i.elements.length]); for (const t of [still.text, still.minutes]) expect(t).not.toMatch(/ya no (aparece|están)/)
    expect([lost.item!.fixed, lost.item!.gone, lost.item!.els]).toEqual([undefined, 'v2', []]); for (const t of [lost.text, lost.minutes]) { expect(t).toContain('sus elementos ya no están en la v2'); expect(t).not.toContain('ya no aparece') }
  }, 60_000)
})

describe('an empty field that one person fills in while others are left empty', () => {
  const EMPTY = 'RULE_EMPTY_PROPERTY_VALUE'
  const go = async (all: boolean) => {
    const one = await bring(read('field-a'), 'casa_v1.ifc'), was = one.round.items.find((x) => x.rule === EMPTY && /Zona/.test(emptyProperty(x)))!
    expect(was.ids).toHaveLength(10)
    const i = { ...await give(one, EMPTY, all ? was.ids : undefined, (t) => /Zona/.test(t)) }
    const said: Issue = { ...i, said: [{ id: 's', at: '2026-12-20T00:00:00Z', by: 'Marta', what: 'done', label: 'v1', deliveryId: one.delivery.id }] } as Issue
    await m.changeIssues((l) => ({ issues: l.map((x) => (x.guid === i.guid ? said : x)) }))
    const two = await bring(read('field-b'), 'casa_v2.ifc', one.projectId)
    return { one, two, i: said, now: lookOver({ project: two.project, delivery: two.delivery, round: two.round, issues: [said], decisions: [], today: '2026-12-24' } as unknown as Parameters<typeof lookOver>[0]) }
  }
  for (const all of [true, false]) it(`${all ? 'with all of them written in the issue' : 'with one as an example'}: hers are done, and the 4 new ones are asked about`, async () => {
    const { two, i, now } = await go(all)
    expect(two.round.proposals).toMatchObject([{ guid: i.guid, suggest: 'resolve' }])
    expect(await says(i, two)).toMatchObject({ state: 'fixed' })
    expect(now.checked.still).toEqual([])
    expect(now.items.map((x) => [x.about, x.group])).toContainEqual(['issue', 'close'])
    expect(now.items.find((x) => x.about === 'problems' && x.rule === EMPTY)?.prints).toMatchObject([{ count: 4 }])
    // The 4 of somebody else are not told to her.
    const out = await sent(two, [i])
    expect([out.item!.fixed, out.item!.els, out.item!.sum]).toEqual(['v2', [], undefined]); for (const t of [out.text, out.minutes]) expect(t).toContain('ya no aparece en la v2')
  }, 60_000)
  it('and the version after still knows whose they were', async () => {
    const { one, i } = await go(true), three = await bring(read('field-b').replace('IFCLABEL(\'Norte\')', 'IFCLABEL(\'Sur\')'), 'casa_v3.ifc', one.projectId)
    expect(three.round.proposals).toMatchObject([{ guid: i.guid, suggest: 'resolve', left: 0, of: 10 }])
  }, 60_000)
  it('half of hers filled in: 5 of 10 are left', async () => {
    const one = await bring(read('field-a'), 'casa_v1.ifc'), was = one.round.items.find((x) => x.rule === EMPTY && /Zona/.test(emptyProperty(x)))!, i = await give(one, EMPTY, was.ids, (t) => /Zona/.test(t))
    let n = 0
    const two = await bring(read('field-a').replace(/IFCPROPERTYSINGLEVALUE\('Zona',\$,\$,\$\)/g, (x) => (n++ < 5 ? "IFCPROPERTYSINGLEVALUE('Zona',$,IFCLABEL('Norte'),$)" : x)), 'casa_v2.ifc', one.projectId)
    expect(two.round.proposals).toEqual([])
    expect(await says(i, two)).toEqual({ state: 'still', label: 'v2', left: 5, of: 10 })
    // Elements, not fields, and hers by their own names: they are not examples.
    const out = await sent(two, [i])
    expect([out.item!.left, out.item!.sum?.map((x) => x[1]), out.item!.els.length, out.item!.every]).toEqual([[5, 10, 'v2'], [5], 5, true]); for (const t of [out.text, out.minutes]) expect(t).toContain('quedan 5 de 10 en la v2')
  }, 60_000)
})
