// @vitest-environment node
// A list that names one element of 222 says so, everywhere it goes. If it did
// not, a person would fix three, say "done" and be right by what they were told.
import { describe, expect, it } from 'vitest'
import type { Decision } from '../decide/types'
import { printOf } from '../decide/print'
import { fromRule, newIssue, type Issue } from '../issues/model'
import { createProject, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { emptyModel } from '../round/elements'
import type { Round, RoundItem } from '../round/types'
import { acceptedIn } from './accepted'
import { sampleOf, sampleText } from './examples'
import type { Known } from './known'
import { asTold } from './left'
import { packSheet, sheetOf } from './link'
import { openSheet } from './link-open'
import { messageParts, messageText } from './message'
import { minutesData, minutesText } from './minutes'
import { parcels } from './send'
import { LANGS, trFor } from './strings'

const EMPTY = 'RULE_EMPTY_PROPERTY_VALUE', g = (n: number): string => `1AbCdEfGhIjKlMnO${String(n).padStart(6, '0')}`, es = trFor('es')
const empty = (prop: string, n: number, at: number): StoredIssue => ({ r: EMPTY, s: 'warning', g: g(at), c: 'IfcWall', n: n > 1 ? `(${n} elements)` : 'Muro', m: `Property "${prop}" in Pset "Pset_Obra" has an empty or null value${n > 1 ? ` (${n} elements)` : ''}.` })
const FOUR = [empty('Fase', 222, 1), empty('Zona', 222, 1), empty('Lote', 21, 2), empty('Nota', 2, 3)]
const REST: StoredIssue = { r: EMPTY, s: 'info', g: null, c: 'IfcProject', n: '(model)', m: '46 more distinct empty property fields found — showing first 50.' }
const del = (id: string, day: string, found: readonly StoredIssue[], o: Partial<Delivery> = {}): Delivery => ({ id, label: id, at: `2026-12-${day}T10:00:00.000Z`, fileName: `${id}.ifc`, size: 1, sha256: id, score: 80, total: found.length, errors: 0, warnings: 0, byRule: Object.fromEntries([...new Set(found.map((f) => f.r))].map((r) => [r, found.filter((f) => f.r === r).length])), newIssues: 0, fixedIssues: 0, checkKey: 'k', ...o })
const project = (...deliveries: Delivery[]): Project => ({ ...createProject([], { name: 'Casa Ivo', client: '', check: { kind: 'profile', id: 'quality' } })[1]!, id: 'p', deliveries })
const make = (p: Project, d: Delivery, rule: string, found: readonly StoredIssue[]): Issue => newIssue({ title: '4 datos están vacíos', auto: true, assignee: 'Marta', ...fromRule(p, d, rule, found) }, 4, 'me', d.at)!
const known = (delivery: Delivery, findings: readonly StoredIssue[] | null): Known => ({ models: new Map([['', { delivery, app: 'revit', els: new Map(), round: null, findings }]]), asks: new Map() }) as unknown as Known
const round = (d: Delivery, from: Delivery | null, items: RoundItem[]): Round => ({ v: 1, id: d.id, projectId: 'p', fromId: from?.id ?? null, stream: '', at: d.at, items, counts: { new: items.length, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: emptyModel(from ? null : 'first'), proposals: [], quantities: null, timings: { total: 0 } }) as Round
const item = (f: StoredIssue, n: number): RoundItem => ({ id: f.m, state: 'new', rule: f.r, severity: 'warning', el: f.g ? { g: f.g, n: '', c: f.c } : null, m: f.m, count: { before: null, after: n } })

const v1 = del('v1', '01', FOUR), P = project(v1), I = make(P, v1, EMPTY, FOUR)
const out = (p: Project, i: Issue, d: Delivery, found: readonly StoredIssue[] | null) => { const r = round(d, p.deliveries[p.deliveries.length - 2] ?? null, []), [x] = parcels({ project: p, round: r, issues: [i], today: '2026-12-22' }), k = known(d, found); return { sheet: sheetOf(x, { project: p, delivery: d, by: 'Joel', round: r, known: k }), text: messageText(messageParts(x, { project: p, delivery: d, known: k }), es, 'es') } }

describe('four pieces of data, empty in hundreds of elements', () => {
  it('the link says in how many each one is', () => {
    const [i] = out(P, I, v1, FOUR).sheet.items
    expect(i.sum).toEqual([['Pset_Obra.Fase', 222], ['Pset_Obra.Zona', 222], ['Pset_Obra.Lote', 21], ['Pset_Obra.Nota', 2]])
    expect(i.els).toHaveLength(3)
  })
  it('the message too', () => { expect(out(P, I, v1, FOUR).text).toContain('Sin rellenar en la v1: Pset_Obra.Fase en 222 elementos, Pset_Obra.Zona en 222 elementos, Pset_Obra.Lote en 21 elementos, Pset_Obra.Nota en 2 elementos.') })
  it('and a file for another program', () => { expect(asTold(I, null, es, 'es', sampleOf(I, v1, FOUR)).description).toContain('Pset_Obra.Nota en 2 elementos') })
  it('the minutes say in how many elements, without the name a program gives to each, and apart of the ones that were accepted', () => {
    const items = FOUR.map((f, k) => item(f, [222, 222, 21, 2][k])), r = round(v1, null, items)
    const say = (accepted: ReturnType<typeof acceptedIn>): string => minutesText(minutesData({ project: P, delivery: v1, from: null, round: r, issues: [], clashes: null, accepted }), es, 'es')
    expect(say([])).toContain('- Datos sin rellenar: Encontrados 4\nCada dato sin rellenar se cuenta una vez. El que más falta, falta en 222 elementos.')
    const yes: Decision = { v: 1, id: 'l', projectId: 'p', stream: '', deliveryId: 'v1', label: 'v1', at: '2026-12-24T10:00:00.000Z', by: 'Ana', what: 'accept', why: 'x', prints: [printOf(items[0])] }
    const t = say(acceptedIn({ round: r, run: null, log: [yes], ctx: { rename: (x) => x, today: '2026-12-24', deliveryId: 'v1', stream: '', after: () => false } }))
    expect(t).toContain('- Datos sin rellenar: Encontrados 3 · Aceptados 1'); expect(t).not.toContain('Pset')
  })
  it('of now: with the numbers and the examples of the newest version, and without what was filled in', () => {
    const now = [empty('Fase', 7, 9), empty('Nota', 1, 3)], v2 = del('v2', '10', now), p = project(v1, v2), [i] = out(p, I, v2, now).sheet.items
    expect([i.sum, i.els.map((e) => e[3]), i.left]).toEqual([[['Pset_Obra.Fase', 7], ['Pset_Obra.Nota', 1]], [g(9), g(3)], [2, 4, 'v2']])
  })
  it('what nobody here can count is said to be so', () => {
    expect(sampleOf(I, v1, null)!.fields.map(([, n]) => n)).toEqual([0, 0, 0, 0])
    expect(sampleOf(I, { ...v1, checkKey: 'other' }, FOUR)!.fields[0][1]).toBe(0)
    // A check that names the first ones only has not said that the others are filled.
    const cut = sampleOf(I, v1, [FOUR[0], REST])!
    expect(Object.fromEntries(cut.fields)).toMatchObject({ 'Pset_Obra.Fase': 222, 'Pset_Obra.Lote': 0 })
  })
  it('the ones the check did not name are counted', () => {
    const all = [...FOUR, REST], v = del('v1', '01', all), i = make(project(v), v, EMPTY, all)
    expect([out(project(v), i, v, all).sheet.items[0].also, sampleText(sampleOf(i, v, all), es, 'es')[0]]).toEqual([46, expect.stringContaining('y 46 más')])
  })
  it('it is never what is left out to make the link fit', async () => {
    const big = { ...out(P, I, v1, FOUR).sheet }, [one] = big.items
    const back = (await openSheet(await packSheet({ ...big, items: Array.from({ length: 150 }, (_, k) => ({ ...one, n: k + 1, title: `${Math.sin(k)}`, text: `${Math.cos(k)}`.repeat(20) })) })))!
    expect(back.cut?.how ?? back.more).toBeTruthy()
    for (const i of back.items) { expect(i.sum![0]).toEqual(['Pset_Obra.Fase', 222]); expect(i.sum!.length + (i.also ?? 0)).toBe(4) }
  })
  it('in the ten languages, without a hole', () => {
    const s = { label: 'v1', fields: [['A.B', 222], ['C.D', 1], ['E.F', 0]] as Array<[string, number]>, more: 3, els: [], part: { n: 10, of: 20 }, whole: 45 }
    for (const l of ['en', ...LANGS]) { const t = sampleText(s, trFor(l), l).join(' '); expect([l, /222/.test(t), /45/.test(t), /20/.test(t), /\{|undefined/.test(t)]).toEqual([l, true, true, true, false]) }
  })
})

describe('other lists that are not all there is', () => {
  const named = (n: number, r: string): StoredIssue[] => Array.from({ length: n }, (_, k) => ({ r, s: 'error', g: g(k), c: 'IfcWall', n: 'x', m: 'm' }))
  const of = (rule: string, found: StoredIssue[], o: Partial<Delivery> = {}) => { const d = del('v1', '01', found, o), p = project(d); return sampleOf(make(p, d, rule, found), d, found) }
  it('a list that names them all says nothing more', () => { expect(of('RULE_EMPTY_NAME', named(5, 'RULE_EMPTY_NAME'))).toBeNull() })
  it('one that was kept in part, and a check that stops at a number', () => {
    expect(of('RULE_EMPTY_NAME', named(5, 'RULE_EMPTY_NAME'), { byRule: { RULE_EMPTY_NAME: 9 } })!.part).toEqual({ n: 5, of: 9 })
    expect(of('RULE_ELEMENT_CLASH', named(100, 'RULE_ELEMENT_CLASH'))!.part).toEqual({ n: 100, of: 0 })
  })
  it('one line for the whole model', () => {
    const r = 'RULE_MEP_SYSTEM_MISSING', f: StoredIssue = { r, s: 'warning', g: null, c: 'IfcProject', n: '(model)', m: 'The model has 45 distribution elements (pipes, ducts, fittings…) but no IfcSystem' }
    expect(of(r, [f])!.whole).toBe(45)
  })
})
