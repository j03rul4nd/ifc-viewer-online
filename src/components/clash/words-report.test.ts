import { describe, expect, it } from 'vitest'
import type { ClashElement, ClashResult } from '../../lib/clash/model'
import { DUPLICATE_TEST } from '../../lib/clash/quality'
import { clashReportHtml, clashSentence, DICT, SHEET } from './words-report'

const el = (category: string, name: string, o: Partial<ClashElement> = {}): ClashElement => ({ index: 0, modelId: 'm', fileName: 'pipes.ifc', discipline: 'P', localId: 1, category, storey: 'Planta 0', system: '', name, guid: name, ...o })
const stair = el('IFCSTAIR', 'E-0.02', { modelId: 's', fileName: 'structure.ifc', discipline: 'S', localId: 2 })
const hit = (o: Partial<ClashResult> = {}): ClashResult => ({ key: 'k1', test: 't', kind: 'hard', a: el('IFCPIPESEGMENT', 'Q-0.03'), b: stair, distance: 0, depth: 0.12, point: [0, 0, 0], ...o })
const html = (o: Partial<Parameters<typeof clashReportHtml>[0]> = {}): string => clashReportHtml({ lang: 'es', files: ['pipes.ifc', 'structure.ifc'], results: [hit()], records: {}, now: new Date('2026-12-28T12:00:00Z'), ...o })

describe('the report of the clashes in words', () => {
  it('each clash is a sentence, and its codes go under it', () => {
    expect(clashSentence(hit(), 'es')).toMatch(/tubería.*escalera/i); expect(clashSentence(hit(), 'es')).not.toMatch(/Q-0|E-0|[{}]|×/)
    const t = html(); expect(t).toContain('1 por resolver'); expect(t).toContain('Se meten 12 cm uno en otro'); expect(t).toContain('Q-0.03'); expect(t).toContain('28 de diciembre de 2026')
  })
  it('what is only near is not said to cross, and what is drawn twice is said so', () => {
    const near = hit({ kind: 'clearance', depth: 0, distance: 0.03 }); expect(clashSentence(near, 'es')).toMatch(/demasiado cerca/); expect(html({ results: [near] })).toContain('Hay 3 cm entre los dos')
    const twice = hit({ test: DUPLICATE_TEST, b: el('IFCPIPESEGMENT', 'Q-0.03b', { localId: 9 }) }); expect(clashSentence(twice, 'es')).toMatch(/dos veces/); expect(html({ results: [twice] })).not.toContain('Se meten')
  })
  it('two pieces that cross are one problem, not also "too close"; what somebody wrote on the other row stays', () => {
    const near = hit({ key: 'n1', kind: 'clearance', depth: 0, a: stair, b: el('IFCPIPESEGMENT', 'Q-0.03') }), left = { status: 'approved' as const, firstSeen: '', lastSeen: '' }
    const t = html({ results: [near, hit()] }); expect(t).toContain('1 por resolver'); expect(t).not.toContain('demasiado cerca')
    const kept = html({ results: [near, hit()], records: { k1: left } }); expect(kept).toContain('0 por resolver'); expect(kept).toContain('1 se deja como está')
    expect(html({ results: [near, hit()], records: { n1: { ...left, status: 'active', note: 'Mirar la abrazadera' } } })).toContain('Mirar la abrazadera')
    expect(html({ results: [near, hit()], records: { k1: { ...left, status: 'resolved' } } })).toContain('demasiado cerca')
    expect(html({ results: [near] })).toContain('demasiado cerca')
  })
  it('money is there only when it is asked for, and nobody missing is not listed', () => {
    expect(html()).not.toMatch(/€|[Ss]in asignar/); expect(html({ costs: true })).toMatch(/≈ .*€.*una estimación/)
    expect(html({ records: { k1: { status: 'active', firstSeen: '', lastSeen: '', assignee: 'Leo', due: '2027-01-08' } } })).toContain('Lo lleva Leo · Para el 8 de enero de 2027')
  })
  it('counts what is left, and what is solved or left as it is, apart', () => {
    const l = [hit(), hit({ key: 'k2', depth: 0.3 }), hit({ key: 'k3' })], t = html({ results: l, shots: { k1: 'data:image/jpeg;base64,AA' }, records: { k3: { status: 'approved', firstSeen: '', lastSeen: '' }, gone: { status: 'resolved', firstSeen: '', lastSeen: '' } } })
    expect(t).toContain('2 por resolver'); expect(t).toContain('1 ya resuelto'); expect(t).toContain('1 se deja como está'); expect(t.match(/<section/g)).toHaveLength(1); expect(t).toContain('Los demás')
  })
  it('names of the files cannot write in the page, and only a picture is a logo', () => {
    const bad = '<img src=x onerror=1>', t = html({ files: [bad], results: [hit({ a: el('IFCPIPESEGMENT', bad, { storey: bad }) })], logo: 'javascript:1' }); expect(t).not.toContain('<img'); expect(html({ logo: 'data:image/png;base64,iVBORw0KGgo=' })).toContain('class="logo"')
  })
  it('all the words are in the ten languages', () => {
    for (const row of SHEET.trim().split('\n')) { const c = row.split('|'); expect(c, row.slice(0, 40)).toHaveLength(10); const holes = (s: string): string => [...new Set(s.match(/\{\{\w+\}\}/g) ?? [])].sort().join(); for (const x of c) { expect(x.trim()).not.toBe(''); expect(holes(x)).toBe(holes(c[0])) } }
    for (const lang of ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']) { const t = html({ lang, costs: true }); expect(t).not.toMatch(/\{\{|undefined/); if (lang !== 'en') expect(t).not.toContain('still to be solved') }
    expect(Object.keys(DICT)).toHaveLength(13)
  })
})
