import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Decision } from '../../../../../lib/workspace/decide/types'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import type { StoryStep } from '../../../../../lib/workspace/round/story'
import type { Round } from '../../../../../lib/workspace/round/types'
import { LANGS } from '../../projects/strings'
import { roundT } from '../strings'
import { askedSeveral, askedVersions, compareFromPath, comparePath, severalPath } from './place'
import { told } from './story-lines'
import { DICT, historyT } from './strings'
import { broughtBy, pick, replaced, stopsOf, toldBy } from './timeline-stops'
import { broughtText, gapText, toldText, type Said } from './words'

const d = (i: number, o: Partial<Delivery> = {}): Delivery => ({ id: `d${i}`, label: `v${i}`, at: `2026-0${i}-01T10:00:00.000Z`, fileName: `m${i}.ifc`, score: 90, total: 5, byRule: {}, checkKey: 'k', ...o } as unknown as Delivery)
const project = (l: Delivery[]): Project => ({ id: 'p', name: 'Casa', check: { kind: 'profile', id: 'quality' }, deliveries: l } as unknown as Project)
const round = (i: number, o: Partial<Round> = {}, m: Partial<Round['model']> = {}): Round => ({ v: 1, id: `d${i}`, projectId: 'p', fromId: `d${i - 1}`, stream: '', at: '', items: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, proposals: [], quantities: null, timings: { total: 0 }, ...o,
  model: { failure: null, changes: [], byKind: {}, elements: { before: 9, after: 9 }, overlap: 1, guidRegenerated: false, originShift: null, notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 0, meshOnly: 0 }, ...m } })
const line = (id: string, at: string, o: Partial<Decision> = {}): Decision => ({ v: 1, id, projectId: 'p', stream: '', deliveryId: 'd1', label: 'v1', at, by: 'Marta', what: 'accept', why: 'x', prints: [], ...o })
const es: Said = { h: (t, v) => historyT('es', t, v), r: ((t: string, v?: Record<string, unknown>) => roundT('es', t, v)) as Said['r'], lang: 'es' }

describe('the words', () => {
  it('every row is whole, with the same values in every language, and is used', () => {
    const params = (s: string): string => [...new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))].sort().join()
    for (const [en, row] of Object.entries(DICT)) { expect(row, en).toHaveLength(LANGS.length); for (const t of row) { expect(t.trim(), en).not.toBe(''); expect(params(t), en).toBe(params(en)) } }
    const code = readdirSync(__dirname).filter((f) => /\.tsx?$/.test(f) && !/strings|test/.test(f)).map((f) => readFileSync(`${__dirname}/${f}`, 'utf8')).join('\n')
    expect(Object.keys(DICT).filter((k) => !code.includes(`'${k}'`))).toEqual([])
    expect([...code.matchAll(/\bh\('((?:[^'\\]|\\.)+)'/g)].map((m) => m[1]).filter((k) => !DICT[k])).toEqual([])
  })
})

describe('what a version brought', () => {
  const p = project([d(1), d(2)])
  it('v2 is not the first version because somebody deleted v1', () => {
    const left = { ...p, deliveries: p.deliveries.slice(1) }; expect([broughtText(es, broughtBy(p, d(1), null), '', 'v1'), broughtText(es, broughtBy(left, d(2), null), '', 'v2')]).toEqual(['Primera versión', 'La primera que queda'])
  })
  it('says "nothing changed" only when everything was compared', () => {
    const say = (r: Round | null, making = false): string => broughtText(es, broughtBy(p, d(2), r, making), 'v1', 'v2')
    expect(say(round(2))).toBe('No cambió nada')
    const partial = [round(2, {}, { notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 2, meshOnly: 0 } }), round(2, {}, { notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 0, meshOnly: 0, notRecognised: { before: 1, after: 0 } } }), round(2, { cut: true })]
    for (const r of partial) expect(say(r)).toBe('No se vio ningún cambio, pero no se pudo comparar todo')
    // All of it 120.5 m higher and nothing else: it moved, and that is not "no change".
    expect(say(round(2, {}, { originShift: [0, 0, 120.5], notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 0, meshOnly: 3 } }))).toBe('Se movió entera 120,5 m')
    expect(say(null)).toBe('Sin comparar con v1: no se sabe qué cambió')
    for (const [r, making] of [[null, false], [round(2), true], [round(2, { fromId: 'other' }), false], ...(['no-file', 'unreadable', 'too-big', 'other-model', 'skipped'] as const).map((failure) => [round(2, {}, { failure }), false] as const)] as const) { expect(broughtBy(p, d(2), r, making).is).toBe('gap'); expect(say(r, making)).not.toMatch(/No cambió|ningún cambio|undefined|\{\{/) }
    // The file that is missing is said by its name, and only that one.
    expect(say(round(2, {}, { failure: 'no-file' }))).toBe('El archivo de v1 no está en este navegador'); expect(say(round(2, {}, { failure: 'no-file', detail: 'this' }))).toBe('El archivo de v2 no está en este navegador')
    expect(say(round(2, { counts: { new: 1, same: 4, fixed: 2, gone: 0, unknown: 3 } }, { byKind: { moved: 1 } }))).toBe('1 problema nuevo · 2 arreglados · 1 elemento cambiado · 3 que no se saben')
    expect(say(round(2, { counts: { new: 12, same: 4, fixed: 0, gone: 0, unknown: 0 }, rules: { asked: 12 } as never }))).toBe('12 que ya estaban así y ahora se piden')
    const named = Array.from({ length: 5 }, (_, k) => ({ id: `n${k}`, state: 'new', rule: 'RULE_DUPLICATE_NAME', severity: 'info', el: null, m: '' })) as unknown as Round['items']
    expect(say(round(2, { items: named, counts: { new: 7, same: 0, fixed: 0, gone: 0, unknown: 0 } }))).toBe('2 problemas nuevos · 5 nombres repetidos')
  })
  it('a gap has its reason in every language', () => {
    for (const lang of ['en', ...LANGS]) for (const why of ['no-round', 'making', 'stale', 'no-file', 'unreadable', 'too-big', 'other-model', 'skipped', 'not-listed', 'lost', 'repeated-id', 'not-recognised', 'other-check', 'not-run', 'list-cut', 'no-findings', 'no-snapshot', 'not-asked', 'field-gone'] as const) {
      const s: Said = { h: (t, v) => historyT(lang, t, v), r: ((t: string, v?: Record<string, unknown>) => roundT(lang, t, v)) as Said['r'], lang }
      expect(gapText(s, why, 'v2', 'v1'), `${lang} ${why}`).toMatch(/^(?!.*(undefined|\{\{)).{3,}$/)
    }
  })
})

describe('the line', () => {
  it('puts versions and decisions by date, one group of decisions between two versions, and says the version that was taken away', () => {
    const log = [line('a', '2026-01-05T10:00:00.000Z'), line('b', '2026-01-06T10:00:00.000Z', { what: 'later' }), line('c', '2026-03-05T10:00:00.000Z', { deliveryId: 'd9', label: 'v2' }), line('u', '2026-03-06T10:00:00.000Z', { what: 'undo', of: 'a', prints: [] }), line('m', '2026-01-07T10:00:00.000Z', { stream: 'M' })]
    const stops = stopsOf(project([d(1), d(3), d(4, { stream: 'M' })]), '', log)
    expect(stops.map((s) => (s.kind === 'version' ? s.d.label : s.kind !== 'decisions' ? s.kind : `${s.label}${s.gone ? ' gone' : ''} ${toldText(es, s.lines, s.back)}`))).toEqual(['v2 gone 1 aceptada', 'v3', 'v1 1 para más tarde · 1 deshecha', 'v1'])
    expect(toldBy(log.slice(0, 2))).toEqual([['accept', 1], ['later', 1]])
  })
  it('two tabs that decide the same thing at once made one decision, and a long one that was split is one too', () => {
    const on = (...g: string[]): Decision['prints'] => g.map((x) => ({ k: 'problem', key: `R|${x}`, rule: 'R', g: x, c: 'IfcWall', n: '', m: '' }))
    const log = [line('a', '2026-01-05T10:00:00.000Z', { prints: on('w', 'x') }), line('b', '2026-01-05T10:00:01.000Z', { what: 'assign', prints: on('w', 'x') }), line('c', '2026-01-06T10:00:00.000Z', { prints: on('y') }), line('l.1-2', '2026-01-07T10:00:00.000Z', { what: 'later', prints: on('z') }), line('l.2-2', '2026-01-07T10:00:00.000Z', { what: 'later', prints: on('v') })]
    const s = stopsOf(project([d(1)]), '', log)[0]; if (s.kind !== 'decisions') throw new Error()
    expect(toldText(es, s.lines, s.back, s.over)).toBe('1 aceptada · 1 para más tarde · 1 asignada')
    // It is counted no more, and it is still in the list.
    expect(s.lines).toHaveLength(5); expect([...s.over]).toEqual(['a'])
    // Of one that keeps something nobody else decided, it still holds.
    expect([...replaced([line('a', '1', { prints: on('w', 'x') }), line('b', '2', { prints: on('w') })])]).toEqual([])
  })
  it('up to four are chosen, and a fifth takes the place of the first', () => { expect(['a', 'b', 'c', 'd', 'e'].reduce(pick, [] as string[])).toEqual(['b', 'c', 'd', 'e']); expect(pick(['a', 'b'], 'a')).toEqual(['b']) })
  it('its address goes and comes', () => {
    const url = new URL(`https://x/workspace/${comparePath('p1', 'd1', 'd2')}`)
    expect([compareFromPath(url.pathname), askedVersions(url.search)]).toEqual([{ projectId: 'p1' }, { from: 'd1', to: 'd2' }])
    expect(compareFromPath('/workspace/round/p1/compare/review')).toBeNull(); expect(compareFromPath('/workspace/projects/p1')).toBeNull()
  })
  it('says once what is the same version after version, and never joins a gap with "no change"', () => {
    const s = (i: number, o: Partial<StoryStep>): StoryStep => ({ at: `2026-0${i}`, label: `v${i}`, deliveryId: `d${i}`, from: `v${i - 1}`, ...o } as StoryStep)
    const l = told([s(1, { kind: 'quiet' }), s(2, { kind: 'quiet' }), s(3, { kind: 'quiet', soft: true }), s(4, { kind: 'gap', why: 'no-round' }), s(5, { kind: 'gap', why: 'no-round' }), s(6, { kind: 'quiet' })])
    expect(l.map((t) => `${t.since?.label ?? ''}>${t.step.label} ${t.step.kind} ${t.ids.length}`)).toEqual(['>v6 quiet 1', 'v4>v5 gap 2', '>v3 quiet 1', 'v1>v2 quiet 2'])
  })
})

// ── On screen ─────────────────────────────────────────────────────────────────

const rounds = new Map<string, Round>()
vi.mock('../../../../../lib/workspace/round/store', async (real) => ({ ...await real<object>(), getRound: async (id: string) => rounds.get(id) ?? null, roundIds: async () => new Set(rounds.keys()) }))
vi.mock('../../../../../lib/workspace/decide/log', async (real) => ({ ...await real<object>(), useLog: () => LOG }))
const LOG = { lines: [] as Decision[], unread: 0, ok: true }
let box: HTMLDivElement, root: Root
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; rounds.clear(); box = document.createElement('div'); document.body.append(box); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })
const settle = (): Promise<void> => act(async () => { await new Promise((r) => { setTimeout(r, 20) }) })

it('the address of several at once says the models and the versions, and is read back', () => {
  const back = (path: string): unknown => askedSeveral(new URL(`https://x/workspace/${path}`).search)
  for (const s of [{ about: ['S', 'A~option,1'], days: ['2026-01-01', '2026-02-01'] }, { about: [''], of: ['d1', 'd2', 'd3'] }, { about: ['S'], turns: [0, 2] }, {}]) expect(back(severalPath('p1', s))).toEqual(s)
  expect(askedSeveral('?from=a&to=b')).toBeNull(); expect(askedSeveral('?several=1&about=%25E0')).toEqual({})
})

it('a hundred versions show a few, each once, and one without a round never says that nothing changed', async () => {
  const { default: Timeline } = await import('./Timeline')
  const l = Array.from({ length: 100 }, (_, i) => d(1, { id: `d${i + 1}`, label: `v${i + 1}`, at: new Date(Date.UTC(2026, 0, i + 1)).toISOString() }))
  for (let i = 2; i <= 100; i++) if (i !== 98) rounds.set(`d${i}`, round(i))
  act(() => root.render(<Timeline project={project(l)} marks={new Map()} onLook={() => undefined} />)); await settle()
  const rows = [...box.querySelectorAll('li')]
  expect(rows.map((x) => x.querySelector('.font-semibold')?.textContent)).toEqual(['v100', 'v99', 'v98', 'v97', 'v96'])
  expect(rows.map((x) => x.querySelector('[data-testid="brought"]')?.textContent)).toEqual(['Nothing changed', 'Nothing changed', 'Not compared with v97: what changed is not known', 'Nothing changed', 'Nothing changed'])
  expect(rows.map((x) => x.dataset.mark)).toEqual(['full', 'full', 'gap', 'full', 'full'])
  const go = [...box.querySelectorAll('button')].find((b) => b.textContent === 'Compare versions')!
  act(() => go.click()); const boxes = box.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
  expect([boxes.length, boxes[0].checked]).toEqual([5, true])
  act(() => boxes[4].click()); act(() => [...box.querySelectorAll('button')].find((b) => b.textContent === 'Compare v96 with v100')!.click())
  expect(location.pathname + location.search).toBe('/workspace/round/p/compare?from=d96&to=d100')
})
