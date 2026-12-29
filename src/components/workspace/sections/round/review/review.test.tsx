// The review: what it says, how it goes through the list, and what it keeps.

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { lookOver, type ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { Decision, Print } from '../../../../../lib/workspace/decide/types'
import { classText } from '../viewer/clash-strings'
import { roundFromPath } from '../view'
import { ABSENT } from '../../../../../lib/workspace/projects/model'
import { sharedNow } from '../../../../../lib/workspace/share/number'
import { newIssue } from '../../../../../lib/workspace/issues/model'
import { asksText } from '../asks-text'
import { roundT } from '../strings'
import { reasonsOf, untouched } from './act'
import { byText, decidedIn, doneText } from './decided'
import { afterDoing, keepOrder, nextLeft, startAt, tallyOf } from './list'
import { bringDrafts, draftOf, keepDraft, keepPlace, placeOf, reviewFromPath, reviewPath } from './place'
import { behindIt, maybeText, forWhoGetsIt, gapsOf, goneText, groupText, LOOKS, looksText, noun, sentenceOf, shortName, unknownText, VERBS, whyNow, wordsOf } from './say'
import { lengthText } from '../../../../../lib/workspace/round/length'
import { hasBefore, momentOf, sceneOf } from './scene-of'
import { versionOf } from './story-of'
import { CLASS_WORDS, REVIEW_WORDS, reviewT } from './strings'

const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
const print = (g: string, m = 'x', n = ''): Print => ({ k: 'problem', key: `R|${g}`, rule: 'R', g, c: 'IfcWindow', n, m } as Print)
const item = (o: Partial<ReviewItem> = {}): ReviewItem => ({
  id: 'rule:RULE_MISSING_TYPE', group: 'new', about: 'problems', severity: 'warning', size: 3, rule: 'RULE_MISSING_TYPE', prints: [print('a'), print('b'), print('c')],
  els: ['a', 'b', 'c'].map((g) => ({ g, n: 'W', c: 'IfcWindow', storey: 'Level 1' })), storeys: ['Level 1'], proof: { kind: 'value', before: null, after: '' }, actions: ['assign', 'accept', 'later'], ...o,
} as ReviewItem)
const input = (o: Partial<ReviewInput> = {}): ReviewInput => ({
  project: { id: 'p', name: 'P', deliveries: [{ id: 'v1', label: 'v1' }, { id: 'v2', label: 'v2' }] }, delivery: { id: 'v2', label: 'v2' }, round: { id: 'v2', fromId: 'v1', items: [], proposals: [], model: { changes: [] } }, clashes: null, trend: null, issues: [], decisions: [], today: '2026-12-24', ...o,
} as unknown as ReviewInput)

it('outside, what was put off is counted apart, as inside', () => {
  const asks = { built: 0, back: 0, due: 0, changed: 0, data: 0, causes: 2, close: 0, unknown: 0, unsure: 0 }, es = ((t: string, v?: Record<string, unknown>) => roundT('es', t, v)) as Parameters<typeof asksText>[0]
  const done = [{ done: { by: 'Ana', what: 'accept' } }, { done: { by: 'Ana', what: 'later' } }], open = [{}, {}]
  expect(asksText(es, 'es', asks, tallyOf([...done, ...open], 'v2'))).toBe('1 de 4 decisiones tomadas · 1 para más tarde · por decidir: 2 de choques')
  expect(asksText(es, 'es', { ...asks, causes: 0 }, tallyOf(done, 'v2'))).toBe('1 de 2 decisiones tomadas · 1 para más tarde')
})

it('looked for with a model in another place: it says so, and not that nobody has looked', () => {
  const said = (o: Partial<ReviewInput>) => { const i = input(o); return gapsOf(lookOver({ ...i, project: { ...i.project, deliveries: [{ id: 'v1', label: 'v1', stream: 'A' }, { id: 'v2', label: 'v2', stream: 'A' }] } as never, delivery: { id: 'v2', label: 'v2', stream: 'A' } as never }).checked, null, i.project, 0, 'es').filter((g) => g.do === 'search').map((g) => g.text) }
  expect(said({ elsewhere: true })).toEqual(['Uno de los modelos se ha colocado en otro sitio después de buscar los choques.'])
  expect(said({})).toEqual(['Nadie ha buscado choques con esta versión.'])
})
it('in a shared project another window may be looking: it says what is not here, and not that nobody has looked', () => {
  const at = (id: string): string[] => { const i = input(); return gapsOf(lookOver({ ...i, project: { ...i.project, id, deliveries: [{ id: 'v1', label: 'v1', stream: 'A' }, { id: 'v2', label: 'v2', stream: 'A' }] } as never, delivery: { id: 'v2', label: 'v2', stream: 'A' } as never }).checked, null, { ...i.project, id } as never, 0, 'es').filter((g) => g.do === 'search').map((g) => g.text) }
  sharedNow(['p_casa'])
  expect(at('p_casa')).toEqual(['Aquí aún no hay ninguna búsqueda de choques con esta versión.']); expect(at('p')).toEqual(['Nadie ha buscado choques con esta versión.']); sharedNow([])
})
it('a rule that asks for at least one says of what, and in which file there is none', () => {
  const xml = '<ids xmlns="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema"><info><title>x</title></info><specifications><specification name="(4.3) Carga portante" ifcVersion="IFC4"><applicability minOccurs="1" maxOccurs="unbounded"><entity><name><simpleValue>IFCWALL</simpleValue></name></entity></applicability><requirements><attribute cardinality="required"><name><simpleValue>Name</simpleValue></name></attribute></requirements></specification></specifications></ids>'
  const none = item({ rule: 'ids:(4.3) Carga portante', size: 1, els: [], storeys: [], prints: [print('', ABSENT)] }), i = input({ delivery: { id: 'v2', label: 'v2', fileName: 'HUECO-ARQ-P02.ifc' } as never })
  const says = sentenceOf(none, { ...i, project: { ...i.project, check: { kind: 'ids', name: 'x', xml } } as never }, 'es')
  expect(says).toMatch(/^En HUECO-ARQ-P02\.ifc no hay nada de lo que pide «\(4\.3\) Carga portante»: .*[Mm]uro/)
  expect(sentenceOf(none, { ...i, project: { ...i.project, check: { kind: 'profile' } } as never }, 'es')).toBe('«(4.3) Carga portante» exige al menos uno, y el modelo no tiene ninguno')
})

it('taking back an assignment never takes with it what the other person answered', () => {
  const i = newIssue({ title: 'x', projectId: 'p', assignee: 'Marta' }, 1, 'Clara')!
  expect(untouched(i)).toBe(true)
  expect(untouched({ ...i, said: [{ id: 'a', at: '', by: 'Marta', what: 'question', label: 'v2', deliveryId: 'd' }] })).toBe(false)
  expect(untouched({ ...i, status: 'resolved' })).toBe(false)
})

describe('what a decision says', () => {
  it('what it says after being fixed once, and when somebody has just decided', () => {
    expect(whyNow(item({ fresh: 3, again: 3 }), input(), 'en')).toBe('It had been fixed before, and it fails again in v2.')
    expect(whyNow(item({ fresh: 3, again: 1 }), input(), 'en')).toContain('1 of them had been fixed before.')
    expect(whyNow(item({ fresh: 0, done: { decision: 'l' } as never }), input(), 'en')).toBe('')
  })
  it('one built piece goes by its name: whoever gets it does not have to ask which wall', () => {
    const el = { g: 'a', n: 'Muro del trastero:123456', c: 'IfcWall', storey: 'Planta baja' }, built = { changed: [{ el, kind: 'gone', built: { by: 'Samir', since: { day: '2026-12-09', by: 'Samir' } } }] } as never
    const one = item({ about: 'built', size: 1, els: [el], storeys: ['Planta baja'], prints: [print('a')] })
    expect(sentenceOf(one, input({ built }), 'es')).toBe('Ya en la obra: Muro del trastero en Planta baja ya no está en el modelo')
    expect(sentenceOf({ ...one, els: [{ ...el, n: '' }] }, input({ built }), 'es')).toBe('Ya en la obra: 1 muro en Planta baja ya no está en el modelo')
  })
  it('one sentence with the place, and nothing of the file in it', () => {
    expect(sentenceOf(item(), input(), 'en')).toBe('3 windows on Level 1 have no type')
    expect(sentenceOf(item({ size: 1, els: [{ g: 'a', n: 'W', c: 'IfcWindow' }], storeys: ['Level 1'] }), input(), 'en')).toBe('1 window on Level 1 has no type')
    expect(sentenceOf(item({ storeys: ['A', 'B'] }), input(), 'es')).toBe('3 ventanas en 2 niveles no tienen tipo')
  })
  it('a storey with a bar in its name is not cut in two', () => {
    expect(sentenceOf(item({ storeys: ['RDC/1'] }), input(), 'en')).toBe('3 windows on RDC/1 have no type')
    expect(sentenceOf(item({ size: 1, storeys: ['RDC/1'] }), input(), 'fr')).toContain('RDC/1')
  })
  it('a class nobody has a word for is an element, never its IFC class', () => {
    expect(noun('en', ['IfcReactorThing'], 2)).toBe('elements')
    expect(classText('es', 'IFCREACTORTHING', 1)).toBe('el elemento')
    for (const l of ['en', ...LANGS]) for (const c of ['IfcGeographicElement', 'IfcSite', 'IfcFurnishingElement', 'IfcReinforcingBar', 'IfcVibrationIsolator']) for (const n of [1, 2]) expect(noun(l, [c], n), `${l} ${c}`).not.toMatch(/ifc/i)
  })
  it('says why it is here now', () => {
    expect(whyNow(item({ fresh: 3 }), input(), 'en')).toBe('New in v2.')
    expect(whyNow(item({ fresh: 1, old: 2 }), input(), 'en')).toBe('1 is new in v2 · 2 still there, and nobody has decided about them')
    const by = { by: 'Ana', label: 'v1', what: 'accept', why: 'ok' } as Decision
    expect(whyNow(item({ group: 'changed', was: { by, diff: { what: 'deeper', from: 0.02, to: 0.09 }, back: 1, added: 0 } as ReviewItem['was'] }), input(), 'en')).toBe('Ana accepted it with 2 cm in v1. Now it is 9 cm.')
  })
  it('a clash that is back, one that was not in the version before, and one that is new for certain', () => {
    const say = (o: Partial<ReviewItem>) => { const i = item({ about: 'cause', fresh: 3, ...o }); return [groupText(i, wordsOf('es')), whyNow(i, input(), 'es')] }
    expect(say({ against: { label: 'v3', all: true, back: 3, in: 'v1' } })).toEqual(['Ha vuelto', 'Estaba en v1, no estaba en v3 y ha vuelto en v2.'])
    expect(say({ against: { label: 'v3', all: true, back: 1, in: 'v1' } })).toEqual(['Nuevo', 'No estaba en v3. 1 estaba en v1.'])
    expect(groupText(item({ about: 'cause', size: 53, fresh: 3, old: 50 }), wordsOf('es'))).toBe('3 nuevos')
    expect(say({ against: { label: 'v1', all: true } })).toEqual(['Nuevo', 'Nuevo en v2.'])
    // Not every version before was looked at: nobody can say that it had never been there.
    expect(say({ against: { label: 'v1' } })).toEqual(['Nuevo', 'No estaba en v1.'])
  })
  it('an element that was deleted earlier: the model does not show it in the version before', () => {
    const say = (where: 'here' | 'earlier' | 'other') => goneText(item({ proof: { kind: 'gone', before: ['a'], where } }), wordsOf('es'), 'v4', 'v3')
    expect(say('here')).toBe('Ya no está en v4. El modelo muestra dónde estaba en v3.')
    expect(say('earlier')).toBe('No está en v4, y en v3 ya no estaba: se borró antes.')
    expect(say('other')).not.toContain('v3')
    const gone = item({ about: 'issue', group: 'unknown', size: 1, gone: 1, issue: { guid: 'g', n: 1, title: 'Pilar', assignee: '', priority: 'high' }, proof: { kind: 'gone', before: ['a'], where: 'here' } })
    expect(sentenceOf(gone, input(), 'es')).toBe('Su elemento ya no está en el modelo: «Pilar»')
  })
  it('a rule that leaves many classes out says which ones it looks at, and they are the ones of the checker', () => {
    const list = /MATERIAL_ELEMENT_TYPES = \[([^\]]*)\]/.exec(readFileSync(join(__dirname, '../../../../../workers/validator.worker.ts'), 'utf8'))![1]
    expect([...LOOKS.RULE_MISSING_MATERIAL].sort()).toEqual([...new Set([...list.matchAll(/IFC(\w+)/g)].map((m) => m[1].replace(/STANDARDCASE$/, '')))].sort())
    expect(looksText(item({ rule: 'RULE_MISSING_MATERIAL' }), wordsOf('es'))).toMatch(/^Solo se mira en muros, .* y [a-z ]+\.$/)
    expect(looksText(item(), wordsOf('es'))).toBe('')
    for (const l of LANGS) expect(looksText(item({ rule: 'RULE_MISSING_MATERIAL' }), wordsOf(l)), l).not.toMatch(/ifc/i)
  })
  it('three of a group of 53 are three, also in the sentence', () => {
    const clashes = Array.from({ length: 53 }, (_, k) => ({ a: { d: 0, g: `w${k}`, n: 'W', c: 'IFCWALL', s: k < 50 ? 'L1' : 'L2' }, b: { d: 1, g: `b${k}`, n: 'B', c: 'IFCBEAM', s: k < 50 ? 'L1' : 'L2' }, kind: 'hard', at: [0, 0, 0] }))
    const cause = { id: 'c', kind: 'same-pair', clashes: clashes.map((_, k) => k), classes: ['IFCWALL', 'IFCBEAM'], storeys: ['L1', 'L2'], params: { n: 53, a: 53, b: 53, kindsB: 1, sideA: 0, sideB: 1 }, show: 0 }
    const run = { sides: [{ stream: 'A', label: 'v1' }, { stream: 'S', label: 'v1' }], clashes, causes: [cause] } as never
    const of = (ks: number[]) => sentenceOf(item({ about: 'cause', cause: 0, size: ks.length, storeys: ks.length === 53 ? ['L1', 'L2'] : ['L2'], prints: ks.map((k) => ({ k: 'clash', kind: 'hard', a: { s: 'A', g: `w${k}`, n: '', c: '' }, b: { s: 'S', g: `b${k}`, n: '', c: '' } }) as Print) }), input({ clashes: run }), 'en')
    expect(of(clashes.map((_, k) => k))).toContain('53'); expect(of([50, 51, 52])).toContain('3 times on L2'); expect(of([50, 51, 52])).not.toContain('53')
    // The minutes and what was accepted ask with the cause and nothing else.
    expect(sentenceOf({ about: 'cause', cause: 0 } as ReviewItem, input({ clashes: run }), 'en')).toContain('53')
    expect(of([51])).toBe('Wall crosses beam, on L2')
  })
  it('who gets the issue reads what moved and what it did to theirs, and only of the ones of the issue', () => {
    const wall = { d: 0, g: 'w', n: 'Corridor wall', c: 'IFCWALL', s: 'L1' }, pipe = (k: number) => ({ d: 1, g: `p${k}`, n: `Pipe ${k}`, c: 'IFCPIPESEGMENT', s: 'L1' }), ks = [0, 1, 2]
    const clashes = ks.map((k) => ({ a: wall, b: pipe(k), kind: 'hard', at: [0, 0, 0], depth: 0.108 })), cause = { id: 'c', kind: 'hub', clashes: ks, classes: ['IFCWALL', 'IFCPIPESEGMENT'], storeys: ['L1'], params: { n: 3 }, show: 0, main: wall }
    const lost = (k: number, had: string) => ({ x: pipe(k), e: wall, had, has: 'cross', moved: 0.2, way: 2, at: [0, 0, 0] })
    const run = { sides: [{ deliveryId: 'v2', stream: 'A', label: 'v2' }, { deliveryId: 'x', stream: 'P', label: 'v1' }], clashes, causes: [cause], total: 3, affected: [{ d: 0, from: { deliveryId: 'v1', label: 'v1', fileName: 'a' }, items: [lost(0, 'hole'), lost(1, 'hole'), lost(2, 'none')], total: 3, counts: [], changed: 1 }] }
    const of = (l: number[], o = {}) => item({ about: 'cause', cause: 0, size: l.length, fresh: l.length, proof: { kind: 'clash', clash: 0 }, storeys: ['L1'], prints: l.map((k) => ({ k: 'clash', kind: 'hard', a: { s: 'A', g: 'w', n: '', c: '' }, b: { s: 'P', g: `p${k}`, n: '', c: '' } })) as never, ...o }), i = input({ clashes: run as never })
    expect(forWhoGetsIt(of(ks), i, 'en')).toBe('New in v2. 2 pipes no longer go through their hole in “Corridor wall”. Pipe 2 now crosses “Corridor wall”. “Corridor wall” has moved 20 cm towards the right of the plan. The deepest of them overlaps 10.8 cm.')
    expect(behindIt(of(ks), i, 'en').why).toBe('“Corridor wall” has moved 20 cm towards the right of the plan.')
    expect(forWhoGetsIt(of([2]), i, 'en')).not.toContain('hole')
    // A wall with many pipes may only be missing its holes: that is said before anybody decides.
    const hub = (m: object): string => maybeText(of(ks), input({ clashes: { ...run, causes: [{ ...cause, ...m }] } as never }), 'en')
    expect([hub({ kind: 'one-element', params: { b: 3 } }), hub({ kind: 'same-pair' })]).toEqual(['A single element is in all these clashes. It may only be missing its openings.', ''])
    // Looked for with a model in another place, or nothing measured: nothing is said of why.
    expect(behindIt(of(ks), input({ clashes: { ...run, elsewhere: true } as never }), 'en')).toEqual({ why: '', all: '' }); expect(behindIt(of(ks), input({ clashes: { ...run, affected: undefined } as never }), 'en').all).toBe('')
  })
  it('of what was accepted: how many are still there, and how many are new', () => {
    const by = { by: 'Hugo', label: 'v1', what: 'accept', why: 'ok' } as Decision, was = (from: number, stay: number, added: number, o = {}) => ({ by, diff: { what: 'more', from, to: stay + added, stay }, back: 0, added, ...o }) as ReviewItem['was']
    const say = (w: ReviewItem['was'], fresh = 2, lang = 'es') => whyNow(item({ group: 'changed', size: 2, fresh, was: w }), input(), lang)
    expect(say(was(12, 6, 2))).toBe('Hugo aceptó 12 en v1. Quedan 6 de esos. Y hay 2 nuevos.')
    expect(say(was(12, 0, 2), 0)).toBe('Hugo aceptó 12 en v1. Ahora no queda ninguno de esos. Y hay 2 que no estaban entre esos.')
    const lost = was(12, 0, 2)!; (lost.diff as { lost?: number }).lost = 5
    expect(say(lost)).toBe('Hugo aceptó 12 en v1. No se sabe si 5 de esos siguen ahí. Y hay 2 nuevos.')
    expect(say(was(50, 50, 3))).toBe('Hugo aceptó 50 en v1. Ahora hay 3 más.')
    expect(say(was(12, 6, 2, { several: true }))).toBe('Hasta v1 se aceptaron 12. Quedan 6 de esos. Y hay 2 nuevos.')
  })
  it('measures and names as people write them', () => {
    expect([lengthText(0.09, 'en'), lengthText(1.34, 'es'), lengthText(0.004, 'en')]).toEqual(['9 cm', '1,34 m', '4 mm'])
    expect(shortName('Basic Wall : Interior 100 : 123456')).toBe('Interior 100')
    expect(shortName('Precast Stair:Stair:1')).toBe('Stair')
  })
})

describe('going through the list', () => {
  const a = item({ id: 'a' }), b = item({ id: 'b' }), c = item({ id: 'c' }), done = { what: 'accept' as const, at: '', by: '' }
  it('does not jump: what was decided keeps its place, and what comes goes ahead of nobody who is on screen', () => {
    const got = keepOrder(['a', 'b'], [c, b, { ...a, done }], 'b')
    expect(got.items.map((x) => x.id)).toEqual(['a', 'b', 'c']); expect(got.came).toBe(1); expect(got.went).toBe(0)
    expect(keepOrder(['a', 'b'], [b]).went).toBe(1)
    // What came is more urgent than what is still ahead: it goes right after the one on screen, and never before it.
    const d = item({ id: 'd' }), ids = (l: ReviewItem[], at?: string): string => keepOrder(['a', 'b', 'c'], l, at).items.map((x) => x.id).join('')
    expect(ids([d, a, b, c], 'a')).toBe('adbc'); expect(ids([d, a, b, c], 'b')).toBe('abdc'); expect(ids([d, a, b, c])).toBe('adbc'); expect(ids([d, a, { ...b, done }, c], 'a')).toBe('abdc')
    // At the end of the list there is nobody on screen, and nothing that came takes a place that was seen.
    expect(ids([d, a, b, c], 'c')).toBe('abcd')
  })
  it('the next one is the next without a decision, and then the ones that were skipped', () => {
    expect(nextLeft([a, { ...b, done }, c], 0)).toBe(2)
    expect(nextLeft([a, b, { ...c, done }], 1)).toBe(0)
    expect(nextLeft([{ ...a, done }], 0)).toBe(-1)
  })
  it('what is put off is not decided, and what the comparison settled by itself is of nobody', () => {
    const later = { ...done, what: 'later' as const }
    expect(tallyOf([a, { ...b, done }, { ...b, done: later }, { ...c, done: { ...done, by: 'v2' } }], 'v2')).toEqual({ done: 2, of: 3, decided: 1, later: 1, left: 1 })
  })
  it('after one that was for later goes the next one for later, and then the end', () => {
    const later = { ...done, what: 'later' as const }, l = [{ ...a, done: later }, { ...b, done }, { ...c, done: later }]
    expect([afterDoing(l, 0, true), afterDoing(l, 2, true), afterDoing(l, 0, false), afterDoing([a, ...l], 1, true)]).toEqual([2, 3, 3, 3])
  })
})

describe('coming back', () => {
  beforeEach(() => sessionStorage.clear())
  it('after reloading, to the same one; from outside, to the first one that is left, and not to the last one looked at', () => {
    const l = [item({ id: 'a', done: { what: 'accept', at: '', by: 'x' } }), item({ id: 'b' }), item({ id: 'c' })]
    history.replaceState({ other: 1 }, ''); keepPlace('v2', 'c')
    expect([startAt(l, placeOf('v2')), placeOf('v3'), (history.state as { other: number }).other]).toEqual([2, undefined, 1])
    history.pushState(null, '')
    expect(startAt(l, placeOf('v2'))).toBe(1)
  })
  it('a reason that is half written is kept by version and decision, and goes when it is used', () => {
    keepDraft('v2', 'rule:R', 'Acordado'); keepDraft('v2', 'rule:T', 'Otra')
    expect([draftOf('v2', 'rule:R'), draftOf('v3', 'rule:R')]).toEqual(['Acordado', ''])
    keepDraft('v2', 'rule:R', ' ')
    expect([draftOf('v2', 'rule:R'), draftOf('v2', 'rule:T')]).toEqual(['', 'Otra'])
    sessionStorage.setItem('ifc:workspace-review-drafts:v1', '[1')
    expect(draftOf('v2', 'rule:T')).toBe('')
  })
  it('the reasons of a tab that died come back, and never over what is being written here', () => {
    keepDraft('v2', 'rule:R', 'De ahora')
    bringDrafts([{ 'v2|rule:R': 'De antes', 'v2|rule:T': 'Otra', 'v2|rule:U': 7, 'v2|rule:W': ' ' }, undefined, 'x', ['y']])
    expect(['R', 'T', 'U', 'W'].map((x) => draftOf('v2', `rule:${x}`))).toEqual(['De ahora', 'Otra', '', ''])
  })
  it('the address is of the project and of the version', () => {
    expect(reviewFromPath(`/workspace/${reviewPath('p1', 'd1')}`)).toEqual({ projectId: 'p1', deliveryId: 'd1' })
    expect(roundFromPath(`/es/workspace/${reviewPath('p1', 'd1')}`)).toEqual({ projectId: 'p1', deliveryId: 'd1' })
    expect(reviewFromPath('/workspace/projects/p1/round/d1')).toBeNull()
  })
})

describe('what proves it', () => {
  it('one that is gone is seen in the version before, and one there is, in this one', () => {
    expect(sceneOf(item({ proof: { kind: 'gone', before: ['x'] } }), input(), false)?.show).toEqual(['v1'])
    // An issue of a clash: the two elements, each in its model, then and now.
    const base = input(), own = base.delivery.stream ?? '', clash = { cause: 'c', pairs: [[`${own}|w`, 'S|b'].sort().join('~')], versions: { [own]: 'v1', S: 's1' } }
    const x = { ...base, issues: [{ guid: 'k', clash, elements: [{ g: 'w' }, { g: 'b' }] }], clashes: { sides: [{ stream: own, deliveryId: base.delivery.id }, { stream: 'S', deliveryId: 's2' }], clashes: [], causes: [] } } as unknown as ReviewInput
    const one = item({ about: 'issue', issue: { guid: 'k', n: 1, title: 't', assignee: '', priority: 'normal' } })
    expect([sceneOf(one, x, true)?.show.sort(), sceneOf(one, x, false)?.show.sort(), hasBefore(one, x)]).toEqual([['s1', 'v1'], ['s2', base.delivery.id].sort(), true])
    expect(sceneOf(one, x, false)?.parts.map((p) => `${p.d}:${p.ids}`).sort()).toEqual(['s1:b', 's2:b', 'v1:w', `${base.delivery.id}:w`].sort())
    expect(sceneOf(item(), input(), false)?.show).toEqual(['v2'])
    // What looks solved is green in the version where it is.
    expect(sceneOf(item({ group: 'close' }), input(), false)?.parts.map((p) => [p.d, p.color])[0]).toEqual(['v2', '#28b36a'])
    expect(sceneOf(item({ els: [], proof: { kind: 'views', now: [], before: [] } }), input(), false)).toBeNull()
  })
  it('what looks fixed is looked at from where it was seen to cross, and the version before too', () => {
    const base = input(), own = base.delivery.stream ?? '', of = (at?: number[], shift?: number[]): ReviewInput => ({ ...base, round: { ...base.round, model: { ...base.round.model, originShift: shift } }, issues: [{ guid: 'k', clash: { cause: 'c', pairs: [[`${own}|w`, 'S|b'].sort().join('~')], versions: { [own]: 'v1', S: 's1' }, at }, elements: [{ g: 'w' }, { g: 'b' }] }], clashes: { sides: [{ stream: own, deliveryId: base.delivery.id }, { stream: 'S', deliveryId: 's1' }], clashes: [], causes: [] } } as unknown as ReviewInput)
    const one = item({ about: 'issue', group: 'close', issue: { guid: 'k', n: 1, title: 't', assignee: '', priority: 'normal' } }), now = sceneOf(one, of([1, 2, 3]), false)!, was = sceneOf(one, of([1, 2, 3]), true)!
    expect([now.at, now.stand?.slice().sort(), was.at, was.stand]).toEqual([[1, 2, 3], ['s1', 'v1'], [1, 2, 3], undefined])
    // This version is written ten metres away: the place goes with it.
    expect(sceneOf(one, of([1, 2, 3], [10, 0, 0]), false)!.at).toEqual([11, 2, 3])
    // Made before the place was kept: as always.
    expect(sceneOf(one, of(), false)).not.toHaveProperty('at')
    expect(momentOf(one, of([1, 2, 3]), now, 't', new Map())).toMatchObject({ scene: { at: undefined } })
  })
  it('the first name of an issue is the first colour, whatever way its pair was written, and its picture is of the version there is', () => {
    const base = input(), own = base.delivery.stream ?? '', pair = [`${own}|w`, 'S|b'].sort().join('~'), one = item({ about: 'issue', issue: { guid: 'k', n: 1, title: 't', assignee: '', priority: 'normal' }, els: [{ g: 'w', n: '', c: 'IfcDoor' }, { g: 'b', n: '', c: 'IfcColumn' }] })
    const of = (elements: string[]): ReviewInput => ({ ...base, issues: [{ guid: 'k', clash: { cause: 'c', pairs: [pair], versions: { [own]: 'v1', S: 's1' } }, elements: elements.map((g) => ({ g })) }], clashes: { sides: [{ stream: own, deliveryId: base.delivery.id }, { stream: 'S', deliveryId: 's2' }], clashes: [], causes: [] } } as unknown as ReviewInput)
    for (const [first, second] of [['w', 'b'], ['b', 'w']]) {
      const x = of([first, second]), scene = sceneOf(one, x, false)!, color = (g: string): string | undefined => scene.parts.find((p) => p.ids[0] === g)?.color, m = momentOf(one, x, scene, 't', new Map())
      expect([color(first), color(second)]).toEqual(['#ffb000', '#4d94ff'])
      expect(m).toMatchObject({ kind: 'moment', says: 't', scene: { show: scene.show }, pair: [{ g: first }, { g: second }] })
      // The one of before is seen in the 3D, from the same place.
      expect(momentOf(one, x, sceneOf(one, x, true)!, 't', new Map())).toBeNull()
    }
  })
  it('the building that holds them is never painted: it would paint them all', () => {
    const els = [['a', 'IfcWall'], ['b', 'IfcBuilding'], ['s', 'IfcBuildingStorey']].map(([g, c]) => ({ g, n: '', c }))
    expect(sceneOf(item({ els }), input(), false)?.parts).toEqual([{ d: 'v2', ids: ['a'] }])
    expect(sceneOf(item({ els: els.slice(1) }), input(), false)).toBeNull()
  })
  it('the story of an element opens in the version of its own model, or nowhere', () => {
    const end = (s: string, g: string): unknown => ({ s, g, n: '', c: '' }), clash = (a: string, b: string): Print => ({ k: 'clash', a: end('A', a), b: end('S', b), kind: 'hard' } as unknown as Print)
    const x = { ...input(), issues: [], project: { id: 'p', name: 'P', deliveries: [{ id: 'a2' }, { id: 's1' }] }, delivery: { id: 'a2' }, clashes: { sides: [{ stream: 'A', deliveryId: 'a2' }, { stream: 'S', deliveryId: 's1' }] } } as unknown as ReviewInput
    const cause = item({ about: 'cause', prints: [clash('w', 'b'), clash('both', 'both')] }), of = (g: string, i = cause, o = x): string | undefined => versionOf(o, i, g)?.id
    expect(['w', 'b', 'both', 'other', ''].map((g) => of(g))).toEqual(['a2', 's1', undefined, undefined, undefined])
    // An issue of a clash knows them by its pairs; what is of data is always of this version.
    const held = { ...x, issues: [{ guid: 'k', clash: { pairs: ['A|w~S|b'] } }] } as unknown as ReviewInput, issue = item({ about: 'issue', prints: [], issue: { guid: 'k', n: 1, title: 't', assignee: '', priority: 'normal' } })
    expect([of('w', issue, held), of('b', issue, held), of('a', item())]).toEqual(['a2', 's1', 'a2'])
    // Without the search that crossed them, not even its model can be opened.
    expect(of('b', cause, { ...x, clashes: null } as unknown as ReviewInput)).toBeUndefined()
  })
  it('two pictures only when there are two versions of it', () => {
    expect(hasBefore(item({ proof: { kind: 'views', now: ['a'], before: ['a'] } }), input())).toBe(true)
    expect(hasBefore(item(), input())).toBe(false)
  })
  it('the reasons given before, the newest first and each once', () => {
    const d = (why: string): Decision => ({ what: 'accept', why } as Decision)
    expect(reasonsOf([d('a'), d('b'), d('a')], () => true)).toEqual(['a', 'b'])
    expect(reasonsOf([d('a'), d('b')], () => true, 'was')).toEqual(['was', 'b', 'a'])
    expect(reasonsOf([d('a'), d('b')], (x) => x.why === 'a')).toEqual(['a'])
  })
})

describe('the 3D', () => {
  it('waits only for what the viewer answers: closing a model has no answer, and waiting for it stops the fourth one', () => {
    const app = readFileSync(join(__dirname, '../../../../../App.tsx'), 'utf8'), at = app.indexOf("case 'ifcviewer:remove-model'")
    expect(at).toBeGreaterThan(0); expect(app.slice(at, app.indexOf('case ', at + 10))).not.toMatch(/type: 'result'|reply\(/)
    for (const f of ['ReviewViewer.tsx', 'ClashViewer.tsx']) expect(readFileSync(join(__dirname, '../viewer', f), 'utf8'), f).not.toMatch(/await send\('remove-model'/)
  })
})

describe('words', () => {
  const vars = (s: string): string => [...new Set(s.match(/\{\{\w+\}\}/g) ?? [])].sort().join()
  const src = [...readdirSync(__dirname).filter((f) => /\.tsx?$/.test(f) && !/test|strings/.test(f)).map((f) => join(__dirname, f)), join(__dirname, '../viewer/ReviewViewer.tsx')].map((f) => readFileSync(f, 'utf8')).join('\n')
  it('every row is whole, with the same values, and is used', () => {
    for (const [en, row] of Object.entries(REVIEW_WORDS)) {
      expect(row.length, en).toBe(9)
      for (const said of row) { expect(said.trim(), en).toBeTruthy(); for (const half of said.split('/')) if (!en.includes('/') || vars(en.split('/')[0]) === vars(en)) expect(vars(half), `${en} → ${said}`).toBe(vars(en.split('/')[0])) }
      expect(src.includes(`'${en}'`) || src.includes(`'${en.replace(/'/g, "\\'")}'`), `not used: ${en}`).toBe(true)
    }
    for (const row of Object.values(CLASS_WORDS)) expect(row.length).toBe(10)
  })
  it('every text it asks for is there', () => {
    const asked = [...src.matchAll(/\bw\.[tn]\('((?:[^'\\]|\\.)*)'/g), ...src.matchAll(/(?<![\w.])t\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])
    expect(asked.length).toBeGreaterThan(120)
    for (const t of [...asked, ...VERBS]) expect(REVIEW_WORDS[t], t).toBeDefined()
    const w = { ...wordsOf('en'), t: (t: string) => { expect(REVIEW_WORDS[t], t).toBeDefined(); return t } }
    for (const why of ['other-check', 'not-run', 'list-cut', 'no-findings', 'no-snapshot', 'not-recognised', 'repeated-id', 'other-model', 'side-not-measured', 'no-shape', 'side-missing', 'first-run', 'other-tolerance', 'normal', 'apart', 'model-moved'] as const) expect(unknownText(why, w)?.why, why).toBeTruthy()
  })
  it('follows the language', () => { expect(reviewT('es-ES', 'It is fine like this')).toBe('Está bien así'); expect(reviewT('xx', 'It is fine like this')).toBe('It is fine like this') })
})

describe('who has it', () => {
  it('beside "assigned" goes the person who has it, and not the one who gave it', () => {
    const w = wordsOf('es'), i = item({ done: { what: 'assign', at: '', by: 'Clara', decision: 'd' } as never })
    const issue = { ...newIssue({ title: 'x', projectId: 'p', assignee: 'Nora' }, 1, 'Clara')!, guid: 'g' }, with_ = input({ issues: [issue], decisions: [{ id: 'd', issue: 'g' } as unknown as Decision] })
    expect([doneText(i, with_, w), byText(i, with_)]).toEqual(['Asignada a Nora', ''])
    expect([doneText(i, input({ issues: [], decisions: [] }), w), byText(i, input({ issues: [], decisions: [] }))]).toEqual(['Asignada', 'Clara'])
  })
  it('an action nobody signed names nobody', () => { expect(byText(item({ done: { what: 'close', at: '', by: '-' } as never }), input())).toBe('') })
})

describe('what was decided', () => {
  const L = (o: Partial<Decision>): Decision => ({ v: 1, id: 'l', projectId: 'p', stream: 'S', deliveryId: 'v2', label: 'v2', at: '2026-12-24T09:00:00.000Z', by: 'Ana', what: 'accept', prints: [], ...o }) as Decision
  const round = { id: 'v2', fromId: 'v1', items: ['a', 'b'].map((g) => ({ id: g, state: 'same', rule: 'RULE_MISSING_TYPE', severity: 'warning', m: 'x', el: { g, n: 'W', c: 'IfcWindow', storey: 'Level 1' } })), proposals: [], model: { changes: [] } } as unknown as ReviewInput['round']
  it('says what, to whom or why, and in which version; also what was said in another one and still counts', () => {
    const issue = { ...newIssue({ title: 'x', projectId: 'p', assignee: 'Nora' }, 12, 'Clara')!, guid: 'g' }
    const given = L({ id: 'd', what: 'assign', issue: 'g' }), old = L({ id: 'o', why: 'Acordado', deliveryId: 'v1', label: 'v1', at: '2026-11-02T09:00:00.000Z' }), put = L({ id: 'p', what: 'later', deliveryId: 'v1', label: 'v1' })
    const i = item({ done: { what: 'assign', at: given.at, by: 'Ana', decision: 'd' } }), own = item({ id: 'own', done: { what: 'accept', at: '', by: 'v2' } })
    const got = decidedIn({ input: input({ round, issues: [issue], decisions: [given, old, put] }), items: [i, own], held: [{ what: 'assign', line: given, problems: [], clashes: [] }, { what: 'accept', line: old, problems: [0, 1], clashes: [] }, { what: 'later', line: put, problems: [0], clashes: [] }, { what: 'assign', issue, problems: [1], clashes: [] }], version: (d) => `FAC ${d.label}` }, 'es')
    expect(got.here.map((x) => [x.text, x.what, x.why])).toEqual([['3 ventanas en Level 1 no tienen tipo', 'Asignada a Nora', '']])
    expect(got.before.map((x) => [x.text, x.what, x.why, x.later])).toEqual([['1 ventana en Level 1 no tiene tipo', 'Para más tarde, hasta la próxima versión', '', true], ['2 ventanas en Level 1 no tienen tipo', 'Aceptado', 'Acordado', false]])
    expect(got.before[1].by).toBe('Ana · 2 de noviembre · FAC v1')
    expect([got.elsewhere.map((x) => [x.what, !!x.line || !!x.item]), got.itself.length]).toEqual([[['Asignada a Nora · #12', false]], 1])
  })
})
