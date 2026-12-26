import { describe, expect, it } from 'vitest'
import { addDelivery, checkKey, createProject, setArchived, type CheckedFile, type Project } from '../projects/model'
import { chainDiscipline, chainFor, containerCode, disciplineOf, nameLikeness, proposeIntake, suggestName } from './intake'
import type { FileFacts, IntakeProposal } from './types'

const CHECK = { kind: 'profile' as const, id: 'quality' }
type Given = [fileName: string, o?: Partial<CheckedFile>]
let n = 0
const make = (name: string, files: Given[] = []): Project => {
  let [list, p] = createProject([], { name, check: CHECK })
  for (const [fileName, o] of files) [list] = addDelivery(list, p!.id, { fileName, size: 1, sha256: `s${n++}`, score: 80, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: checkKey(CHECK), ...o }, null)
  return list[0]
}
const ids = (k: string): string[] => Array.from({ length: 40 }, (_, i) => `${k}${i}`)
const file = (fileName: string, o: Partial<FileFacts> = {}): FileFacts => ({ fileName, size: 1, sha256: 'new', schema: 'IFC4', projectGid: null, projectName: '', sample: ids('n'), ...o })
const last = (p: Project, stream = ''): string => p.deliveries.filter((d) => (d.stream ?? '') === stream).slice(-1)[0].id
const picked = (r: IntakeProposal): unknown[] => (r.kind === 'sure' ? ['sure', r.pick.projectId, r.pick.stream, r.pick.newStream, r.pick.label] : r.kind === 'ask' ? ['ask', ...r.candidates.map((c) => `${c.projectId}/${c.stream}`)] : [r.kind])

describe('names', () => {
  it('a container is its code without status, revision or date', () => {
    const c = 'BCN-IVO-ZZ-XX-M3-A-0001'
    for (const x of [`${c}.ifc`, `${c}-P01.ifc`, `${c}-S2-P02.ifc`, `${c}_S2_C01.ifc`, `${c}-P01.1.ifc`, `${c} 2026-12-01.ifc`, `${c}_v3.ifc`, `${c}-P02 (1).ifc`, `${c}-P02 para revisar.ifc`]) expect([x, containerCode(x)]).toEqual([x, c])
    expect(containerCode('BCN-IVO-ZZ-XX-M3-A-0002-P01.ifc')).not.toBe(c)
    for (const x of ['Hospital_ARQ_v03.ifc', 'casa.ifc', 'a-b-c-d-e-f.ifc']) expect(containerCode(x)).toBeNull()
  })
  it('a short word at the start is a discipline only when nothing else names the building', () => {
    const of = (fileName: string): string => disciplineOf({ fileName })
    expect(['arc_ifc4.ifc', 'str_ifc4.ifc', 'est-v2.ifc', 'arq_01.ifc', 'Torre_arc.ifc'].map(of)).toEqual(['A', 'S', 'S', 'A', 'A'])
    expect(['arc-de-triomf.ifc', 'san_jose.ifc', 'arc.ifc', 'est.ifc', 'San_Jose_v2.ifc'].map(of)).toEqual(['X', 'X', 'X', 'X', 'X'])
  })
  it('likeness: a version is not a difference, another number is', () => {
    expect(nameLikeness('Torre_ARQ_v03.ifc', 'Torre_ARQ_v04.ifc')).toBe(1)
    expect(nameLikeness('Torre ARQ 2026-12-01.ifc', 'Torre ARQ 21-12-2026.ifc')).toBe(1)
    expect(nameLikeness('Torre ARQ P01.ifc', 'Torre ARQ P02.ifc')).toBe(1)
    expect(nameLikeness('Bloque 1.ifc', 'Bloque 2.ifc')).toBe(0.5)
    expect(nameLikeness('Torre_ARQ_v3.ifc', 'Torre_EST_v1.ifc')).toBe(0.4)
    expect(nameLikeness('BCN-IVO-ZZ-XX-M3-A-0001-P01.ifc', 'BCN-IVO-ZZ-XX-M3-S-0001-P01.ifc')).toBe(0.4)
    expect(nameLikeness('Casa.ifc', 'Torre.ifc')).toBe(0)
    expect(nameLikeness('v1.ifc', 'v2.ifc')).toBe(0)
  })
  it('a name for the new project', () => {
    const name = (fileName: string, projectName = ''): string => suggestName({ fileName, projectName })
    // The discipline is not part of the project's name, only after a separator.
    expect(name('a.ifc', 'Hotel Vela, Barcelona - Architecture')).toBe('Hotel Vela, Barcelona')
    expect(name('a.ifc', 'Hospital (Estructura)')).toBe('Hospital')
    expect(name('a.ifc', 'Torre - Sant Pau')).toBe('Torre - Sant Pau')
    expect(name('a.ifc', 'Escuela de Arquitectura')).toBe('Escuela de Arquitectura')
    expect(name('x.ifc', 'Duplex Apartment')).toBe('Duplex Apartment')
    expect(name('Torre_Norte_ARQ_v03.ifc')).toBe('Torre Norte')
    expect(name('Hospital Sant Pau - EST - 2026-12-01 (2).ifc')).toBe('Hospital Sant Pau')
    expect(name('Instituto Fontana_San Juan_EST_v2.ifc')).toBe('Instituto Fontana Juan')
    expect(name('CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc')).toBe('CASA')
    expect(name('ARQ_v3.ifc')).toBe('ARQ_v3')
    expect(name('a.ifc')).toBe('a.ifc')
  })
})

describe('where it goes', () => {
  it('another project code is another project, even when there is only one to choose', () => {
    const p = make('Duplex', [['CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc', {}]])
    expect(proposeIntake([p], file('HOSP-IVO-ZZ-XX-M3-A-0001-P01.ifc'))).toMatchObject({ kind: 'new', foreign: true })
    // Without a code in both names there is nothing to tell them apart by: it is asked.
    expect(proposeIntake([p], file('nave.ifc')).kind).toBe('ask')
    expect(proposeIntake([make('Duplex', [['duplex.ifc', {}]])], file('HOSP-IVO-ZZ-XX-M3-A-0001-P01.ifc')).kind).toBe('ask')
  })
  it('its own IfcProject and no word in common: said, and never when something is shared or cannot be looked at', () => {
    const p = make('Casa del muro', [['NAVE-IVO-ZZ-XX-M3-A-0001-P01.ifc', { gid: 'g1' }]]), why = (o: Partial<FileFacts>, name = 'LAN_Campus.ifc', to = p): unknown => { const r = proposeIntake([to], file(name, o)); return r.kind === 'ask' ? r.candidates[0].reasons : r.kind }
    expect(why({ projectGid: 'g2', projectName: 'School' })).toEqual(['nothing-shared'])
    expect(why({ projectGid: 'g2', projectName: 'Casa del muro' })).toEqual(['only-project'])
    expect(why({ projectGid: null, projectName: 'School' })).toEqual(['only-project'])
    expect(why({ projectGid: 'g2' }, 'LAN.ifc', make('Casa del muro', [['a.ifc', {}]]))).toEqual(['only-project'])
  })
  it('a house copied to make the next one: its elements do not say that it is the same', () => {
    const p = make('Casa del muro', [['CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc', { gid: 'g1' }]]), known = new Map([[last(p), new Set(ids('n'))]]), of = (name: string, gid: string | null, projectName = 'Casa gemela'): unknown => { const r = proposeIntake([p], file(name, { projectGid: gid, projectName }), known); return r.kind === 'ask' ? r.candidates[0].reasons : r.kind }
    expect(of('OTRA-IVO-ZZ-XX-M3-A-0001-P01.ifc', 'g2')).toEqual(['same-elements', 'copied'])
    // Its own code, its own IfcProject, or one that cannot be looked at: it is the next version, as always.
    expect([of('CASA-IVO-ZZ-XX-M3-A-0001-P02.ifc', 'g2'), of('OTRA-IVO-ZZ-XX-M3-A-0001-P01.ifc', 'g1'), of('OTRA-IVO-ZZ-XX-M3-A-0001-P01.ifc', null), of('muro final.ifc', 'g2')]).toEqual(['sure', 'sure', 'sure', 'sure'])
    // Once the new one exists, its other models go to it and nobody asks.
    const q = make('OTRA', [['OTRA-IVO-ZZ-XX-M3-A-0001-P01.ifc', { gid: 'g2' }]]), both = new Map([...known, [last(q), new Set(ids('n'))]])
    expect(picked(proposeIntake([p, q], file('OTRA-IVO-ZZ-XX-M3-A-0001-P02.ifc', { projectGid: 'g2' }), both))).toEqual(['sure', q.id, '', false, 'v2'])
  })
  it('the first file does not say its discipline: another one can still come in', () => {
    const p = make('Oficinas', [['Oficinas.ifc', {}]]), r = proposeIntake([p], file('Oficinas-EST.ifc'))
    expect(picked(r)).toEqual(['ask', `${p.id}/S`, `${p.id}/`])
    // What it is made of says it: then it is a new chain, as with a name that does.
    const q = make('Oficinas', [['Oficinas.ifc', { trade: 'A' }]])
    expect(chainFor(q, 'S')).toEqual({ stream: 'S', isNew: true })
    expect(chainFor(q, 'A')).toEqual({ stream: '', isNew: false })
    // The same elements: it is the same model, whatever its name says now.
    expect(proposeIntake([p], file('Oficinas-EST.ifc'), new Map([[last(p), new Set(ids('n'))]]))).toMatchObject({ kind: 'sure', pick: { stream: '' } })
  })
  it('another option is asked, never taken for the next version', () => {
    const p = make('Casa', [['Casa_ARQ_v2.ifc'], ['Casa_ARQ_v3.ifc']]), known = new Map([[last(p), new Set(ids('n'))]])
    const r = proposeIntake([p], file('Casa_ARQ_opcionB.ifc'), known)
    expect(r).toMatchObject({ kind: 'ask', candidates: [{ stream: '~oB', newStream: true, as: 'option', label: 'B1', afterId: last(p) }, { stream: '', as: 'next', label: 'v3' }, { stream: '~p2', as: 'part', label: 'v1' }] })
    // Once it is there, its next version finds its place, and so does the current one's.
    const [list] = addDelivery([p], p.id, { fileName: 'Casa_ARQ_opcionB.ifc', size: 1, sha256: 'b1', score: 80, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: checkKey(CHECK), stream: '~oB' }, null)
    expect(picked(proposeIntake(list, file('Casa_ARQ_opcionB_v2.ifc')))).toEqual(['sure', p.id, '~oB', false, 'B2'])
    expect(picked(proposeIntake(list, file('Casa_ARQ_v4.ifc'), known))).toEqual(['sure', p.id, '', false, 'v3'])
    expect(proposeIntake(list, file('Casa_ARQ_opcionC.ifc'), known)).toMatchObject({ kind: 'ask', candidates: [{ stream: '~oC', as: 'option' }, { stream: '~oB' }, { stream: '' }, { stream: '~p2' }] })
    // Every file of this project says option A: that is its name, not another option.
    const q = make('Patio', [['Patio opción A v1.ifc']])
    expect(proposeIntake([q], file('Patio opción A v2.ifc'), new Map([[last(q), new Set(ids('n'))]]))).toMatchObject({ kind: 'sure', pick: { stream: '' } })
  })
  it('an option without a name of its own: with one being tried, it asks which', () => {
    const p = make('Casa', [['Casa_ARQ_v2.ifc'], ['Casa_ARQ_v3.ifc', { stream: '~oA' }]])
    expect(proposeIntake([p], file('Casa_ARQ_v4.ifc'), new Map([[last(p), new Set(ids('n'))]]))).toMatchObject({ kind: 'ask', candidates: [{ stream: '', as: 'next' }, { stream: '~oA', as: 'next', label: 'A2' }, { stream: '~oB', as: 'option' }] })
  })
  it('another building is another part, unless it is made of the same elements', () => {
    const p = make('Casa', [['Casa_EST_edificio1.ifc']]), f = file('Casa_EST_edificio2.ifc', { sample: ids('z') }), r = proposeIntake([p], f)
    expect(r).toMatchObject({ kind: 'ask', candidates: [{ stream: '~p2', newStream: true, as: 'part', label: 'v1', afterId: null }, { stream: '', as: 'next' }, { as: 'option' }] })
    expect(proposeIntake([p], file('Casa_EST_edificio2.ifc'), new Map([[last(p), new Set(ids('n'))]]))).toMatchObject({ kind: 'sure', pick: { stream: '' } })
  })
  it('the same bytes are a twin, in an archived project too', () => {
    const p = make('Torre', [['a.ifc', { sha256: 'new' }]])
    expect(proposeIntake([p], file('b.ifc'))).toEqual({ kind: 'twin', projectId: p.id, deliveryId: last(p), label: 'v1' })
    expect(proposeIntake(setArchived([p], p.id, true), file('b.ifc')).kind).toBe('twin')
    // The project asks for something else now: the same file can be checked again.
    expect(picked(proposeIntake([{ ...p, check: { kind: 'profile', id: 'basic' } }], file('b.ifc')))).toEqual(['sure', p.id, '', false, 'v2'])
  })
  it('elements in common win over the name and the project id', () => {
    const a = make('Aa', [['tower.ifc', { gid: 'P' }]]), b = make('Bb', [['other.ifc']])
    const known = new Map([[last(a), new Set(ids('z'))], [last(b), new Set([...ids('n').slice(0, 30), 'x'])]])
    expect(picked(proposeIntake([a, b], file('tower_v2.ifc', { projectGid: 'P' }), known))).toEqual(['sure', b.id, '', false, 'v2'])
    // But a container code that says the opposite is a question.
    const c = make('Cc', [['CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc']])
    expect(proposeIntake([c, b], file('CASA-IVO-ZZ-XX-M3-A-0001-P02.ifc'), known).kind).toBe('ask')
  })
  it('ids made again in each export: the name and the project id are enough when nobody else has the elements', () => {
    const p = make('Torre', [['Torre_v1.ifc', { gid: 'P' }]])
    expect(proposeIntake([p], file('Torre_v2.ifc', { projectGid: 'P' }), new Map([[last(p), new Set(ids('z'))]])).kind).toBe('sure')
  })
  it('the same container code is sure; another number is another model', () => {
    const p = make('Casa', [['CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc']]), q = make('Otra', [['OTRA-IVO-ZZ-XX-M3-A-0001-P01.ifc']])
    expect(picked(proposeIntake([p, q], file('CASA-IVO-ZZ-XX-M3-A-0001-P02.ifc')))).toEqual(['sure', p.id, '', false, 'v2'])
    expect(proposeIntake([p, q], file('CASA-IVO-ZZ-XX-M3-A-0002-P01.ifc')).kind).not.toBe('sure')
    // Nor with the same elements inside: renamed, or one that has the other in it. Only somebody knows.
    expect(proposeIntake([p, q], file('CASA-IVO-ZZ-XX-M3-A-0002-P01.ifc'), new Map([[last(p), new Set(ids('n'))]])).kind).toBe('ask')
    const same = make('Copia', [['CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc']])
    expect(proposeIntake([p, same], file('CASA-IVO-ZZ-XX-M3-A-0001-P02.ifc')).kind).toBe('ask')
  })
  it('one IfcProject for all disciplines: the name says which chain', () => {
    const p = make('Torre', [['Torre_ARQ_v1.ifc', { gid: 'P' }], ['Torre_EST_v1.ifc', { gid: 'P', stream: 'S' }]])
    expect(picked(proposeIntake([p], file('Torre_EST_v2.ifc', { projectGid: 'P' })))).toEqual(['sure', p.id, 'S', false, 'v2'])
    expect(picked(proposeIntake([p], file('Torre_ARQ_v2.ifc', { projectGid: 'P' })))).toEqual(['sure', p.id, '', false, 'v2'])
    expect(picked(proposeIntake([p], file('Torre_HVAC_v1.ifc', { projectGid: 'P' })))).toEqual(['sure', p.id, 'M', true, 'v1'])
  })
  it('the same project id with another number or trade in the name is a question', () => {
    const p = make('Torre', [['Torre_1.ifc', { gid: 'P' }]])
    expect(proposeIntake([p], file('Torre_2.ifc', { projectGid: 'P' })).kind).toBe('ask')
    expect(proposeIntake([p], file('Torre_1_rev2.ifc', { projectGid: 'P' })).kind).toBe('sure')
    const q = make('Nave', [['Nave_ARQ_v1.ifc', { gid: 'Q' }]])
    expect(proposeIntake([q], file('Nave_INST_v1.ifc', { projectGid: 'Q' })).kind).toBe('ask')
  })
  it('a project id alone, from a template, is not enough', () => {
    const p = make('Torre', [['Torre_ARQ_v1.ifc', { gid: 'P' }]])
    expect(picked(proposeIntake([p], file('Mercado_ARQ_v1.ifc', { projectGid: 'P' })))).toEqual(['ask', `${p.id}/`])
    expect(proposeIntake([p, make('Otro', [['Otro.ifc', { gid: 'P' }]])], file('x_ARQ.ifc', { projectGid: 'P' })).kind).toBe('ask')
  })
  it('a name alone, or being the only project, is a question', () => {
    const p = make('Torre', [['Torre_v1.ifc']]), q = make('Casa', [['Casa_v1.ifc']])
    expect(picked(proposeIntake([p, q], file('Torre_v2.ifc')))).toEqual(['ask', `${p.id}/`])
    expect(proposeIntake([p], file('nave.ifc'))).toMatchObject({ kind: 'ask', newName: 'nave', candidates: [{ reasons: ['only-project'] }] })
    expect(proposeIntake([p, q], file('nave.ifc')).kind).toBe('new')
    expect(proposeIntake([], file('nave_EST.ifc'))).toEqual({ kind: 'new', discipline: 'S', newName: 'nave' })
  })
  it('archived projects are not proposed', () => {
    const p = make('Torre', [['Torre_v1.ifc', { gid: 'P' }]])
    expect(proposeIntake(setArchived([p], p.id, true), file('Torre_v2.ifc', { projectGid: 'P' })).kind).toBe('new')
  })
})

describe('the chain of a project from before', () => {
  it('stays one chain whatever its files are called', () => {
    const p = make('Mixto', [['Mixto_ARQ_v1.ifc'], ['Mixto_EST_v1.ifc'], ['Mixto_ARQ_v2.ifc']])
    expect(chainDiscipline(p)).toBe('A')
    expect([chainFor(p, 'A'), chainFor(p, 'X'), chainFor(p, 'M')]).toEqual([{ stream: '', isNew: false }, { stream: '', isNew: false }, { stream: 'M', isNew: true }])
    const silent = make('Nave', [['nave_1.ifc']])
    expect([chainFor(silent, 'S'), chainFor(make('Vacío'), 'S')]).toEqual([{ stream: '', isNew: false }, { stream: '', isNew: false }])
  })
  it('what the file is made of helps when the name is silent, and is never enough to be sure of a new chain', () => {
    const p = make('Torre', [['Torre_ARQ_v1.ifc', { gid: 'P' }]])
    const r = proposeIntake([p], file('Torre.ifc', { projectGid: 'P', discipline: 'S' }))
    expect(r).toMatchObject({ kind: 'ask', discipline: 'S', candidates: [{ stream: 'S', newStream: true, afterId: null }] })
  })
})
