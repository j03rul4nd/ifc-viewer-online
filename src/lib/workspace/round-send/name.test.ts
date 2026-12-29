// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { chainText } from '../../../components/workspace/sections/round/words'
import { roundT } from '../../../components/workspace/sections/round/strings'
import { createProject, type Delivery, type Project } from '../projects/model'
import { versionName } from './name'
import { LANGS, trFor } from './strings'

const del = (stream: string, label: string, fileName: string): Delivery => ({ id: `${stream}${label}`, label, at: '2026-12-01T10:00:00.000Z', fileName, size: 1, sha256: 'x', score: 80, total: 0, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: 'k', ...(stream ? { stream } : {}) })
const p: Project = { ...createProject([], { name: 'School', client: '', check: { kind: 'profile', id: 'quality' } })[1]!, id: 'p', deliveries: [del('', 'v1', 'BW_FAC_1.ifc'), del('', 'v2', 'BW_FAC_2.ifc'), del('~p2', 'v2', 'BW_INT_2.ifc'), del('S', 'v2', 'BW_STR_2.ifc'), del('S~oB', 'B1', 'BW_STR_B.ifc'), del('L~p2', 'v1', 'BW_LAN_X.ifc')], lines: [{ id: '~p2', name: 'INT', at: '' }, { id: 'S~oB', name: 'madera', at: '' }] }

describe('the name of a version', () => {
  it('is the one of the screens, in every language', () => {
    for (const lang of ['en', ...LANGS]) for (const d of p.deliveries) expect([lang, versionName(trFor(lang), p, d)]).toEqual([lang, `${chainText((t, v) => roundT(lang, t, v), p, d)} · ${d.label}`])
  })
  it('tells apart two models of one discipline and one version', () => {
    expect(p.deliveries.slice(1, 5).map((d) => versionName(trFor('es'), p, d))).toEqual(['Arquitectura · FAC · v2', 'Arquitectura · INT · v2', 'Estructura · v2', 'Estructura · Opción B «madera» · B1'])
  })
  it('one whose discipline nobody knows is called by its file, not a part of the first one', () => {
    const q: Project = { ...p, lines: [], deliveries: [del('', 'v1', 'NAVE-IVO-ZZ-XX-M3-S-0001-P01.ifc'), del('~p2', 'v1', 'fachada utm.ifc')] }
    expect([versionName(trFor('es'), q, q.deliveries[1]), chainText((t, v) => roundT('es', t, v), q, q.deliveries[1])]).toEqual(['fachada utm · v1', 'fachada utm'])
  })
})
