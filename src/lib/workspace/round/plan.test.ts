import { describe, expect, it } from 'vitest'
import { addDelivery, checkKey, createProject, type CheckedFile, type Project } from '../projects/model'
import { allIds } from './facts'
import { arrange, freeName, guessPlan, guessSet, inOrder, olderThan, revisionOf, type Guess, type PlanFile, retarget } from './plan'
import type { FileFacts } from './types'

const CHECK = { kind: 'profile' as const, id: 'quality' }
let n = 0
const make = (name: string, files: Array<[string, Partial<CheckedFile>?]> = []): Project => {
  let [list, p] = createProject([], { name, check: CHECK })
  for (const [fileName, o] of files) [list] = addDelivery(list, p!.id, { fileName, size: 1, sha256: `s${n++}`, score: 80, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: checkKey(CHECK), ...o }, null)
  return list[0]
}
const els = (k: string): string[] => Array.from({ length: 40 }, (_, i) => `${k}${i}`)
let key = 0
/** `k`: whose elements it has. */
const file = (fileName: string, k: string, o: Partial<FileFacts> = {}): PlanFile => ({ key: ++key, ids: new Set(els(k)), facts: { fileName, size: 1, sha256: `f${key}`, schema: 'IFC4', projectGid: null, projectName: '', sample: els(k), ...o } })
const none = new Map<string, ReadonlySet<string>>()
/** "Duplex: CASA-P01 v1, CASA-P02 v2 / …" */
const told = (projects: Project[], files: PlanFile[], g: Guess): string[] => {
  const rows = arrange(projects, g.projects, files, g.choice, g.streams)
  return [...new Set(rows.map((r) => r.to))].map((id) => `${[...projects, ...g.projects].find((p) => p.id === id)!.name}: ${rows.filter((r) => r.to === id).map((r) => `${files.find((f) => f.key === r.key)!.facts.fileName.replace(/\.ifc$/, '')} ${r.stream}${r.label}`).join(', ')}`)
}

describe('a folder with several buildings', () => {
  it('a building made from another, dropped whole: a project of its own, and one look before it is made', () => {
    const p = make('Casa del muro', [['CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc', { gid: 'g1' }]]), of = (t: string, k: string): PlanFile => file(`OTRA-IVO-ZZ-XX-M3-${t}-0001-P01.ifc`, k, { projectGid: 'g2', projectName: 'Casa gemela' }), fs = [of('A', 'c'), of('S', 's')], known = new Map([[p.deliveries[0].id, new Set(els('c'))]])
    const g = guessPlan([p], fs, known); expect([g.clear, g.projects.length, new Set(g.choice.values()).size, [...g.choice.values()].includes(p.id)]).toEqual([false, 1, 1, false])
    // On the project itself it stays there, and it is asked.
    const h = guessPlan([p], fs, known, p.id); expect([h.clear, h.doubts.get(fs[0].key)]).toEqual([false, ['same-elements', 'copied']])
  })
  const HOUSE = 'CASA-IVO-ZZ-XX-M3-A-0001', CLINIC = 'HOSP-IVO-ZZ-XX-M3-A-0001'
  it('the real one: a house and a hospital, never in one project', () => {
    const fs = [
      file(`${CLINIC}-P02.ifc`, 'h', { projectName: 'Clinic' }), file(`${HOUSE}-P03.ifc`, 'c', { projectName: 'Duplex' }), file(`${HOUSE}-P02.ifc`, 'c', { projectName: 'Duplex' }),
      file(`${HOUSE}-P01.ifc`, 'c', { projectName: 'Duplex' }), file(`${CLINIC}-P01.ifc`, 'h', { projectName: 'Clinic' }),
    ]
    const g = guessPlan([], fs, none)
    expect(told([], fs, g)).toEqual([`Duplex: ${HOUSE}-P01 v1, ${HOUSE}-P02 v2, ${HOUSE}-P03 v3`, `Clinic: ${CLINIC}-P01 v1, ${CLINIC}-P02 v2`])
    expect([g.clear, g.doubts.size]).toEqual([false, 0])
  })
  it('names that say nothing: the elements put them together', () => {
    const fs = [file('modelo final.ifc', 'c'), file('entregado al cliente.ifc', 'c'), file('nave.ifc', 'n')]
    expect(told([], fs, guessPlan([], fs, none)).length).toBe(2)
  })
  it('one with a name of its own among the others does not go first, and it is said that it may be another solution', () => {
    const fs = [file('casa pasillo Marta.ifc', 'c'), file(`${HOUSE}-P01.ifc`, 'c'), file(`${HOUSE}-P02.ifc`, 'c')], g = guessPlan([], fs, none), rows = arrange([], g.projects, fs, g.choice, g.streams)
    expect(rows.map((r) => fs.find((f) => f.key === r.key)!.facts.fileName)).toEqual([`${HOUSE}-P01.ifc`, `${HOUSE}-P02.ifc`, 'casa pasillo Marta.ifc'])
    expect([...g.doubts]).toEqual([[fs[0].key, expect.arrayContaining(['same-elements', 'own-name'])]])
  })
  it('two buildings of one template do not share a name', () => {
    const fs = [file('Bloque Norte.ifc', 'a', { projectName: 'Plantilla' }), file('Escuela.ifc', 'b', { projectName: 'Plantilla' })]
    expect(guessPlan([], fs, none).projects.map((p) => p.name)).toEqual(['Plantilla', 'Escuela'])
    expect(freeName([{ name: 'escuela' }], { fileName: 'Escuela.ifc', projectName: '' })).toBe('Escuela 2')
  })
  it('names that only change in the discipline are one building, and it is said', () => {
    const of = (t: string, k: string, name: string): PlanFile => file(`${t}.ifc`, k, { projectName: name })
    const fs = [of('A-architecture', 'a', 'Obra Sur arq'), of('A-structure', 's', 'Obra Sur est'), of('B-installations', 'i', 'Obra Sur ins')], g = guessPlan([], fs, none)
    expect(g.projects.map((p) => p.name)).toEqual(['Obra Sur']); expect(new Set(g.choice.values()).size).toBe(1); expect(g.clear).toBe(false)
    expect(arrange([], g.projects, fs, g.choice, g.streams).map((r) => r.label)).toEqual(['v1', 'v1', 'v1']); expect([...g.doubts.values()]).toEqual([['similar-name'], ['similar-name']])
    // Also when the names of the files are enough to put them together.
    expect(guessPlan([], [of('A-architecture-x', 'a', 'Torre mapa arq'), of('A-structure-x', 's', 'Torre mapa est')], none).projects.map((p) => p.name)).toEqual(['Torre mapa'])
    // The same discipline twice are two buildings; another name is another building; a name that is only a discipline names nothing.
    expect(guessPlan([], [of('Norte structure', 'a', 'Torre Est'), of('Escuela structure', 'b', 'Torre Est')], none).projects).toHaveLength(2)
    expect(guessPlan([], [of('A-architecture', 'a', 'Obra Sur arq'), of('A-structure', 's', 'Obra Norte est')], none).projects).toHaveLength(2)
    expect(guessPlan([], [of('x-architecture', 'a', 'ARQ'), of('y-structure', 's', 'EST')], none).projects).toHaveLength(2)
  })
  it('three disciplines of one building are one project with three chains', () => {
    const fs = ['A', 'S', 'M'].map((d) => file(`TORR-IVO-ZZ-XX-M3-${d}-0001-P01.ifc`, d, { projectName: 'Torre' })), g = guessPlan([], fs, none)
    expect(told([], fs, g)).toHaveLength(1)
    expect(arrange([], g.projects, fs, g.choice, g.streams).map((r) => r.label)).toEqual(['v1', 'v1', 'v1'])
  })
})

describe('what is already there', () => {
  it('next versions of what exists: nothing to ask', () => {
    const p = make('Casa', [['CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc']]), fs = [file('CASA-IVO-ZZ-XX-M3-A-0001-P03.ifc', 'c'), file('CASA-IVO-ZZ-XX-M3-A-0001-P02.ifc', 'c')], g = guessPlan([p], fs, none)
    expect([g.clear, told([p], fs, g)]).toEqual([true, ['Casa: CASA-IVO-ZZ-XX-M3-A-0001-P02 v2, CASA-IVO-ZZ-XX-M3-A-0001-P03 v3']])
  })
  it('an older one is said, not taken as the newest without a word', () => {
    const p = make('Casa', [['CASA-IVO-ZZ-XX-M3-A-0001-P03.ifc']]), fs = [file('CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc', 'c')], g = guessPlan([p], fs, none)
    expect(g.clear).toBe(false)
    expect([g.choice.get(fs[0].key), g.aside]).toEqual([null, [{ key: fs[0].key, why: 'older', of: 'v1', projectId: p.id }]])
    expect(arrange([p], g.projects, fs, new Map([[fs[0].key, p.id]]))[0]).toMatchObject({ label: 'v2', older: 'v1' })
    expect(olderThan(p, '', 'OTRO-IVO-ZZ-XX-M3-A-0001-P01.ifc')).toBeNull()
    // Also when a file with a name of its own came after that one.
    const q = make('Casa', [['CASA-IVO-ZZ-XX-M3-A-0001-P02.ifc'], ['casa pasillo Marta.ifc']]); expect([olderThan(q, '', 'CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc')?.label, olderThan(q, '', 'CASA-IVO-ZZ-XX-M3-A-0001-P03.ifc')]).toEqual(['v1', null])
  })
  it('in one go: the one whose name says option B is another option, and not the first version', () => {
    const fs = [file('CASA-IVO-ZZ-XX-M3-A-0001-P01-opcion-B.ifc', 'c'), file('CASA-IVO-ZZ-XX-M3-A-0001-P02.ifc', 'c')], g = guessPlan([], fs, none)
    expect([g.clear, arrange([], g.projects, fs, g.choice, g.streams).map((r) => `${r.stream} ${r.label} ${fs.find((f) => f.key === r.key)!.facts.fileName.slice(25)}`)]).toEqual([false, [' v1 P02.ifc', '~oB B1 P01-opcion-B.ifc']])
  })
  it('the same bytes, here or twice in the folder, are left aside', () => {
    const p = make('Casa', [['casa.ifc', { sha256: 'same' }]]), fs = [file('casa.ifc', 'c', { sha256: 'same' }), file('x.ifc', 'x', { sha256: 'two' }), file('x (1).ifc', 'x', { sha256: 'two' })], g = guessPlan([p], fs, none)
    expect(g.aside.map((a) => [a.why, a.of])).toEqual([['twin', 'v1'], ['repeated', 'x.ifc']])
  })
  it('dropped on a project they go there, except the ones that say another code', () => {
    const p = make('Casa', [['CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc']]), fs = [file('CASA-IVO-ZZ-XX-M3-A-0001-P02.ifc', 'c'), file('sin codigo.ifc', 'z'), file('HOSP-IVO-ZZ-XX-M3-A-0001-P01.ifc', 'h')], g = guessPlan([p], fs, none, p.id)
    expect(fs.map((f) => g.choice.get(f.key))).toEqual([p.id, p.id, 'new:1'])
  })
  it('moved by the person: the versions are numbered again', () => {
    const fs = [file('a.ifc', 'a'), file('b.ifc', 'b')], g = guessPlan([], fs, none), one = [...g.choice.values()][0]
    expect(arrange([], g.projects, fs, new Map(fs.map((f) => [f.key, one])), g.streams).map((r) => r.label)).toEqual(['v1', 'v2'])
    expect(arrange([], g.projects, fs, new Map([[fs[0].key, null], [fs[1].key, one]]), g.streams)).toHaveLength(1)
  })
})

describe('two solutions in one folder', () => {
  it('the first is the project\'s, the second an option, and it is said before anything is added', () => {
    const fs = [file('Casa_ARQ_v4_opcionA.ifc', 'c'), file('Casa_ARQ_v4_opcionB.ifc', 'c')], g = guessPlan([], fs, none)
    expect(g.clear).toBe(false)
    expect(arrange([], g.projects, fs, g.choice, g.streams).map((x) => [x.stream, x.label])).toEqual([['', 'v1'], ['~oB', 'B1']])
    const next = retarget([], g.projects, fs, g.choice, g.streams, fs[1].key, 'next'), part = retarget([], g.projects, fs, g.choice, g.streams, fs[1].key, 'part')
    expect([next, part, retarget([], g.projects, fs, g.choice, g.streams, fs[1].key, 'option')]).toEqual(['', '~p2', '~oB'])
  })
  it('dropped on a project, a second building does not join the first one', () => {
    const p = make('Casa', [['Casa_EST_edificio1.ifc']]), fs = [file('Casa_EST_edificio2.ifc', 'z'), file('Casa_EST_edificio3.ifc', 'y')], g = guessPlan([p], fs, none, p.id)
    expect(g.clear).toBe(false)
    expect(arrange([p], g.projects, fs, g.choice, g.streams).map((x) => [x.stream, x.label])).toEqual([['~p2', 'v1'], ['~p3', 'v1']])
  })
})

describe('which one is newer', () => {
  const names = (l: string[], when: string[] = []): string[] => inOrder(l.map((x, i) => file(x, 'c', when[i] ? { exported: when[i] } : {}))).map((f) => f.facts.fileName.replace('.ifc', ''))
  it('by revision, by date, by export, and by name when nothing tells', () => {
    expect(names(['T-C01.ifc', 'T-P10.ifc', 'T-P02.ifc'])).toEqual(['T-P02', 'T-P10', 'T-C01'])
    expect(names(['T 21-12-2026.ifc', 'T 2026-11-30.ifc'])).toEqual(['T 2026-11-30', 'T 21-12-2026'])
    expect(names(['final.ifc', 'final bueno.ifc'], ['2026-12-01T10:00:00', '2026-12-05T10:00:00'])).toEqual(['final', 'final bueno'])
    expect(names(['T-P02-otros.ifc', 'T-P02.ifc', 'T-P01.ifc'])).toEqual(['T-P01', 'T-P02', 'T-P02-otros'])
    // One of them says nothing: the revision of the others is no measure for all.
    expect(names(['T v2.ifc', 'T.ifc'], ['2026-02-01T00:00:00', '2026-01-01T00:00:00'])).toEqual(['T', 'T v2'])
  })
  it('reads a revision only where there is one', () => {
    expect(['T-P02.ifc', 'T_v3.ifc', 'T rev03.ifc', 'Torre 2.ifc', 'casa.ifc'].map((x) => revisionOf(x)?.[1] ?? null)).toEqual([200, 300, 300, null, null])
  })
})

it('reads every identifier of a file, and nothing that is not one', () => {
  const g = '0123456789abcdefghijk_', b = new TextEncoder().encode(`#1=IFCWALL('${g}',#2,'It''s (''a'')',$);#2=IFCDOOR('${g.replace('0', 'Z')}',$);#3=IFCLABEL('too short');`)
  expect([...allIds(b)]).toEqual([g, g.replace('0', 'Z')])
})

describe('names by the rule of an office', () => {
  it('four models delivered in three phases: a chain each, whatever the code', () => {
    const codes = ['FAC', 'INT', 'LAN', 'STR'], fs = ['PHASE4', 'PHASE2', 'PHASE3'].flatMap((ph) => codes.map((c) => file(`BW_${c}_RVT25_${ph}.ifc`, c, { projectName: 'School', projectGid: c })))
    const g = guessPlan([], fs, none), rows = arrange([], g.projects, fs, g.choice, g.streams), of = (c: string): string[] => rows.filter((r) => fs.find((f) => f.key === r.key)!.facts.fileName.includes(`_${c}_`)).map((r) => `${r.stream}|${r.label}|${fs.find((f) => f.key === r.key)!.facts.fileName.slice(-5, -4)}`)
    expect(g.projects.length).toBe(1)
    for (const c of codes) { expect(of(c).map((x) => x.split('|').slice(1).join())).toEqual(['v1,2', 'v2,3', 'v3,4']); expect(new Set(of(c).map((x) => x.split('|')[0])).size).toBe(1) }
    expect(new Set(rows.map((r) => r.stream)).size).toBe(4)
    // The two of one discipline say which is which; the others need no word.
    expect([...new Set(rows.map((r) => `${r.discipline} ${r.part ?? ''}`.trim()))].sort()).toEqual(['A FAC', 'A INT', 'L', 'S'])
  })
  it('heating and ventilation of one template are not two versions of one model', () => {
    const fs = ['ARC', 'HZG', 'LFT', 'SAN'].map((c) => file(`FM_${c}_DigitalHub_v1.ifc`, c, { projectGid: c === 'ARC' ? 'a' : 'template' })), g = guessPlan([], fs, none), rows = arrange([], g.projects, fs, g.choice, g.streams)
    expect([g.projects.length, rows.map((r) => r.label), new Set(rows.map((r) => r.stream)).size]).toEqual([1, ['v1', 'v1', 'v1', 'v1'], 4])
  })
  it('a phase that is older than the one there is said, not taken as the newest', () => {
    const p = make('School', [['BW_FAC_RVT25_PHASE3.ifc']])
    expect(olderThan(p, '', 'BW_FAC_RVT25_PHASE2.ifc')?.label).toBe('v1')
    expect(olderThan(p, '', 'BW_FAC_RVT25_PHASE4.ifc')).toBeNull()
  })
})

describe('the first file makes the project, so it has to be of its own chain', () => {
  const at = (c: string, h: number, k = c): PlanFile => file(`BW_${c}_RVT25_PHASE4.ifc`, k, { projectGid: 'BW', projectName: 'School', exported: `2025-01-01T1${h}:00:00` })
  const rows = (fs: PlanFile[], out: string[] = []): string[] => {
    const g = guessPlan([], fs, none), choice = new Map([...g.choice].map(([k, to]) => [k, out.some((c) => fs.find((f) => f.key === k)!.facts.fileName.includes(c)) ? null : to] as const))
    return arrange([], g.projects, fs, choice, g.streams).map((r) => `${fs.find((f) => f.key === r.key)!.facts.fileName.split('_')[1]}:${r.stream} ${r.label}`)
  }
  it('whichever was exported first', () => {
    // The structure was exported before the front: it is still not the one that makes the project.
    expect(rows([at('STR', 1), at('LAN', 2), at('FAC', 3)])).toEqual(['FAC: v1', 'STR:S v1', 'LAN:L v1'])
    expect(rows([at('STR', 1), at('INT', 2), at('FAC', 3)])).toEqual(['FAC: v1', 'STR:S v1', 'INT:~p2 v1'])
  })
  it('and when the person leaves that one out, another discipline takes its place, with its versions together', () => {
    const v2 = file('BW_STR_RVT25_PHASE5.ifc', 'STR', { projectGid: 'BW', projectName: 'School', exported: '2025-02-01T11:00:00' })
    expect(rows([at('STR', 1), v2, at('FAC', 3)], ['FAC'])).toEqual(['STR: v1', 'STR: v2'])
    expect(rows([at('STR', 1), v2, at('LAN', 2), at('FAC', 3)], ['FAC'])).toEqual(['LAN: v1', 'STR:S v1', 'STR:S v2'])
  })
})

describe('models that were open together', () => {
  const A = 'NAVE-IVO-ZZ-XX-M3-A-0001-P01.ifc', S = 'NAVE-IVO-ZZ-XX-M3-S-0001-P01.ifc'
  it('are one project, also when one of them looks like another one that is kept', () => {
    const p = make('Campus', [['campus fachada.ifc', { sha256: 'same' }]]), fs = [file(A, 'a', { sha256: 'same' }), file(S, 's', { size: 9, projectName: 'Nave' })], g = guessSet([p], fs, none)
    expect([told([p], fs, g).length, g.projects.map((x) => x.name), g.aside, g.clear]).toEqual([1, ['Nave'], [], false]); expect(new Set(g.choice.values())).toEqual(new Set(['new:1']))
  })
  it('all of them already of one project: there, and nothing new is made', () => {
    const p = make('Nave', [[A, { sha256: 'x' }]]), fs = [file(A, 'a', { sha256: 'x' }), file('NAVE-IVO-ZZ-XX-M3-A-0001-P02.ifc', 'a')], g = guessSet([p], fs, none)
    expect(g.projects).toEqual([]); expect(g.aside[0]).toMatchObject({ why: 'twin', projectId: p.id, deliveryId: p.deliveries[0].id }); expect(g.choice.get(fs[1].key)).toBe(p.id)
  })
  it('two buildings of one discipline are two parts, never one the next version of the other', () => {
    const fs = [file('Torre Norte.ifc', 'n'), file('Torre Sur.ifc', 'z')], g = guessSet([], fs, none), rows = arrange([], g.projects, fs, g.choice, g.streams); expect(rows.map((r) => r.label)).toEqual(['v1', 'v1']); expect(new Set(rows.map((r) => r.stream)).size).toBe(2)
  })
  it('two versions open to compare them are two versions', () => { const fs = [file('Torre.ifc', 'n'), file('Torre v2.ifc', 'n')], g = guessSet([], fs, none); expect(arrange([], g.projects, fs, g.choice, g.streams).map((r) => r.label)).toEqual(['v1', 'v2']) })
})
