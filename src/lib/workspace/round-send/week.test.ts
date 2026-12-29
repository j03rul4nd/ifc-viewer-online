import { describe, expect, it } from 'vitest'
import { paperHtml } from '../../../components/workspace/sections/round/minutes'
import { between, type Between } from '../memory/between'
import { dayN, ISSUES, made, PROJECT } from '../memory/made'
import type { Shot } from '../memory/shots'
import type { BuiltThen } from '../round-built/check'
import type { Round } from '../round/types'
import { textOf } from './minutes'
import { sendT } from './strings'
import { builtInWeek, builtSentences, builtToday, movedOn, otherThings, struckIn, weekBlocks, weekSaid, withEdits, type BuiltWeek, type WeekIn } from './week'

const tr = (t: string, v?: Record<string, unknown>): string => sendT('es', t, v)
const base = made('Europe/Lisbon'), week = between(base, dayN(3), dayN(9))
const floors = (names: Record<string, string[]>): BuiltThen['floors'] => Object.entries(names).map(([name, gs]) => { const pieces = gs.map((g) => ({ g, ids: [g], n: g, c: 'IFCWALL' })); return { name, kinds: [{ c: 'IFCWALL', pieces }], pieces } })
const then = (b: Between, f: BuiltThen['floors'] = floors({ 'Level 1': ['g1', 'g2'], 'Level 2': ['g3', 'g4'] })): BuiltThen[] => [{ stream: 'A', d: PROJECT.deliveries.find((d) => d.id === 'A-v2')!, floors: f, of: b.after.built?.of ?? new Map(), lost: 0 }]
const round = (byKind: object, counts: object, model: object = {}): Round => ({ model: { failure: null, byKind, changes: [], ...model }, counts: { new: 0, fixed: 0, ...counts } }) as unknown as Round
const input = (o: Partial<WeekIn> = {}): WeekIn => ({ project: PROJECT, b: week, rounds: new Map(), built: builtInWeek((o.b ?? week).built, then(o.b ?? week)), shots: [], ...o })
const text = (o: Partial<WeekIn> = {}, people = false): string => { const i = input(o); return textOf(weekBlocks({ project: 'Casa', client: '', from: i.b.from, to: i.b.to }, weekSaid(i, tr, 'es', people), tr, 'es'), 'es') }

describe('the week of the made project, from day 3 to day 9, by hand', () => {
  it('every number is of those days', () => {
    expect(text({ rounds: new Map([['A-v2', round({ added: 2, moved: 1 }, { new: 3, fixed: 1 })]]) })).toBe(`Informe de Casa
Del 23 de marzo de 2026 al 29 de marzo de 2026

QUÉ SE HA CONSTRUIDO
Hay 1 pieza a medias: g3.
En estos días alguien ha dicho que 1 pieza no está hecha: g1.
Se había dado por hecho y todavía no lo está: g1.
Se ha apuntado que algunas piezas ya se habían hecho en días anteriores.

VERSIONES QUE HAN LLEGADO
- Estructura · v3 (29 de marzo): aquí no se sabe qué ha cambiado
- Climatización · v1 (25 de marzo)
- Arquitectura · v2 (25 de marzo): 2 elementos nuevos y 1 elemento movido; 3 problemas nuevos; 1 problema arreglado

INCIDENCIAS
Se ha traído 1 incidencia que se abrió en días anteriores.

QUÉ ESTÁ PENDIENTE
Al final de estos días hay 2 incidencias abiertas.
- Issue 1 (nueva)
- Issue 2
`)
  })
  it('a job without a model tells the tasks that ended, and who did them only when it is asked', () => {
    const b = { ...week, versions: [], issues: null, late: [], gaps: [], unread: [], built: [] } as unknown as Between, tasks = [{ key: 't1', title: 'Cambiar la caldera', who: ['Paco', 'Luis'] }]
    expect(text({ b, built: [], tasks })).toContain('TAREAS TERMINADAS: 1\n- Cambiar la caldera\n'); expect(text({ b, built: [], tasks }, true)).toContain('- Cambiar la caldera (Paco y Luis)'); expect(text({ b, built: [], tasks: [] })).toContain('no se ha apuntado nada')
  })
  it('what is built is said by storey and by what it is, and only what those days changed', () => {
    // The first two days: g1 and g2, said to be done.
    const b = between(base, dayN(0), dayN(2)), built = builtInWeek(b.built, then(b))
    expect(built).toMatchObject([{ stream: 'A', version: 'A-v2', n: { done: 2, part: 0, none: 0 }, floors: [{ name: 'Level 1', by: { done: [['IFCWALL', 2, ['g1', 'g2']]], part: [], none: [] } }] }])
    expect(text({ b })).toContain('Se han dado por hechas 2 piezas.\n- Level 1: 2 muros (g1, g2)')
    // The week after says nothing of them.
    const c = between(base, dayN(4), dayN(5)); expect(builtInWeek(c.built, then(c))).toEqual([]); expect(text({ b: c })).not.toContain('CONSTRUIDO')
  })
  it('one and several have their own word, and a noun keeps its capital in German', () => {
    const b = between(base, dayN(0), dayN(2)), i = input({ b, cls: (_, n) => (n === 1 ? 'Wand' : 'Wände') }), de = (t: string, v?: Record<string, unknown>): string => sendT('de', t, v), of = (o: WeekIn): string => textOf(weekBlocks({ project: 'C', client: '', from: b.from, to: b.to }, weekSaid(o, de, 'de'), de, 'de'), 'de')
    expect(of(i)).toContain('Level 1: 2 Wände'); expect(of({ ...i, cls: undefined })).toMatch(/Level 1: 2 Wände/)
  })
  it('a piece that nobody finds in that version is not counted, and it is said that there is something more', () => {
    const b = between(base, dayN(0), dayN(2)), t = then(b), of = new Map(t[0].of); of.delete('g2')
    const s = text({ b, built: builtInWeek(b.built, [{ ...t[0], of }]) }); expect(s).toContain('Se ha dado por hecha 1 pieza.'); expect(s).toContain('hay algo más construido')
  })
  it('a model that nobody kept as it was read: that there is something, and no number', () => {
    const b = between(base, dayN(0), dayN(2)), t = text({ b, built: builtInWeek(b.built, then(b, null)) })
    expect(t).toContain('aquí no se puede contar cuántas piezas son'); expect(t).not.toMatch(/Se han? construido \d/)
  })
})

describe('what stands and the last version has it in another way', () => {
  const b = between(base, dayN(0), dayN(2)), one = b.after.built!.of.get('g1')!, el = { g: 'g1', n: 'Muro uno', c: 'IFCWALL' } as never
  const t: BuiltThen = { ...then(b, floors({ 'Level 1': ['g2'], 'Level 2': ['g3', 'g4'] }))[0], away: [{ g: 'g1', ids: ['g1'], n: 'Muro uno', c: 'IFCWALL', floor: 'Level 1' }], changed: [{ el, kind: 'gone', built: one }] }
  it('a wall that the new version takes out still counts, in its storey, and it is said', () => {
    const s = text({ b, built: builtInWeek(b.built, [t]), struck: struckIn(b.built, [t], new Set()) })
    expect(s).toContain('Se han dado por hechas 2 piezas.\n- Level 1: 2 muros (Muro uno, g2)'); expect(s).toContain('en los últimos planos no está igual: Muro uno (ya no está en los planos).'); expect(s).not.toContain('algo más')
  })
  it('for the report of a visit: only what is news of those days', () => {
    const say = (from: string, to: string): string => builtSentences({ project: PROJECT, then: [t], from, to }, tr, 'es').join('\n'), days = [...t.of.values()].map((o) => o.since.day).sort()
    expect(say(days[0], days[days.length - 1])).toContain('dad'); expect(say('2001-01-01', '2001-01-02')).toBe('')
  })
  it('one that is only half built is not called built', () => {
    const half = { ...t, changed: [{ el, kind: 'gone' as const, built: { ...one, state: 'part' as const } }] }, s = text({ b, built: builtInWeek(b.built, [t]), struck: struckIn(b.built, [half], new Set()) })
    expect(s).toContain('Está a medias y en los últimos planos no está igual: Muro uno (ya no está en los planos).'); expect(s).not.toContain('Ya está construido y')
  })
  it('built weeks before, it is news of the week in which that version came, and of no other', () => {
    expect(struckIn([], [t], new Set(['A-v2']))).toEqual([{ g: 'g1', n: 'Muro uno', c: 'IFCWALL', kind: 'gone' }]); expect(struckIn([], [t], new Set())).toEqual([])
  })
  it('the same number of other pieces: what a person wrote may not be true any more', () => {
    const say = (f: BuiltThen): ReturnType<typeof weekSaid> => weekSaid(input({ b, built: builtInWeek(b.built, [f]) }), tr, 'es'), was = say(t).find((x) => x.id === 'built:done')!, e = { 'built:done': { was: was.text, now: 'Los dos muros del aseo.', on: was.on } }
    const of = new Map(t.of); of.set('g4', { ...of.get('g2')!, g: 'g2' }); of.delete('g2'); const other = say({ ...t, of })
    expect(other.find((x) => x.id === 'built:done')!.text).toBe(was.text); expect(movedOn(say(t), e)).toEqual([]); expect(movedOn(other, e).map((x) => x.id)).toEqual(['built:done']); expect(otherThings(movedOn(other, e)[0], e)).toBe(true)
  })
  it('written down after those days: the report that somebody had did not have it, and it is said', () => {
    const later = { ...t, of: new Map([...t.of].map(([g, o]) => [g, { ...o, first: g === 'g1' ? '2027-01-05T10:00:00Z' : '2020-01-01T10:00:00Z' }])) }, s = text({ b, built: builtInWeek(b.built, [later], b.to) })
    expect(s).toContain('De estos días, y apuntado después: Muro uno ('); const all = Array.from({ length: 8 }, (_, k): [string, string, string] => [`m${k}`, 'IFCWALL', k < 6 ? '2026-04-01' : '2026-04-02']), of7 = builtInWeek(b.built, [later], b.to).map((x) => ({ ...x, after: all })); expect(text({ b, built: of7 })).toContain('apuntado después: 6 muros (1 de abril) y 2 muros (2 de abril).')
    const early = { ...t, of: new Map([...t.of].map(([g, o]) => [g, { ...o, first: '2020-01-01T10:00:00Z' }])) }; expect(text({ b, built: builtInWeek(b.built, [early], b.to) })).not.toContain('apuntado después')
  })
  it('the paper of today: what is not built, and that the whole model has moved', () => {
    const none = { ...t, changed: [], whole: 0.2, of: new Map([...t.of].map(([g, o]) => [g, { ...o, state: 'none' as const }])) }, s = builtToday({ project: PROJECT, then: [none], today: dayN(9) }, tr, 'es').map((x) => x.text).join('\n')
    expect(s).toMatch(/2 piezas no están hechas: (Muro uno|g2) y (Muro uno|g2)\./); expect(s).not.toContain('en estos días'); expect(s).toContain('el modelo entero se ha movido 0,2 m')
  })
  it('with names, who says that it is built', () => { const l = builtInWeek(b.built, [t]); expect(text({ b, built: l })).not.toContain('Lo dice'); expect(text({ b, built: l }, true)).toMatch(/Lo dice: \S+/) })
})

describe('what is not there', () => {
  it('a week with nothing says it in one sentence, and what was open still waits', () => {
    const b = between({ ...base, today: dayN(40) }, dayN(20), dayN(26)), t = text({ b: { ...b, gaps: [] } })
    expect(t).toContain('En estos días no se ha apuntado nada.'); expect(t).not.toContain('CONSTRUIDO'); expect(t).not.toContain('VERSIONES'); expect(t).toContain('hay 3 incidencias abiertas')
  })
  it('a week that begins before the project', () => { const t = text({ b: between(base, dayN(-4), dayN(2)) }); expect(t).toContain('Del 16 de marzo'); expect(t).not.toContain('anterior aquí'); expect(t).toContain('Se han dado por hechas 2 piezas.') })
  it('what could not be read is said, and is never "nothing"', () => {
    const b = between({ ...base, issues: null, rows: null }, dayN(20), dayN(26)), t = text({ b, built: [] })
    expect(t).not.toContain('no se ha apuntado nada'); expect(t).toContain('en lo que se ha podido leer'); expect(t).toContain('QUÉ NO SE SABE'); expect(t).not.toContain('incidencias abiertas')
  })
  it('floors with work and without photos', () => { expect(text({ b: { ...week, gaps: [{ key: 'L1', name: 'Level 1', last: dayN(1), ago: 8 }] } })).toContain('- Level 1: 8 días sin fotos') })
  it('closed, and what it was about is still in the model', () => { const b = between(base, dayN(5), dayN(7)); expect(text({ b, there: new Set(['i1']) })).toContain('Cerradas: 1\n- Issue 1 (lo que decía sigue en el modelo)') })
})

it('names go only when it is asked, and what is late is of the end of those days', () => {
  const b = { ...week, issues: { ...week.issues!, openNow: ISSUES.slice(0, 2).map((i, k) => ({ ...i, assignee: 'Marta', due: k ? dayN(20) : dayN(5) })) } }
  expect(text({ b })).not.toContain('Marta'); expect(text({ b }, true)).toContain('Marta'); expect(text({ b })).toContain('1 está fuera de plazo'); expect(text({ b })).toContain('era para el 25 de marzo')
})

describe('what a person changes before it goes', () => {
  const said = weekSaid(input(), tr, 'es')
  it('one sentence with other words, and one taken out', () => {
    const e = { 'built:part': { was: 'Hay 1 pieza a medias.', now: 'El tabique del aseo está a medias.' }, 'built:none': { was: 'x', now: null } }, t = textOf(weekBlocks({ project: 'Casa', client: '', from: week.from, to: week.to }, withEdits(said, e), tr, 'es'), 'es')
    expect(t).toContain('El tabique del aseo está a medias.'); expect(t).not.toContain('Se ha empezado'); expect(t).not.toContain('no está hecha')
  })
  it('a title with nothing left under it goes too', () => {
    const e = Object.fromEntries(said.filter((s) => s.id.startsWith('v:') || s.id.startsWith('built:') || s.id.startsWith('late:')).map((s) => [s.id, { was: s.text, now: null }])), t = textOf(weekBlocks({ project: 'Casa', client: '', from: week.from, to: week.to }, withEdits(said, e), tr, 'es'), 'es')
    expect(t).not.toContain('VERSIONES'); expect(t).not.toContain('CONSTRUIDO')
    const b = between(base, dayN(5), dayN(7)), l = weekSaid(input({ b }), tr, 'es'), one = l.find((s) => s.id === 'i:closed|i1')!, u = textOf(weekBlocks({ project: 'Casa', client: '', from: b.from, to: b.to }, withEdits(l, { [one.id]: { was: one.text, now: null } }), tr, 'es'), 'es')
    expect(l.some((s) => s.id === 'i:closed')).toBe(true); expect(u).not.toContain('Cerradas')
  })
  it('something new arrives: the words of the person stay, and it is known that there is more', () => {
    const e = { 'wait:open': { was: 'Al final de estos días hay 1 incidencia abierta.', now: 'Queda una cosa por cerrar.' }, 'built:part': { was: 'Hay 1 pieza a medias: g3.', now: 'Otra cosa' } }
    expect(withEdits(said, e).find((s) => s.id === 'wait:open')!.text).toBe('Queda una cosa por cerrar.'); expect(movedOn(said, e).map((s) => s.id)).toEqual(['wait:open'])
  })
})

it('photos of the same place go side by side, each with its day, and only a picture is one', () => {
  const shots: Shot[] = [{ id: 'p4', day: dayN(8), floor: 'Level 1', note: 'Tabique <b>', before: { id: 'p1', day: dayN(4) } }, { id: 'p3', day: dayN(4), floor: 'Level 2', note: '' }], pic = 'data:image/jpeg;base64,AAAA'
  const blocks = weekBlocks({ project: 'Casa', client: '', from: week.from, to: week.to }, weekSaid(input({ shots }), tr, 'es'), tr, 'es', new Map([['p4', pic], ['p1', pic], ['p3', 'javascript:alert(1)']])), html = paperHtml(blocks, 'Casa', { studio: '', logo: null } as never, 'es')
  expect(html.match(/<img src="data:image\/jpeg/g)).toHaveLength(2); expect(html).not.toContain('javascript:'); expect(html).toContain('Tabique &lt;b&gt;'); expect(html.indexOf('24 de marzo')).toBeLessThan(html.indexOf('28 de marzo'))
  expect(textOf(blocks, 'es')).toContain('- Level 1. Tabique <b> · 24 de marzo de 2026 / 28 de marzo de 2026')
})

it('a week of an only model does not say the name of the model on each line', () => {
  const one: BuiltWeek = { stream: 'A', version: 'A-v2', n: { done: 1, part: 0, none: 0 }, floors: [{ name: '', on: '', by: { done: [['IFCDOOR', 1]], part: [], none: [] } }] }
  expect(text({ built: [one] })).toContain('- Sin planta: 1 puerta'); expect(text({ built: [one, { ...one, stream: 'S', version: 'S-v3' }] })).toContain('- Arquitectura · v2 · Sin planta')
})

it('tasks still open are counted under what waits for somebody', () => { expect(text({ left: 3 })).toContain('Tareas aún abiertas hoy: 3.'); expect(text({ left: 0 })).not.toContain('Tareas aún') })
