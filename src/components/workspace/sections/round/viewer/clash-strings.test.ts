import { describe, expect, it } from 'vitest'
import type { ClashCause, ClashElement, ClashRun, ClashSide, RoundClash } from '../../../../../lib/workspace/round-clash/types'
import { LANGS } from '../../projects/strings'
import { causeText, CLASH_DICT, CLASS_ROWS, clashT, classText, elementText, sideText } from './clash-strings'

const side = (stream: string, fileName = `${stream || 'x'}.ifc`): ClashSide => ({ deliveryId: `d${stream}`, stream, label: 'v1', fileName })
const beam: ClashElement = { d: 0, g: 'gB', n: 'V-12', c: 'IFCBEAM', s: 'P1' }, duct: ClashElement = { d: 1, g: 'gD', n: 'D-3', c: 'IFCDUCTSEGMENT', s: 'P1' }
const clash: RoundClash = { a: beam, b: duct, kind: 'hard', depth: 0.1, at: [0, 0, 0] }
const run = (sides = [side('S'), side('M')]): ClashRun => ({ v: 1, id: 'd', projectId: 'p', at: '', sides, clashes: [clash], total: 1, causes: [], notChecked: [], noShape: 0, tolerance: 0.01, ms: 1 })
const cause = (o: Partial<ClashCause>): ClashCause => ({ id: 'x', kind: 'single', clashes: [0], classes: ['IFCBEAM', 'IFCDUCTSEGMENT'], storeys: ['P1'], params: { n: 14, a: 1, b: 14, kindsB: 1, sideA: 0, sideB: 1 }, show: 0, ...o })
const all: Array<Partial<ClashCause>> = [
  { kind: 'moved-model', params: { by: 0.3, x: 0.3, y: 0, z: 0, twins: 20, n: 9, sideA: 0, sideB: 1 } }, { kind: 'duplicates', params: { n: 9, sideA: 0, sideB: 0 } },
  { kind: 'one-element', main: beam }, { kind: 'one-element', main: beam, params: { b: 14, kindsB: 3, sideA: 0, sideB: 1 } },
  { kind: 'repeated', params: { storeys: 3, where: 'height', typeA: 'F:HEB', typeB: 'D200', sideA: 0, sideB: 1 } }, { kind: 'repeated', params: { storeys: 3, where: 'plan', typeA: 'HEB', typeB: 'D200', sideA: 0, sideB: 1 } },
  { kind: 'same-pair' }, { kind: 'same-pair', storeys: [] }, { kind: 'single' },
  { kind: 'one-element', main: beam, classes: ['IFCGEOGRAPHICELEMENT', 'IFCWALL'] },
]

describe('words of the clashes', () => {
  it('every row is whole, with the same values in every language', () => {
    const params = (s: string): string => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join()
    for (const [en, row] of Object.entries(CLASH_DICT)) { expect(row, en).toHaveLength(LANGS.length); for (const t of row) { expect(t.trim(), en).not.toBe(''); expect(params(t), en).toBe(params(en)) } }
    for (const [k, row] of Object.entries(CLASS_ROWS)) { expect(row, k).toHaveLength(LANGS.length + 1); for (const t of row.slice(0, 7)) expect(t.split('/'), `${k} ${t}`).toHaveLength(2); for (const t of row) expect(t.trim()).not.toBe('') }
  })
  it('every kind says something whole in every language, and every row is used', () => {
    const asked = new Set<string>()
    for (const lang of ['en', ...LANGS]) {
      const t = clashT(lang), tr = Object.assign((text: string, vars?: Record<string, unknown>) => { asked.add(text); return t(text, vars) }, { lang: t.lang })
      for (const o of [...all, { kind: 'duplicates' as const, params: { sideA: 0, n: 1 } }, { kind: 'one-element' as const, main: beam, classes: ['IFCSLAB', 'IFCDUCTSEGMENT'] as [string, string] }]) for (const [at, text] of Object.entries(causeText(cause(o), run(), tr))) { if (at === 'why' && o.kind === 'single') { expect(text, 'one like no other has nothing more to say').toBe(''); continue } expect(text, `${lang} ${o.kind}`).not.toMatch(/\{\{|undefined|NaN|null| {2}/); expect(text.length).toBeGreaterThan(4) }
      // Nobody says on which level they are.
      for (const [x, y] of [['IFCDOOR', 'IFCCOLUMN'], ['IFCWINDOW', 'IFCBEAM'], ['IFCCOLUMN', 'IFCWINDOW'], ['IFCPIPESEGMENT', 'IFCSTAIRFLIGHT'], ['IFCSTAIR', 'IFCDUCTSEGMENT']]) { const r = run(), at = r.clashes[0]; r.clashes = [{ ...at, kind: 'hard', a: { ...at.a, c: x }, b: { ...at.b, c: y } }]; expect(causeText(cause({ kind: 'single', classes: [x, y], clashes: [0], show: 0 }), r, tr).title).not.toMatch(/undefined|\{\{/) }
      const bare = run(); bare.clashes = bare.clashes.map((c) => ({ ...c, a: { ...c.a, s: undefined }, b: { ...c.b, s: undefined } })); causeText(cause({ kind: 'same-pair', storeys: [] }), bare, tr)
      for (const s of 'ASMEPFCL') sideText(run([side(s)]), 0, tr)
    }
    expect(Object.keys(CLASH_DICT).filter((k) => !asked.has(k))).toEqual([]); expect([...asked].filter((k) => !CLASH_DICT[k])).toEqual([])
  })
  it('sounds like a person', () => {
    const es = (o: Partial<ClashCause>, r = run()) => causeText(cause(o), r, clashT('es-ES'))
    expect(es({ kind: 'one-element', main: beam })).toEqual({ title: 'La viga V-12 cruza 14 conductos', why: 'Un solo elemento está en todos estos choques. Quizá baste con moverlo o abrirle huecos.' })
    // Nobody moves a floor for a pipe.
    expect(es({ kind: 'one-element', main: beam, classes: ['IFCSLAB', 'IFCDUCTSEGMENT'] }).why).toBe('Un solo elemento está en todos estos choques. Quizá solo le falten los huecos.')
    expect(es(all[3]).title).toBe('La viga V-12 cruza 14 elementos de Climatización')
    expect(es(all[0]).title).toBe('El modelo de Climatización está desplazado 0,30 m respecto a Estructura')
    expect(es(all[4])).toMatchObject({ title: 'Vigas y conductos se cruzan igual en 3 plantas', why: expect.stringContaining('HEB y D200') })
    expect(es({}).title).toBe('La viga V-12 cruza el conducto D-3')
    // German has another article for what is crossed.
    expect(causeText(cause({}), run(), clashT('de')).title).toBe('Der Träger V-12 kreuzt den Luftkanal D-3')
    // One wall and another: whose each one is.
    const walls = run(); walls.clashes[0] = { ...walls.clashes[0], a: { ...walls.clashes[0].a, c: 'IFCWALL', n: 'M1' }, b: { ...walls.clashes[0].b, c: 'IFCWALLSTANDARDCASE', n: 'M2' } }
    expect(es({}, walls).title).toBe('El muro M1 (Estructura) cruza el muro M2 (Climatización)')
    // Both columns: then whose each one is.
    expect(es({ kind: 'same-pair', classes: ['IFCCOLUMN', 'IFCCOLUMN'] }).title).toBe('Pilares (Estructura) y pilares (Climatización) se cruzan 14 veces en P1')
    // What anybody understands is said as anybody says it, and also when the names are taken out.
    const door = run(), at = door.clashes[0]; door.clashes = [{ ...at, kind: 'hard', a: { ...at.a, c: 'IFCDOOR', n: 'D-1' }, b: { ...at.b, c: 'IFCCOLUMN', n: 'C-1' } }]
    const said = (r: typeof door): string => causeText(cause({ kind: 'single', classes: ['IFCDOOR', 'IFCCOLUMN'], clashes: [0], show: 0 }), r, clashT('es')).title
    expect(said(door)).toBe('Un pilar C-1 delante de una puerta D-1')
    expect(causeText(cause({ kind: 'one-element', main: beam }), run(), clashT('de')).title).toBe('Der Träger V-12 kreuzt 14 Luftkanäle')
    expect(causeText(cause({ kind: 'one-element', main: beam }), run(), clashT('en')).title).toBe('Beam V-12 crosses 14 ducts')
    // Its name says what it is: it is not said twice.
    expect(causeText(cause({ kind: 'one-element', main: { ...beam, n: 'Viga del pasillo' } }), run(), clashT('es')).title).toBe('Viga del pasillo cruza 14 conductos')
    expect(causeText(cause({ kind: 'one-element', main: { ...beam, n: 'Vigas-12' } }), run(), clashT('es')).title).toMatch(/^La viga Vigas-12 /)
  })
  it('names: the class nobody listed, the file when the discipline is not known or is twice', () => {
    expect(classText('es', 'IFCWALLSTANDARDCASE', 2)).toBe('muros'); expect(classText('es', 'IFCWALL', 'label')).toBe('muro'); expect(classText('fr', 'IFCLIGHTFIXTURE', 'label')).toBe('luminaire'); expect(classText('it', 'IFCSTAIR', 'label')).toBe('scala'); expect(classText('ca', 'IFCSTAIRFLIGHT', 'label')).toBe('escala'); expect(classText('en', 'IFCCURTAINWALL', 'label')).toBe('curtain wall'); expect(classText('es', 'IFCREACTORTHING', 'label')).toBe('IfcREACTORTHING'); expect(classText('ja', 'IfcBeam', 2)).toBe('梁')
    const tr = clashT('es')
    expect(sideText(run([side('', 'PRJ-ORG-ZZ-XX-M3-S-0001.ifc')]), 0, tr)).toBe('Estructura'); expect(sideText(run([side('', 'casa.ifc')]), 0, tr)).toBe('casa.ifc')
    // Its file says it inside, and its name does not.
    expect(sideText(run([{ ...side('', 'BW_FAC_RVT25_PHASE3.ifc'), t: 'A' }, side('S', 'x.ifc')]), 0, tr)).toBe('Arquitectura')
    expect(sideText(run([side('S', 'nave.ifc'), side('', 'PRJ-ORG-ZZ-XX-M3-S-0001.ifc')]), 0, tr)).toBe('nave.ifc')
    const two = [side('S', 'BW_STR_RVT25_PHASE4.ifc'), side('', 'BW_FAC_RVT25_PHASE4.ifc'), side('A~p2', 'BW_INT_RVT25_PHASE4.ifc')]
    expect([0, 1, 2].map((d) => sideText(run(two.map((x) => (x.stream ? x : { ...x, stream: 'A' }))), d, tr))).toEqual(['Estructura', 'Arquitectura · FAC', 'Arquitectura · INT'])
    // Neither says its discipline: still not the whole name of the file.
    // As the project calls them, before their files.
    expect([0, 1].map((d) => sideText(run([{ ...side('', 'a.ifc'), t: 'A', name: 'FAC' }, { ...side('~p2', 'b.ifc'), t: 'A', name: 'INT' }]), d, tr))).toEqual(['Arquitectura · FAC', 'Arquitectura · INT'])
    expect([1, 2].map((d) => sideText(run([two[0], two[1], { ...two[2], stream: '~p2' }]), d, tr))).toEqual(['FAC', 'INT'])
    expect(elementText({ ...beam, n: 'UB-Universal Beam:406x178x60UB:176733' })).toBe('406x178x60UB:176733'); expect(elementText({ ...beam, n: 'M_Nurse Station:Standard:631688' })).toBe('M_Nurse Station:631688'); expect(elementText({ ...beam, n: '' })).toBe('gB')
  })
})
