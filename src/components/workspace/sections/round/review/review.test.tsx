// The review: what it says, how it goes through the list, and what it keeps.

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { Decision, Print } from '../../../../../lib/workspace/decide/types'
import { classText } from '../viewer/clash-strings'
import { roundFromPath } from '../view'
import { newIssue } from '../../../../../lib/workspace/issues/model'
import { reasonsOf, untouched } from './act'
import { byText, decidedIn, doneText } from './decided'
import { afterDoing, keepOrder, nextLeft, startAt, tallyOf } from './list'
import { draftOf, keepDraft, keepPlace, placeOf, reviewFromPath, reviewPath } from './place'
import { lengthText, noun, sentenceOf, shortName, unknownText, VERBS, whyNow, wordsOf } from './say'
import { hasBefore, sceneOf } from './scene-of'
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
  it('one sentence with the place, and nothing of the file in it', () => {
    expect(sentenceOf(item(), input(), 'en')).toBe('3 windows on Level 1 have no type')
    expect(sentenceOf(item({ size: 1, els: [{ g: 'a', n: 'W', c: 'IfcWindow' }], storeys: ['Level 1'] }), input(), 'en')).toBe('1 window on Level 1 has no type')
    expect(sentenceOf(item({ storeys: ['A', 'B'] }), input(), 'es')).toBe('3 ventanas en 2 plantas no tienen tipo')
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
  it('of what was accepted: how many are still there, and how many are new', () => {
    const by = { by: 'Hugo', label: 'v1', what: 'accept', why: 'ok' } as Decision, was = (from: number, stay: number, added: number, o = {}) => ({ by, diff: { what: 'more', from, to: stay + added, stay }, back: 0, added, ...o }) as ReviewItem['was']
    const say = (w: ReviewItem['was'], fresh = 2, lang = 'es') => whyNow(item({ group: 'changed', size: 2, fresh, was: w }), input(), lang)
    expect(say(was(12, 6, 2))).toBe('Hugo aceptó 12 en v1. Quedan 6 de esos. Y hay 2 nuevos.')
    expect(say(was(12, 0, 2), 0)).toBe('Hugo aceptó 12 en v1. Ahora no queda ninguno de esos. Y hay 2 que no estaban entre esos.')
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
  it('does not jump: what comes later goes last, and what was decided keeps its place', () => {
    const got = keepOrder(['a', 'b'], [c, b, { ...a, done }])
    expect(got.items.map((x) => x.id)).toEqual(['a', 'b', 'c']); expect(got.came).toBe(1); expect(got.went).toBe(0)
    expect(keepOrder(['a', 'b'], [b]).went).toBe(1)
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
  it('the address is of the project and of the version', () => {
    expect(reviewFromPath(`/workspace/${reviewPath('p1', 'd1')}`)).toEqual({ projectId: 'p1', deliveryId: 'd1' })
    expect(roundFromPath(`/es/workspace/${reviewPath('p1', 'd1')}`)).toEqual({ projectId: 'p1', deliveryId: 'd1' })
    expect(reviewFromPath('/workspace/projects/p1/round/d1')).toBeNull()
  })
})

describe('what proves it', () => {
  it('one that is gone is seen in the version before, and one there is, in this one', () => {
    expect(sceneOf(item({ proof: { kind: 'gone', before: ['x'] } }), input(), false)?.show).toEqual(['v1'])
    expect(sceneOf(item(), input(), false)?.show).toEqual(['v2'])
    expect(sceneOf(item({ els: [], proof: { kind: 'views', now: [], before: [] } }), input(), false)).toBeNull()
  })
  it('the building that holds them is never painted: it would paint them all', () => {
    const els = [['a', 'IfcWall'], ['b', 'IfcBuilding'], ['s', 'IfcBuildingStorey']].map(([g, c]) => ({ g, n: '', c }))
    expect(sceneOf(item({ els }), input(), false)?.parts).toEqual([{ d: 'v2', ids: ['a'] }])
    expect(sceneOf(item({ els: els.slice(1) }), input(), false)).toBeNull()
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
  it('follows the language', () => { expect(reviewT('es-ES', 'Accept')).toBe('Aceptar'); expect(reviewT('xx', 'Accept')).toBe('Accept') })
})

describe('who has it', () => {
  it('beside "assigned" goes the person who has it, and not the one who gave it', () => {
    const w = wordsOf('es'), i = item({ done: { what: 'assign', at: '', by: 'Clara', decision: 'd' } as never })
    const issue = { ...newIssue({ title: 'x', projectId: 'p', assignee: 'Nora' }, 1, 'Clara')!, guid: 'g' }, with_ = input({ issues: [issue], decisions: [{ id: 'd', issue: 'g' } as unknown as Decision] })
    expect([doneText(i, with_, w), byText(i, with_)]).toEqual(['Asignada a Nora', ''])
    expect([doneText(i, input({ issues: [], decisions: [] }), w), byText(i, input({ issues: [], decisions: [] }))]).toEqual(['Asignada', 'Clara'])
  })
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
