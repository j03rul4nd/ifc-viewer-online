// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser } from '../workspace/round/test-kit'
import { hasMade, levelId, levelsOf, namedIn, newLevel, type LevelFile, type Levels } from './levels'
import { floorsOf, type CountedStorey } from './plan'
import { joinRows, placesOf, rowsIn, rowsOut, tellRows, untellRows, valueOf, type Row, type Telling } from './rows'

const st = (name: string, z: number, n = 10, key = name): CountedStorey => ({ key, name, z, n }), file = (stream: string, ...storeys: CountedStorey[]): LevelFile => ({ stream, storeys })
let clock = 0
const rows = (had: readonly Row[], tell: readonly Telling<'level'>[], from: 'person' | 'deduced' = 'deduced'): Row[] => { const at = `2026-12-24T10:00:${String(clock++).padStart(2, '0')}Z`, m = new Map(had.map((r) => [r.id, r])); for (const t of tell) { const r = m.get(t.id); m.set(t.id, { ...(r ?? { v: 1, id: t.id, projectId: 'p', kind: 'level' }), said: [...(r?.said ?? []), { id: `s${clock}`, at, by: 'x', from, set: t.set }] } as Row) } return [...m.values()] }
const NONE = new Set<string>(), names = (l: Levels): string[] => l.floors.map((f) => f.name + (f.gone ? ' (gone)' : '')), at = (l: Levels, text: string, level?: string): string => { const k = l.resolve({ text, level }); return k === 'two' ? 'two' : l.floors.find((f) => f.key === k)?.name ?? `no floor ${k}` }
const ARC = file('', st('Planta baja', 0, 50), st('Planta 1', 3, 40)), STR = file('S', st('Planta baja', -0.12, 20), st('Forjado 1', 2.88, 20))

describe('what was saved with a name', () => {
  const used = new Set(['Planta 1', 'Planta baja'])
  it('finds its floor, and what was joined before stays joined', () => {
    const l = levelsOf('p', [], [ARC, STR], used)
    expect([names(l), l.asked]).toEqual([['Planta baja', 'Planta 1'], []]); expect([at(l, 'Planta 1'), at(l, 'Planta baja')]).toEqual(['Planta 1', 'Planta baja'])
    // The same floors as the code of before, each with the same storeys.
    expect(l.floors.map((f) => [f.text, f.of])).toEqual(floorsOf([ARC.storeys, STR.storeys]).map((f) => [f.key, f.of]))
    // Kept, and opened again: nothing new to say, and the same floors.
    const kept = rows([], l.tell), again = levelsOf('p', kept, [ARC, STR], used); expect([again.tell, again.floors, again.asked]).toEqual([[], l.floors, []])
  })
  it('two tabs, and the files in another order, make the same levels', () => { const a = levelsOf('p', [], [ARC, STR], used), b = levelsOf('p', [], [STR, ARC], used); expect(new Set(b.tell.map((t) => t.id))).toEqual(new Set(a.tell.map((t) => t.id))) })
  it('a new version with other names: its photos stay, and it is asked', () => {
    const kept = rows([], levelsOf('p', [], [ARC], used).tell), next = file('', st('N0', 0, 50), st('N1', 3, 40)), l = levelsOf('p', kept, [next], used)
    expect(names(l).sort()).toEqual(['N0', 'N1', 'Planta 1 (gone)', 'Planta baja (gone)']); expect([at(l, 'Planta 1'), l.floors.find((f) => f.name === 'Planta 1')!.z]).toEqual(['Planta 1', 3])
    expect(l.asked.map((q) => [q.ask, ...q.names])).toEqual([['renamed', 'Planta baja', 'N0'], ['renamed', 'Planta 1', 'N1']])
    const yes = rows(rows(kept, l.tell), l.asked.map((q) => ({ id: q.a, kind: 'level' as const, set: { into: q.b } })), 'person'), m = levelsOf('p', yes, [next], used)
    expect([names(m), at(m, 'Planta 1'), m.asked]).toEqual([['N0', 'N1'], 'N1', []])
    // And back to the version before: the same photos in the same floors.
    const back = levelsOf('p', yes, [ARC], used); expect([names(back), at(back, 'Planta 1')]).toEqual([['Planta baja', 'Planta 1'], 'Planta 1'])
  })
  it('the file is not here: the floor is, with its name, and it is found again when it comes', () => {
    const l = levelsOf('p', [], [], new Set(['Planta 1', 'Altillo|5.20'])); expect(names(l).sort()).toEqual(['Altillo (gone)', 'Planta 1 (gone)']); expect(at(l, 'Altillo|5.20')).toBe('Altillo')
    const m = levelsOf('p', rows([], l.tell), [ARC], new Set(['Planta 1', 'Altillo|5.20'])); expect([names(m), at(m, 'Planta 1')]).toEqual([['Planta baja', 'Planta 1', 'Altillo (gone)'], 'Planta 1'])
  })
  it('two of one name in one file, told apart by their height', () => { const f = file('', st('Nivel', 0, 9, 'Nivel|0.00'), st('Nivel', 3, 9, 'Nivel|3.00')), l = levelsOf('p', [], [f], new Set(['Nivel|3.00'])); expect(l.floors.find((x) => x.key === l.resolve({ text: 'Nivel|3.00' }))!.z).toBe(3) })
  it('its level wins over its text', () => { const l = levelsOf('p', [], [ARC], NONE); expect(at(l, 'another', levelId('p', 'Planta 1'))).toBe('Planta 1') })
})

describe('between files, only somebody joins', () => {
  it('floors that are one already are asked about once, whichever file they came from', () => {
    const l = levelsOf('p', [], [file('', st('Planta baja', 0)), file('S', st('Planta baja', 0)), file('L', st('1-RdC', 0))], NONE); expect(l.asked.map((q) => [q.ask, ...q.names])).toEqual([['same', 'Planta baja', 'Planta baja'], ['near', 'Planta baja', '1-RdC']])
    const yes = levelsOf('p', rows(rows([], l.tell), [{ id: l.asked[1].b, kind: 'level', set: { into: l.asked[1].a } }], 'person'), [file('', st('Planta baja', 0)), file('S', st('Planta baja', 0)), file('L', st('1-RdC', 0))], NONE); expect([names(yes), yes.asked.filter((q) => q.ask === 'near')]).toEqual([['Planta baja'], []])
  })
  it('the same name is drawn together and asked; another name is apart and asked', () => {
    const l = levelsOf('p', [], [ARC, STR], NONE); expect(names(l)).toEqual(['Planta baja', 'Forjado 1', 'Planta 1'])
    expect(l.asked.map((q) => [q.ask, ...q.names, q.dz])).toEqual([['same', 'Planta baja', 'Planta baja', -0.12], ['near', 'Planta 1', 'Forjado 1', -0.12]])
    const kept = rows([], l.tell), yes = levelsOf('p', rows(kept, l.asked.map((q) => ({ id: q.b, kind: 'level' as const, set: { into: q.a } })), 'person'), [ARC, STR], NONE); expect([names(yes), yes.asked]).toEqual([['Planta baja', 'Planta 1'], []])
    const no = levelsOf('p', rows(kept, l.asked.map((q) => ({ id: q.b, kind: 'level' as const, set: { not: [q.a] } })), 'person'), [ARC, STR], NONE); expect([names(no), no.asked]).toEqual([['Planta baja', 'Planta baja', 'Forjado 1', 'Planta 1'], []])
    // A photo said on the floor of the architect is there whatever the answer is.
    const photo = { text: 'Planta 1', level: levelId('p', 'Planta 1') }; for (const x of [l, yes, no]) expect(x.floors.find((f) => f.key === x.resolve(photo))!.ids).toContain(photo.level)
  })
  it('one name in two files at other heights: an old text does not choose', () => { const l = levelsOf('p', rows([], levelsOf('p', [], [file('A', st('Nivel 1', 0)), file('B', st('Nivel 1', 4))], NONE).tell), [file('A', st('Nivel 1', 0)), file('B', st('Nivel 1', 4))], NONE); expect(l.floors).toHaveLength(2); expect(l.resolve({ text: 'Nivel 1' })).toBe('two') })
  it('never two of one file in a floor', () => { const l = levelsOf('p', [], [file('A', st('Andén', 0), st('Vía', -0.3)), file('B', st('Andén', -0.1), st('Vía', -0.35))], NONE); for (const f of l.floors) expect(f.of.filter(Boolean).length).toBeLessThanOrEqual(2); expect(l.floors).toHaveLength(2) })
  it('a bridge has none, and that is not an error', () => { const l = levelsOf('p', [], [file('')], NONE); expect([l.floors, l.asked, l.tell]).toEqual([[], [], []]) })
  it('joined in a ring by two computers: it does not hang', () => { const a = levelId('p', 'A'), b = levelId('p', 'B'), l = levelsOf('p', rows(rows([], levelsOf('p', [], [file('X', st('A', 0)), file('Y', st('B', 0))], NONE).tell), [{ id: a, kind: 'level', set: { into: b } }, { id: b, kind: 'level', set: { into: a } }], 'person'), [file('X', st('A', 0)), file('Y', st('B', 0))], NONE); expect(l.floors).toHaveLength(1) })
})

describe('where it is kept', () => {
  beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs() })
  const name = async (): Promise<unknown> => (await placesOf('p')).rows.map((r) => (valueOf(r) as { name?: string } | null)?.name ?? null)
  it('a person before a deduction, with its undo', async () => {
    await tellRows('p', 'x', 'deduced', [{ id: 'a', kind: 'level', set: { name: 'N1', z: 3 } }]); const id = (await tellRows('p', 'Salma', 'person', [{ id: 'a', kind: 'level', set: { name: 'Vestíbulo' } }]))!; await tellRows('p', 'x', 'deduced', [{ id: 'a', kind: 'level', set: { name: 'N1b' } }])
    expect(await name()).toEqual(['Vestíbulo']); await untellRows('p', id); expect(await name()).toEqual(['N1b'])
    const n = (await placesOf('p')).rows[0].said.length; await tellRows('p', 'x', 'deduced', [{ id: 'a', kind: 'level', set: { name: 'N1b' } }]); expect((await placesOf('p')).rows[0].said).toHaveLength(n)
  })
  it('a copy brings what was said there, of any kind, and what was undone stays undone', async () => {
    const id = (await tellRows('p', 'x', 'person', [{ id: 'a', kind: 'level', set: { name: 'Uno' } }]))!, copy = (await rowsOut('p'))!; await untellRows('p', id); await tellRows('p', 'x', 'person', [{ id: 'a', kind: 'level', set: { name: 'Dos' } }])
    expect(await rowsIn('p', [...copy, { v: 9, id: 'z', kind: 'of tomorrow', projectId: 'q' }])).toBe(true); expect(await name()).toEqual(['Dos']); expect([(await placesOf('p')).unread, (await rowsOut('p'))!.length]).toEqual([1, 2])
    const [a, b] = [copy[0] as Row, (await placesOf('p')).rows[0]]; expect(joinRows(a, b).said.map((s) => [s.id, !!s.undone])).toEqual(joinRows(b, a).said.map((s) => [s.id, !!s.undone]))
  })
})

describe('levels that a person makes', () => {
  const hall = newLevel('h', 'Vestíbulo', -5.4), dock = newLevel('d', 'Andén', null, { to: 'h', side: 'under' }), street = newLevel('s', 'Calle', 0), mine = (...t: Telling<'level'>[]): Row[] => rows([], t, 'person'), unknown = (l: Levels): string[] => l.floors.filter((f) => f.unknown).map((f) => f.name)
  it('with no model: they are there with nothing on them, each in its place, and one has no height', () => {
    const l = levelsOf('p', mine(dock, street, hall), [], NONE); expect([names(l), unknown(l), l.tell, l.asked]).toEqual([['Andén', 'Vestíbulo', 'Calle'], ['Andén'], [], []])
    expect(at(l, 'Andén', 'd')).toBe('Andén'); expect(l.floors.find((f) => f.key === 'd')!.text).toBe('Andén')
  })
  it('a chain without heights, whatever order it was said in', () => { const l = levelsOf('p', mine(newLevel('c', 'Vía', null, { to: 'd', side: 'under' }), dock, newLevel('e', 'Entreplanta', null, { to: 'd', side: 'over' }), hall), [], NONE); expect(names(l)).toEqual(['Vía', 'Andén', 'Entreplanta', 'Vestíbulo']) })
  it('two that point at each other, or at nothing, do not hang it', () => { const l = levelsOf('p', mine(newLevel('a', 'A', null, { to: 'b', side: 'under' }), newLevel('b', 'B', null, { to: 'a', side: 'under' }), hall), [], NONE); expect(names(l)).toEqual(['Vestíbulo', 'A', 'B']) })
  it('the model comes later: the one of its name and height takes it, and the one with no height stays under it', () => {
    const l = levelsOf('p', mine(hall, dock, street), [file('A', st('Calle', 0), st('Vestíbulo', -5.38))], NONE); expect(names(l)).toEqual(['Andén', 'Vestíbulo', 'Calle']); expect(l.floors[1]).toMatchObject({ key: 'h', z: -5.38 })
  })
  it('the same name at another height is another level', () => { const l = levelsOf('p', mine(hall), [file('A', st('Vestíbulo', 4))], NONE); expect(l.floors.map((f) => [f.name, f.z])).toEqual([['Vestíbulo', -5.4], ['Vestíbulo', 4]]) })
  it('taken off the list, while nothing is on it', () => {
    const off = (r: Row[], id: string): Row[] => rows(r, [{ id, kind: 'level', set: { off: true } }], 'person'), r = off(mine(hall, dock), 'd')
    expect(names(levelsOf('p', r, [], NONE))).toEqual(['Vestíbulo']); expect(names(levelsOf('p', r, [], new Set(['Andén']), new Set(['d'])))).toEqual(['Andén', 'Vestíbulo'])
    const kept = rows([], levelsOf('p', [], [ARC], NONE).tell); expect(names(levelsOf('p', off(kept, levelId('p', 'Planta 1')), [ARC], NONE))).toEqual(['Planta baja'])
  })
  it('a photo on it keeps its level when it is given another name', () => { const l = levelsOf('p', rows(mine(hall, dock), [{ id: 'd', kind: 'level', set: { name: 'Andén 1' } }], 'person'), [], new Set(['Andén']), new Set(['d'])); expect([names(l), at(l, 'Andén'), at(l, 'Andén', 'd')]).toEqual([['Andén 1', 'Vestíbulo'], 'Andén 1', 'Andén 1']) })
})

describe('the name of a level stays', () => {
  const arc = file('', st('Vestíbulo', -5.4, 50), st('Calle', 0, 40)), str = file('S', st('N-1', -5.5, 4), st('N0', -0.1, 4))
  it('when the file that gave it is not here any more', () => {
    const l = levelsOf('p', [], [arc, str], NONE), joined = rows(rows([], l.tell), l.asked.map((q) => ({ id: q.b, kind: 'level' as const, set: { into: q.a } })), 'person'), both = levelsOf('p', joined, [arc, str], NONE)
    expect([names(both), both.tell]).toEqual([['Vestíbulo', 'Calle'], []]); expect(names(levelsOf('p', joined, [str], NONE))).toEqual(['Vestíbulo', 'Calle'])
    // Nor when the other file grows, and "the same as" gives the name that was chosen.
    expect(names(levelsOf('p', joined, [arc, file('S', st('N-1', -5.5, 400), st('N0', -0.1, 400))], NONE))).toEqual(['Vestíbulo', 'Calle'])
  })
  it('one with a photo is held, and one whose photo was corrected is not', () => {
    const l = levelsOf('p', [], [arc], new Set(['Calle', 'Vestíbulo']), new Set(['Calle'])); expect(l.floors.map((f) => !!f.held)).toEqual([false, true])
  })
})
describe('the level that the name of a file says', () => {
  const floors = ['Andén', 'Vestíbulo', 'Calle', 'Planta 1', 'Planta 10', 'Planta -1', 'Andén 2'].map((name) => ({ key: name, name })), of = (f: string) => namedIn(f, floors)?.name ?? null
  it('finds it, and does not choose between two', () => {
    expect(['Anden.pdf', 'plano_vestibulo_rev2.dxf', 'ANDÉN 2.pdf', 'planta10.pdf', 'Planta 1.pdf', 'sección A-A.pdf', 'calleja.pdf'].map(of)).toEqual(['Andén', 'Vestíbulo', 'Andén 2', 'Planta 10', null, null, null])
  })
})

it('a level that a person wrote is told from one that came with a file', () => {
  const deduced = rows([], levelsOf('p', [], [ARC], NONE).tell), own = newLevel('own', 'Andén', null)
  expect(hasMade(deduced)).toBe(false); expect(hasMade(rows(deduced, [own], 'person'))).toBe(true)
  expect(hasMade(rows(rows(deduced, [own], 'person'), [{ id: own.id, kind: 'level', set: { off: true } }], 'person'))).toBe(false)
})
