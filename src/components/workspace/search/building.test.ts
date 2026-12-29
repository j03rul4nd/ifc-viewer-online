import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ModelSnapshot, SnapElement } from '../../../lib/compare/types'
import type { Project } from '../../../lib/workspace/projects/model'
import { floorsOf } from '../../../lib/workspace/round-built/pieces'
import { LANGS } from '../sections/projects/strings'
import { BUILDING_WORDS, buildingT } from './building-strings'
import { floorIn, floorNumber } from './floor'
import { kindsAsked } from './kinds'

const snaps = new Map<string, ModelSnapshot>(), reread = vi.fn(async () => undefined)
vi.mock('../../../lib/workspace/round/store', () => ({ getSnapshot: async (id: string) => snaps.get(id) ?? null }))
vi.mock('../../../lib/workspace/round/reread', () => ({ rereadMissing: (...a: unknown[]) => reread(...(a as [])) }))
const said = vi.fn(async (): Promise<unknown> => null)
vi.mock('../../../lib/workspace/round-built/check', () => ({ builtIn: () => said() }))
vi.mock('../../../lib/evidence/flag', () => ({ isSiteOn: () => true }))
const { answerOf, modelsOf, questionOf, saidOf, tallyOf } = await import('./building')

let n = 0
const el = (ifcClass: string, storey: string | null = 'Planta baja', more: Partial<SnapElement> = {}): SnapElement => ({ expressId: ++n, globalId: `g${n}`, ifcClass, name: `x${n}`, storey, ...more }) as SnapElement
const snap = (elements: SnapElement[], unreadable = 0): ModelSnapshot => ({ elements, unreadable }) as ModelSnapshot
const times = (k: number, f: () => SnapElement): SnapElement[] => Array.from({ length: k }, f)
const project = (id: string, name: string, deliveries: Array<[id: string, stream: string, label: string]>, more: object = {}): Project => ({ id, name, discipline: 'A', updated: '2026-12-01', deliveries: deliveries.map(([d, stream, label], i) => ({ id: d, stream, label, fileName: `${d}.ifc`, at: `2026-12-0${i + 1}` })), ...more }) as unknown as Project

const house = project('casa', 'Casa del muro', [['a1', 'A', 'v1'], ['a2', 'A', 'v2'], ['s1', 'S', 'v1'], ['opt', 'A~oB', 'v1']])
beforeEach(() => {
  snaps.set('a1', snap(times(9, () => el('IFCWINDOW'))))
  snaps.set('a2', snap([...times(4, () => el('IFCWINDOW')), ...times(3, () => el('IFCWINDOW', 'Planta primera')), ...times(5, () => el('IFCWALLSTANDARDCASE', 'Planta primera')), ...times(2, () => el('IFCSPACE'))]))
  snaps.set('s1', snap(times(6, () => el('IFCWALL', 'Planta 1'))))
  snaps.set('opt', snap(times(50, () => el('IFCWINDOW'))))
})
const ask = async (q: string, projects: Project[], open: string | null = null, lang = 'es'): Promise<Array<{ label: string; hint?: string; path: string }>> => {
  const m = await modelsOf(projects, open), a = questionOf(q, lang, m)
  return a ? answerOf(a, m, open, lang).map((x) => ({ label: x.label, hint: x.hint, path: (x.target as { path: string }).path })) : []
}

describe('what the models have', () => {
  it('counts the current version of each discipline, and never an option or an old one', async () => {
    expect(await ask('cuántas ventanas hay', [house])).toEqual([{ label: 'Ventanas: 7', hint: 'Arquitectura · v2 · Casa del muro', path: 'projects/casa/site?view=built&d=a2&kind=IFCWINDOW' }])
  })
  it('two disciplines are two lines, and are not added up; the floor goes in the address', async () => {
    expect(await ask('muros de la planta 1', [house])).toEqual([
      { label: 'Muros · Planta primera: 5', hint: 'Arquitectura · v2 · Casa del muro', path: 'projects/casa/site?view=built&d=a2&kind=IFCWALL&floor=Planta%20primera' },
      { label: 'Muros · Planta 1: 6', hint: 'Estructura · v1 · Casa del muro', path: 'projects/casa/site?view=built&d=s1&kind=IFCWALL&floor=Planta%201' }])
  })
  it('the number is the one of the list that it opens', async () => {
    const s = snaps.get('a2')!, listed = floorsOf(s).flatMap((f) => f.kinds).filter((k) => k.c === 'IFCWINDOW').reduce((x, k) => x + k.pieces.length, 0)
    expect((await ask('ventanas', [house]))[0].label).toBe(`Ventanas: ${listed}`)
  })
  it('none is said with its version, and with what could hide them', async () => {
    snaps.set('b1', snap([el('IFCWALL')])); snaps.set('b2', snap([el('IFCWALL'), el('IFCBUILDINGELEMENTPROXY')])); snaps.set('b3', snap([el('IFCWALL')], 4))
    expect(await ask('ventanas', [project('b1', 'Nave', [['b1', 'A', 'v2']])])).toEqual([{ label: 'No hay ventanas en Nave (v2)', hint: '', path: 'projects/b1' }])
    expect((await ask('ventanas', [project('b2', 'Nave', [['b2', 'A', 'v2']])]))[0].hint).toBe('1 piezas no dicen qué son: alguna podría serlo')
    expect((await ask('ventanas', [project('b3', 'Nave', [['b3', 'A', 'v2']])]))[0].hint).toBe('Una parte del modelo no se pudo leer: puede haber más')
  })
  it('a model that was not read is not known, and never none', async () => {
    const got = await ask('ventanas', [project('x', 'Torre', [['nowhere', 'A', 'v3']])])
    expect(got).toEqual([{ label: 'No se sabe en Torre (v3)', hint: 'Su modelo no se ha leído aquí. Abre el proyecto.', path: 'projects/x' }]); expect(reread).toHaveBeenCalled()
    snaps.set('nowhere', snap([el('IFCWINDOW')])); expect((await ask('ventanas', [project('x', 'Torre', [['nowhere', 'A', 'v3']])]))[0].label).toBe('Ventanas: 1')
  })
  it('a window inside a curtain wall is a window too', async () => {
    const wall = el('IFCCURTAINWALL'); snaps.set('c1', snap([wall, ...times(3, () => el('IFCWINDOW', 'Planta baja', { partOf: [{ relation: 'IFCRELAGGREGATES', parentExpressId: wall.expressId }] } as Partial<SnapElement>))]))
    expect(await ask('ventanas', [project('c', 'Torre', [['c1', 'A', 'v1']])])).toEqual([{ label: 'Ventanas: 3', hint: 'Arquitectura · v1 · Torre', path: 'projects/c' }])
  })
  it('a floor that the model does not have is said, with the ones that it has', async () => {
    expect((await ask('ventanas de la planta 7', [project('casa', 'Casa', [['a2', 'A', 'v2']])]))[0]).toMatchObject({ label: 'Casa (v2) no tiene ninguna planta con ese nombre', hint: 'Sus plantas: Planta baja, Planta primera' })
    expect((await ask('puertas de la planta baja', [project('casa', 'Casa', [['a2', 'A', 'v2']])]))[0].label).toBe('No hay puertas en «Planta baja» de Casa (v2)')
  })
  it('how many are left: with what was said to be built, and when nobody said, that', async () => {
    const m = await modelsOf([house], null), a = questionOf('cuántas ventanas faltan', 'es', m)!, get = async (): Promise<string[]> => { const x = answerOf(a, m, null, 'es', new Set(), await saidOf(m))[0]; return [x.label, x.hint!] }
    expect(a).toMatchObject({ kinds: ['WINDOW'], done: true, left: '' }); expect(questionOf('cuántas ventanas hay', 'es', m)!.done).toBe(false)
    expect(await get()).toEqual(['Ventanas: 7', 'Nadie ha dicho cuáles están hechas · Arquitectura · v2 · Casa del muro'])
    const ids = m[0].tally!.floors.flatMap((f) => f.kinds.get('WINDOW')?.ids ?? []); said.mockResolvedValue({ of: new Map([[ids[0], { state: 'done' }], [ids[1], { state: 'done' }], [ids[2], { state: 'part' }], ['a wall', { state: 'done' }]]) })
    expect(await get()).toEqual(['Ventanas: 2 de 7 piezas hechas', '1 a medias · Arquitectura · v2 · Casa del muro'])
    said.mockResolvedValue('blocked'); expect((await get())[1]).toMatch(/^No se ha podido leer/); said.mockResolvedValue(null)
  })
  it('in the words of each language', () => {
    for (const [l, q] of [['en', 'how many windows are missing'], ['ca', 'quantes finestres falten'], ['fr', 'combien de fenêtres manquent'], ['de', 'wie viele Fenster fehlen noch'], ['it', 'quante finestre mancano ancora'], ['pt', 'quantas janelas faltam'], ['ja', '窓はあと何枚残っていますか'], ['zh', '还有几扇窗没装'], ['th', 'เหลือหน้าต่างกี่บาน']]) expect(kindsAsked(q, l), q).toMatchObject({ kinds: ['WINDOW'], done: true, left: '' })
  })
  it('a room is not a floor, and what is in it is on the floor of the room', async () => {
    const named = (c: string, name: string, storey: string): SnapElement => el(c, storey, { name })
    snaps.set('r1', snap([named('IFCBUILDINGSTOREY', 'Level 1', 'Block'), named('IFCSPACE', 'Room 7', 'Level 1'), named('IFCBUILDINGSTOREY', 'Level 2', 'Block'), ...times(2, () => el('IFCWINDOW', 'Level 1')), ...times(3, () => el('IFCWINDOW', 'Room 7')), el('IFCDOOR', 'Room 7')]))
    const p = project('r', 'Torre', [['r1', 'A', 'v1']])
    expect(await ask('ventanas de la planta 1', [p])).toEqual([{ label: 'Ventanas · Level 1: 2', hint: 'Arquitectura · v1 · Torre · 3 más en sus habitaciones', path: 'projects/r/site?view=built&d=r1&kind=IFCWINDOW&floor=Level%201' }])
    expect((await ask('ventanas de la planta 2', [p]))[0].label).toBe('No hay ventanas en «Level 2» de Torre (v1)')
    expect((await ask('puertas de la planta 1', [p]))[0].label).toBe('Puertas · Level 1: 1')
    expect((await ask('ventanas de la planta 7', [p]))[0]).toMatchObject({ hint: 'Sus plantas: Level 1, Level 2', path: 'projects/r/site?view=built&d=r1&kind=IFCWINDOW' })
  })
  it('the name of a project is not a wall, and its question is only of it', async () => {
    const other = project('o', 'Nave', [['a1', 'A', 'v1']])
    expect(await ask('casa del muro', [house, other])).toEqual([]); expect((await ask('ventanas de casa del muro', [house, other])).map((x) => x.label)).toEqual(['Ventanas: 7'])
  })
  it('spaces have no list of what is built: their project; and with nothing here, that is said', async () => {
    expect((await ask('habitaciones', [house]))[0]).toMatchObject({ label: 'Espacios: 2', path: 'projects/casa' })
    expect(await ask('ventanas', [])).toEqual([{ label: 'Aquí no hay ningún modelo en el que mirar', hint: 'Abre Proyectos y trae uno', path: 'projects' }])
  })
  it('of 50,000 pieces it answers in less than a tenth of a second', async () => {
    const kinds = ['IFCWALL', 'IFCWINDOW', 'IFCDOOR', 'IFCSLAB', 'IFCCOLUMN'], big = snap(Array.from({ length: 50_000 }, (_, i) => el(kinds[i % 5], `Planta ${Math.floor(i / 5) % 10}`)))
    snaps.set('big', big); const t0 = performance.now(); tallyOf(big); const cold = performance.now() - t0
    const m = await modelsOf([project('g', 'Hospital', [['big', 'A', 'v1']])], null); questionOf('ventanas', 'es', m)
    const t1 = performance.now(); const a = questionOf('ventanas de la planta 3', 'es', m)!, l = answerOf(a, m, null, 'es'), warm = performance.now() - t1
    expect(l[0].label).toBe('Ventanas · Planta 3: 1000'.replace('1000', (1000).toLocaleString('es'))); expect(warm).toBeLessThan(100)
    if (process.env.S) (await import('node:fs')).writeFileSync(`${process.env.S}/busca/time.txt`, `counting ${cold} ms, answering ${warm} ms\n`)
  })
})

describe('what is asked', () => {
  const left = (q: string, lang = 'es'): string | undefined => kindsAsked(q, lang)?.left
  it('with something else in the sentence, it is not about how many there are', () => {
    for (const q of ['un muro está mal', 'medir un muro', 'qué es un muro portante', 'el tubo choca con la viga', 'crear una regla de puertas']) expect(left(q), q).not.toBe('')
    for (const q of ['natur', 'architektur', 'aufwand', 'was hat sich geändert', 'struktur']) expect(kindsAsked(q, 'de'), q).toBeNull()
    expect(kindsAsked('部门', 'zh')?.left ?? 'x').not.toBe(''); expect(kindsAsked('ไฟล์', 'th')?.left ?? 'x').not.toBe(''); expect(kindsAsked('看板', 'ja')?.left ?? 'x').not.toBe('')
  })
  it('two kinds are two', () => { expect(kindsAsked('puertas y ventanas', 'es')).toMatchObject({ kinds: ['DOOR', 'WINDOW'], left: '' }) })
  it('floors, in the words of each place', () => {
    const at = (q: string): number | undefined => floorIn(q).floor?.n
    expect(['planta 1', 'primera planta', '1ª planta', 'level 2', 'second floor', 'planta baja', 'EG', 'im 2. OG', 'rez-de-chaussée', 'piano terra', 'rés-do-chão', '2階', '一层', 'ชั้น 3', '地下1階', 'sótano 2', 'third floor'].map(at)).toEqual([1, 1, 1, 2, 2, 0, 0, 2, 0, 0, 0, 2, 1, 3, -1, -2, 3])
    expect(['Planta baja', 'Level 0', 'OG1', 'P01', '1. Obergeschoss', 'Planta 2 (+6.40)', 'Cubierta', 'Sótano -1', 'EG', 'RDC', '2F', 'R+1', '±0.00 EG'].map(floorNumber)).toEqual([0, 0, 1, 1, 1, 2, null, -1, 0, 0, 2, 1, 0])
  })
})

describe('its words', () => {
  it('are in every language, with what they have to say', () => {
    for (const [en, row] of Object.entries(BUILDING_WORDS)) { expect(row, en).toHaveLength(LANGS.length); const vars = (en.match(/\{\{\w+\}\}/g) ?? []).sort(); for (const x of row) expect((x.match(/\{\{\w+\}\}/g) ?? []).sort(), x).toEqual(vars) }
    expect(buildingT('fr', 'There are no {{what}} in {{where}}', { what: 'escaliers', where: 'X' })).toBe('Il n’y a pas d’escaliers dans X')
  })
})
