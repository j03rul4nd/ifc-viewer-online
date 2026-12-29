import { describe, expect, it } from 'vitest'
import { recentActivity } from '../projects/activity'
import type { Project } from '../projects/model'
import { HOUSE, PLAIN } from '../round/options-truth'
import { textOf } from './minutes'
import { endLine } from '../projects/lines'
import { asOfOptions } from '../issues/aside-truth'
import type { Figures } from '../projects/lines'
import { moneyIn, optionsBlocks, optionsSaid, saysMoney } from './options-said'
import { projectBlocks, projectMinutes } from './project-minutes'
import { moment, sendT } from './strings'
import { minutesData, minutesText } from './minutes'
import { renamed } from '../projects/lines'
import { removeDelivery } from '../projects/model'
import type { Told } from '../projects/told'
import type { Round } from '../round/types'

const tr = (t: string, v?: Record<string, unknown>): string => sendT('es', t, v), text = (named: boolean, p: Project = HOUSE): string => textOf(optionsBlocks(optionsSaid(p, { as: p.deliveries.find((d) => d.id === 'v3')! }), tr, 'es', named), 'es')
/** The hour is the one of whoever reads: this computer's. */
const WHEN = moment('2026-12-06T10:00:00.000Z', 'es')
describe('what was chosen, in the minutes', () => {
  it('says which one, when, by whom, what else there was, and why; and which one was put away with it', () => {
    const t = text(true)
    expect(t).toContain(`Opción C «two storeys»: elegida el ${WHEN} por Ana. Es la v3. También estaba: Arquitectura · v2`); expect(t).toContain('Opción A «patio»'); expect(t).toContain('Nadie escribió por qué.')
    expect(t).toContain(`Opción B «stairs»: apartada el ${WHEN} por Ana. Por qué: «dear»`)
  })
  it('carries what was compared that day of each solution, also of the ones left out, what each one thought and the work that came out', () => {
    const at = HOUSE.lines!.find((l) => l.id === '~oC')!.end!, id = (label: string): string => HOUSE.deliveries.find((d) => d.label === label)!.id, end = { ...at, figures: [{ of: id('v2'), label: 'v2', problems: 30, clashes: 4 }, { of: id('B1'), label: 'B1', only: 0, both: 30, without: 0, clashes: 4, pieces: 2, cost: 219, currency: 'EUR' }, { of: id('C1'), label: 'C1', only: 2, both: 30, without: 0, clashes: 5, least: true as const }], opinions: [{ who: 'Olga', by: 'Ana', label: 'B1', why: 'más luz', at: at.at }] }
    const p: Project = { ...HOUSE, lines: HOUSE.lines!.map((l) => (l.id === '~oC' ? { ...l, end } : l)) }, list = optionsSaid(p, { as: p.deliveries.find((d) => d.id === 'v3')! }), tasks = [{ of: '', title: 'Redibujar la puerta', who: ['Iván'], due: '2027-01-03' }, { of: 'S', title: 'De otra cosa', who: [], due: '' }]
    const rows = (money?: boolean): string[][] => optionsBlocks(list, tr, 'es', true, money).flatMap((b) => (b.is === 'table' ? [b.head, ...b.rows] : []))
    // By hand: 0 + 30 and 2 + 30; what nobody measured is said, and is not a zero.
    expect(rows()).toEqual([['Solución', 'Problemas', 'Que la v2 no tiene', 'Choques', 'Piezas distintas'], ['v2', '30', '—', '4', '—'], ['Opción B «stairs» · B1', '30', '0', '4', '2'], ['Opción C «two storeys» · C1', '32', '2', 'al menos 5', 'no se sabe']])
    expect(rows(true).map((r) => r[5].replace(/\s/g, ' '))).toEqual(['Coste', '—', '+219 €', 'no se sabe'])
    const t = textOf(optionsBlocks(list, tr, 'es', true, false, tasks), 'es'); expect(t.match(/Lo que se comparó el 6 de diciembre de 2026/gi)).toHaveLength(1)
    expect(t).toContain('Olga (lo apuntó Ana): Opción B «stairs» · B1. Por qué: «más luz»'); expect(t).toContain('Redibujar la puerta · Iván · para el 3 de enero de 2027'); expect(t).not.toContain('De otra cosa')
    // For the client: the figures, and nobody's name.
    const out = textOf(optionsBlocks(list, tr, 'es', false, false, tasks), 'es'); expect(out).toContain('Opción C «two storeys» · C1'); expect(out).not.toMatch(/Olga|Ana|Iván|Redibujar/)
  })
  it('a version deleted afterwards does not change what was decided: each one is called as it was that day', () => {
    // The truth: B chosen over v2, that counted, and C, that was still studied. It became v3; then came v4.
    const chosen = asOfOptions.chosen, a4 = { ...chosen.deliveries.find((d) => d.id === 'a3')!, id: 'a4', label: 'v4', at: '2026-12-22T10:00:00.000Z', from: undefined }, all: Project = { ...chosen, deliveries: [...chosen.deliveries, a4] }
    const said = (p: Project): string => textOf(optionsBlocks(optionsSaid(p), tr, 'es', true), 'es'), without = (p: Project, ...ids: string[]): Project => ({ ...p, deliveries: p.deliveries.filter((d) => !ids.includes(d.id)) }), want = said(all)
    expect(want).toMatch(/Opción B «tuberías»: elegida el 21 de diciembre de 2026, \d\d:00 por Inés\. Es la v3\. También estaba: Arquitectura · v2 y Arquitectura · Opción C\./)
    for (const gone of [['a2'], ['a3'], ['c1'], ['b1'], ['a1', 'a2', 'a3', 'b1', 'c1']]) expect(said(without(all, ...gone)), gone.join()).toBe(want)
    // What was decided before this was written down: by what was compared, or by the one before; and when one is missing in between, nothing is said of it.
    const old = (figures?: Figures[]): Project => ({ ...all, lines: all.lines!.map((l) => { if (!l.end) return l; const { there: _, ...end } = l.end; return { ...l, end: { ...end, ...(figures ? { figures } : {}) } } }) })
    expect(said(old())).toContain('Arquitectura · v2'); expect(said(without(old([{ of: 'a2', label: 'v2', problems: 3 }]), 'a2'))).toMatch(/También estaba: Arquitectura · v2/)
    const hole = said(without(old(), 'a2')); expect(hole).not.toContain('v1'); expect(hole).toContain('También estaba: Arquitectura · Opción C.')
  })
  it('without the names when they do not go', () => expect(text(false)).not.toContain('Ana'))
  it('a version that never was an option has nothing of it, and one that is studied is not told', () => {
    expect(optionsSaid(HOUSE, { as: HOUSE.deliveries[0] })).toEqual([]); expect(optionsSaid(PLAIN)).toEqual([])
    expect(optionsSaid(HOUSE).map((x) => [x.what, x.ref.lines[0].tag])).toEqual([['chosen', 'C'], ['kept', 'B']])
  })
  it('the version it became was deleted: it is still said that it was chosen', () => expect(optionsSaid({ ...HOUSE, deliveries: HOUSE.deliveries.filter((d) => d.id !== 'v3') })[0]).toMatchObject({ what: 'chosen', by: 'Ana', among: expect.anything() }))
  it('and in the report of the whole project, only what is since the last time', () => {
    const report = (p: Project): string => textOf(projectBlocks(projectMinutes({ project: p, issues: [], now: new Map(), run: null, today: '2026-12-20' }), tr, 'es', { people: true }), 'es')
    expect(report(HOUSE)).toContain('QUÉ SE ELIGIÓ'); expect(report(PLAIN)).not.toContain('QUÉ SE ELIGIÓ')
    expect(report({ ...HOUSE, lines: HOUSE.lines!.map((l) => (l.end ? { ...l, end: { ...l.end, at: '2026-12-02T10:00:00.000Z' } } : l)) })).not.toContain('QUÉ SE ELIGIÓ')
  })
  it('the activity says it too, each one in its line', () => {
    const l = recentActivity({ projects: [HOUSE], log: [], issues: [], work: [] }, 20).filter((a) => a.option)
    expect(l.map((a) => [a.kind, a.option!.tag, a.label, a.by, a.to])).toEqual([['option-kept', 'B', '', 'Ana', 'projects/p/options/-'], ['option-chosen', 'C', 'v3', 'Ana', 'projects/p/options/-']])
  })
  it('a reason that says an amount does not reach the client unless it is asked for, and it is not said that nobody wrote one', () => {
    const list = optionsSaid(HOUSE).map((x) => ({ ...x, why: 'Cierra el hueco y cuesta 3.000 € más' })), said = (money?: boolean): string => textOf(optionsBlocks(list, tr, 'es', false, money), 'es')
    expect(said()).not.toMatch(/3\.000|€|Por qué|Nadie/); expect(said(true)).toContain('3.000 €'); expect(moneyIn(list)).toBe(1)
  })
  it('an amount is known by its currency, or by a figure beside what it costs; a measure is not one', () => {
    for (const x of ['son 3000€', '1.200 euros más', 'EUR 500', 'cuesta 800 menos', '費用は500', 'Der Preis steigt um 5 %', '$40']) expect(saysMoney(x), x).toBe(true)
    for (const x of ['Cierra el hueco de 3,20 m', 'Cuesta menos de limpiar', 'Europa 3', '']) expect(saysMoney(x), x).toBe(false)
  })
  it('a decision that was taken back stays in the activity, with who took it back', () => {
    const [p] = endLine([HOUSE], 'p', '~oB', null, '2026-12-08T10:00:00.000Z', 'Marta'), l = recentActivity({ projects: [p], log: [], issues: [], work: [] }, 20).filter((a) => a.option?.tag === 'B')
    expect(l.map((a) => [a.kind, a.by])).toEqual([['option-again', 'Marta'], ['option-kept', 'Ana']])
  })
})

// The truth of each one is written by hand, before looking at what it says.
describe('the minutes are of the day it was decided', () => {
  const at = (d: number, h = 10): string => `2026-12-${d}T${h}:00:00.000Z`, name = (p: Project, id: string, to: string, when = at(23)): Project => ({ ...p, lines: p.lines!.map((l) => (l.id === id ? renamed(l, to, 'Marta', when) : l)) })
  const { chosen } = asOfOptions, without = (p: Project, ...ids: string[]): Project => ids.reduce((q, id) => removeDelivery([q], q.id, id)[0], p)
  // B is chosen on the 22nd with what was compared and thought, and C is called something that day.
  const open: Project = name({ ...chosen, lines: chosen.lines!.map(({ end: _, ...l }) => l), deliveries: chosen.deliveries.filter((d) => d.id !== 'a3') }, 'A~oC', 'Cocina abierta', at(21))
  const a3 = chosen.deliveries.find((d) => d.id === 'a3')!, figures: Figures[] = [{ of: 'a2', label: 'v2', problems: 10 }, { of: 'b1', label: 'B1', option: 'A~oB', total: 30, only: 0, both: 25, without: 0, unknown: 10, pieces: 18, data: 642 }, { of: 'c1', label: 'C1', option: 'A~oC', total: 10, only: 0, both: 10, without: 0, unknown: 0, pieces: 2, data: 0 }]
  const side = { t: 'S', own: '', lines: [], v: 'v1' }, told: Told = { touch: { known: true, rows: [{ what: 'stops', c: 'IFCBEAM', n: 1, side }] }, from: { label: 'v1', told: true }, lacks: { known: true, since: ['v2'], lacks: 2, back: 1, differs: 0, gone: 0, unknown: 0, pieces: [{ n: 'Muro del almacén', c: 'IFCWALL', z: 'Baja', did: 'removed', option: 'lacks' }, { n: 'Puerta 3', c: 'IFCDOOR', did: 'changed', option: 'lacks' }] } }
  const decide = (p: Project, h: number, by: string, stream = 'A~oB'): Project => endLine([{ ...p, deliveries: [...p.deliveries, { ...a3, at: at(22, h) }] }], p.id, stream, { what: 'chosen', at: at(22, h), by, as: 'a3', figures, told, opinions: [{ who: 'Olga', label: 'C1', pick: 'A~oC', why: 'luz', at: at(21) }] })[0]
  const p = decide(open, 10, 'Inés'), said = (q: Project, named = true): string => textOf(optionsBlocks(optionsSaid(q), tr, 'es', named), 'es')

  it('calling something else later, or deleting an option or a version, changes nothing in them', () => {
    const want = said(p)
    expect(want).toContain('Opción C «Cocina abierta»'); expect(want).toContain('Olga: Opción C «Cocina abierta» · C1'); expect(want).not.toContain('son los de hoy')
    const all: Array<[string, Project]> = [['another name', name(name(p, 'A~oC', 'Otra cosa distinta'), 'A~oB', 'Z')], ['no name', name(p, 'A~oC', '')], ['C1 deleted', without(p, 'c1')], ['v2 deleted', without(p, 'a2')], ['all that was before', without(p, 'a1', 'a2', 'b1', 'c1')]]
    for (const [what, q] of all) expect(said(q), what).toBe(want)
  })
  it('what was decided before the names were kept is said with the ones of today, and that they are', () => {
    const old = (q: Project): Project => ({ ...q, lines: q.lines!.map((l) => (l.end ? { ...l, end: { ...l.end, there: (({ names: _, model: __, ...x }) => x)(l.end.there!) } } : l)) })
    expect(said(old(p))).toContain('Los nombres de las opciones son los de hoy: los de aquel día no se guardaron.')
    // Of one that was called something else since, what it was called before is known.
    expect(said(old(name(p, 'A~oC', 'Otra')))).toContain('«Cocina abierta»')
  })
  it('the change of name is a line of the activity, with who and when, and the lines of before keep theirs', () => {
    const l = recentActivity({ projects: [name(p, 'A~oB', 'Otra')], log: [], issues: [], work: [] }, 50).filter((a) => a.option?.tag === 'B')
    expect(l.map((a) => [a.kind, a.at, a.by, a.option!.name, a.label])).toEqual([['option-named', at(23), 'Marta', 'tuberías', 'Otra'], ['option-chosen', at(22), 'Inés', 'tuberías', 'v3']])
  })
  it('what the window warned about is in them: what stops being touched, from which version it was made, and what comes back', () => {
    const t = said(p)
    expect(t).toContain('Lo que se sabía aquel día de Arquitectura · Opción B «tuberías»'); expect(t).toContain('Ya no toca: Vigas (1, Estructura · v1). Por comprobar: que no se apoyaba ahí.'); expect(t).toContain('Se hizo desde la v1.')
    expect(t).toContain('En v2 se quitó esto, y vuelve (1): Muro del almacén, Baja.'); expect(t).toContain('No tiene esto, que cambió en v2 (1): Puerta 3.')
  })
  it('each solution is counted with its own: 30 are 30, and not the 35 that had five of the other', () => {
    const rows = optionsBlocks(optionsSaid(p), tr, 'es', false).flatMap((b) => (b.is === 'table' ? b.rows : []))
    expect(rows.map((r) => [r[1], r[4]])).toEqual([['10', '—'], ['30', '18, y 642 solo en sus datos'], ['10', '2']])
    // Written before they were told apart: 25 are certain, and of the other ten nobody knows whose they are.
    const { total: _, data: __, ...f } = figures[1], old = optionsBlocks(optionsSaid({ ...p, lines: p.lines!.map((l) => (l.end ? { ...l, end: { ...l.end, figures: [figures[0], f] } } : l)) }), tr, 'es', false).flatMap((b) => (b.is === 'table' ? b.rows : []))
    expect(old[1][1]).toBe('al menos 25')
  })
  it('two decisions of one day are told apart: the hour of each one, and the second says which one it takes the place of', () => {
    const back = endLine([without(p, 'a3')], p.id, 'A~oB', null, at(22, 11), 'Inés')[0], q = decide(back, 12, 'Marta', 'A~oC'), of = (x: Project): string => {
      const d = x.deliveries.find((y) => y.id === 'a3')!, round = { v: 1, id: 'a3', projectId: x.id, fromId: 'a2', stream: 'A', at: d.at, items: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: { failure: 'no-file', changes: [], byKind: {}, elements: { before: 0, after: 0 }, notCompared: {} }, proposals: [], quantities: null } as unknown as Round
      return minutesText(minutesData({ project: x, delivery: d, from: x.deliveries.find((y) => y.id === 'a2')!, round, issues: [], clashes: null, withPeople: true, today: '2026-12-22' }), tr, 'es')
    }
    const [one, two] = [of(p), of(q)], h = (n: number): string => moment(at(22, n), 'es')
    expect(one.split('\n').slice(0, 3).join(' ')).toContain(`Decidida el ${h(10)}`); expect(two.split('\n').slice(0, 3).join(' ')).toContain(`Decidida el ${h(12)}`)
    expect(one).not.toContain('Sustituye'); expect(two).toContain(`Sustituye a la decisión del ${h(10)} (Inés).`)
  })
  it('the second version is never called the first one because the first was deleted', () => {
    const d = { ...a3, id: 'x2', label: 'v2', at: at(24), from: undefined, stream: 'E' }, q: Project = { ...p, deliveries: [...p.deliveries, d] }, round = { v: 1, id: 'x2', projectId: q.id, fromId: null, stream: 'E', at: d.at, items: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: { failure: 'first', changes: [], byKind: {}, elements: { before: 0, after: 0 }, notCompared: {} }, proposals: [], quantities: null } as unknown as Round
    const of = (label: string): string => minutesText(minutesData({ project: q, delivery: { ...d, label }, from: null, round, issues: [], clashes: null, today: '2026-12-24' }), tr, 'es')
    expect(of('v2')).toContain('La versión anterior ya no está en el proyecto'); expect(of('v2')).not.toContain('primera versión'); expect(of('v1')).toContain('Es la primera versión')
  })
})
