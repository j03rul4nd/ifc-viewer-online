// @vitest-environment node
// From a round to what leaves the browser: who takes what, the sheet in the
// link, the message and the minutes. The end to end part uses the real engines.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { strFromU8, unzipSync } from 'fflate'
import { minutesHtml } from '../../../components/workspace/sections/round/minutes'
import { causeText, clashT } from '../../../components/workspace/sections/round/viewer/clash-strings'
import { localDay, newIssue, patchIssue, type Issue } from '../issues/model'
import { ABSENT, checkKey, createProject, setPrices, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { costOf } from '../round/cost'
import { emptyModel } from '../round/elements'
import { proposeIssues, type Verdict } from '../round/issues'
import { clearDbs, installBrowser, storage } from '../round/test-kit'
import type { Round, RoundItem } from '../round/types'
import type { ClashRun } from '../round-clash/types'
import { MAX_PACKED, packSheet, sheetOf } from './link'
import { openSheet } from './link-open'
import { messageParts, messageText } from './message'
import { minutesBlocks, minutesData, minutesText, classText } from './minutes'
import { partNames, partsBcf } from './parts'
import { asSent, assign, ofChain, parcels, toAssign } from './send'
import { DICT, LANGS, trFor } from './strings'
import type { LinkSheet, Parcel } from './types'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

const NAME = 'RULE_EMPTY_NAME', KEY = 'profile:quality', T0 = '2026-12-01T10:00:00.000Z', T1 = '2026-12-10T10:00:00.000Z', T2 = '2026-12-20T10:00:00.000Z'
const gid = (n: number): string => `1AbCdEfGhIjKlMnO${String(n).padStart(6, '0')}`
const del = (id: string, at: string, o: Partial<Delivery> = {}): Delivery => ({ id, label: id, at, fileName: `${id}.ifc`, size: 1, sha256: id, score: 80, total: 0, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: KEY, ...o })
const project = (...deliveries: Delivery[]): Project => ({ ...createProject([], { name: 'Casa Ivo', client: 'Promotora', check: { kind: 'profile', id: 'quality' } })[1]!, id: 'p', deliveries })
const item = (g: string | null, state: RoundItem['state'], rule = NAME, o: Partial<RoundItem> = {}): RoundItem => ({ id: `${rule}|${g}|${state}`, state, rule, severity: 'error', el: g ? { g, n: '', c: 'IfcWall', storey: 'Planta 1' } : null, m: 'Element has no name', ...o })
const roundOf = (d: Delivery, from: Delivery | null, items: RoundItem[], o: Partial<Round> = {}): Round => ({
  v: 1, id: d.id, projectId: 'p', fromId: from?.id ?? null, stream: d.stream ?? '', at: d.at, items, counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0, ...Object.fromEntries((['new', 'same', 'fixed', 'gone', 'unknown'] as const).map((s) => [s, items.filter((i) => i.state === s).length])) },
  model: emptyModel(from ? null : 'first'), proposals: [], quantities: null, timings: { total: 0 }, ...o,
})
let seq = 0
const issue = (o: Partial<Issue> & { rule?: string; from?: string; stream?: string } = {}): Issue => { const { rule = NAME, from = 'v1', stream, ...i } = o, n = i.n ?? ++seq; return { ...newIssue({ title: `Issue ${n}`, projectId: 'p', origin: { deliveryId: from, label: from, rule, checkKey: KEY, ...(stream ? { stream } : {}) } }, n, 'me', i.created ?? T0)!, ...i } }
const found = (g: string | null, r = NAME, o: Partial<StoredIssue> = {}): StoredIssue => ({ r, s: 'error', g, c: 'IfcWall', n: '(unnamed)', m: 'Element has no name', ...o })
const v1 = del('v1', T1), v2 = del('v2', T2)

describe('what a person gets of an issue', () => {
  const p = [1, 2, 3].map((n) => gid(n)), i = issue({ elements: p.map((g) => ({ g })), assignee: 'Marta' }), els = (r: Round | null): string[] => asSent(i, r).elements.map((e) => e.g)
  it('is only what still fails', () => {
    expect(els(roundOf(v2, v1, [item(p[0], 'fixed'), item(p[1], 'same')]))).toEqual([p[1]])
    expect(els({ ...roundOf(v2, v1, [item(gid(9), 'new')]), renamed: { [p[2]]: gid(9) } })).toEqual([gid(9)])
  })
  it('is all of it when the round is not sure', () => {
    for (const r of [null, roundOf(v2, v1, [item(p[0], 'fixed')]), roundOf(v2, v1, [item(p[1], 'same', 'RULE_B')]), roundOf(v2, v1, [item(p[1], 'same')], { cut: true }), roundOf(v2, v1, [item(p[1], 'same'), item(null, 'unknown')])]) expect(els(r)).toEqual(p)
  })
})

describe('what nobody has', () => {
  const p = project(v1, v2), round = roundOf(v2, v1, [item(gid(1), 'new'), item(gid(2), 'new'), item(gid(3), 'same'), item('x', 'new', 'RULE_B', { severity: 'warning' })])
  it('leaves out what an open issue already has', () => {
    const mine = issue({ elements: [{ g: gid(1) }], assignee: 'Marta' })
    expect(toAssign({ project: p, round, issues: [mine] })).toMatchObject([{ rule: NAME, severity: 'error', items: [{ el: { g: gid(2) } }], suggest: { who: 'Marta', why: 'same-rule' } }, { rule: 'RULE_B', suggest: { who: 'Marta', why: 'same-discipline' } }])
    // By its new identifier too, and one that this round proposes to open again.
    expect(toAssign({ project: p, round: { ...round, renamed: { old: gid(1) } }, issues: [issue({ elements: [{ g: 'old' }, { g: gid(2) }] })] }).map((x) => x.rule)).toEqual(['RULE_B'])
    const back = issue({ elements: [{ g: gid(1) }, { g: gid(2) }], status: 'resolved' }), prop = { guid: back.guid, n: 1, title: '', assignee: '', suggest: 'reopen' as const, left: 2, of: 2, gone: 0, unknown: 0, now: [], before: [] }
    expect(toAssign({ project: p, round: { ...round, proposals: [prop] }, issues: [back] }).map((x) => x.rule)).toEqual(['RULE_B'])
    expect(toAssign({ project: p, round: { ...round, proposals: [{ ...prop, done: { what: 'kept', at: '', by: '' } }] }, issues: [back] }).map((x) => x.rule)).toEqual([NAME, 'RULE_B'])
    // Closed, of another project, discipline or check: it is nobody's.
    for (const o of [{ status: 'closed' as const }, { projectId: 'q' }, { stream: 'S' }]) expect(toAssign({ project: p, round, issues: [issue({ elements: [{ g: gid(1) }], ...o })] })[0].items).toHaveLength(2)
  })
  it('says what goes along when nobody ever had the rule', () => {
    expect(toAssign({ project: p, round, issues: [] })[0]).toMatchObject({ also: 1, suggest: null })
    expect('also' in toAssign({ project: p, round, issues: [issue()] })[0]).toBe(false)
  })
  it('suggests from the history of the project, and nobody when it is a tie', () => {
    const who = (l: Issue[], r = round): unknown => toAssign({ project: p, round: r, issues: l })[0].suggest
    expect(who([issue({ assignee: 'Ana', created: T0, status: 'closed' }), issue({ assignee: 'Pau', created: T1, status: 'closed' })])).toEqual({ who: 'Pau', why: 'same-rule' })
    expect(who([issue({ rule: 'R', assignee: 'Marta' }), issue({ rule: 'R', assignee: 'marta ' }), issue({ rule: 'R', assignee: 'Pau' })])).toEqual({ who: 'Marta', why: 'same-discipline' })
    expect(who([issue({ rule: 'R', assignee: 'Ana' }), issue({ rule: 'R', assignee: 'Pau' })])).toBeNull()
    expect(who([issue({ rule: 'R', assignee: 'Ana', stream: 'S' }), issue({ rule: 'R', assignee: 'Ana', projectId: 'q' })])).toBeNull()
  })
  it('makes the issue with what is new, or with all when there was none', () => {
    const findings = [found(gid(1)), found(gid(2)), found(gid(3)), found('x', 'RULE_B')], base = { project: p, delivery: v2, findings, round, rule: NAME, who: 'Marta', title: 'Names' }
    const some = assign({ ...base, issues: [issue({ elements: [{ g: gid(3) }] })] })
    expect(some).toMatchObject({ title: 'Names', assignee: 'Marta', projectId: 'p', priority: 'high', elements: [{ g: gid(1) }, { g: gid(2) }], origin: { deliveryId: 'v2', label: 'v2', rule: NAME, checkKey: KEY } })
    expect(assign({ ...base, issues: [] }).elements).toHaveLength(3)
    // With that issue made, nobody is left without it.
    expect(toAssign({ project: p, round, issues: [{ ...issue(), ...newIssue(some, 9, 'me')! }] }).map((x) => x.rule)).toEqual(['RULE_B'])
  })
  it('problems of the file and empty properties go by their text and their property', () => {
    const R = 'RULE_COORDINATE_OFFSET', P = 'RULE_EMPTY_PROPERTY_VALUE', prop = (x: string): string => `Property "${x}" in Pset "Pset_WallCommon" has an empty or null value`
    const r = roundOf(v2, v1, [item(null, 'new', R, { m: 'It is 1200 m away' }), item(null, 'new', P, { m: prop('A') }), item(null, 'same', P, { m: prop('B') })])
    const findings = [found(null, R, { c: '', n: '(model)', m: 'It is 1200 m away' }), found(gid(1), P, { m: prop('A') }), found(gid(2), P, { m: prop('B') })], base = { project: p, delivery: v2, findings, round: r, who: '', title: 'x' }
    const file = assign({ ...base, issues: [issue({ rule: R })], rule: R }), one = assign({ ...base, issues: [issue({ rule: P })], rule: P })
    expect([file.origin!.keys, file.elements]).toEqual([[`${R}||(model)|It is # m away`], []])
    expect([one.origin!.keys, one.elements!.map((e) => e.g)]).toEqual([[`${P}|Property "A" in Pset "Pset_WallCommon"`], [gid(1)]])
    expect(toAssign({ project: p, round: r, issues: [{ ...issue(), ...newIssue(file, 1, '')! }, { ...issue(), ...newIssue(one, 2, '')! }] })).toEqual([])
  })
  it('the issue it makes is followed by the round after', () => {
    const v3 = del('v3', '2026-12-22T10:00:00.000Z'), made = newIssue(assign({ project: p, delivery: v2, findings: [found(gid(1)), found(gid(2))], round, issues: [issue({ elements: [] })], rule: NAME, who: 'Marta', title: 'Names' }), 5, 'me')!
    const verdict = (left: string[]): Verdict => ({ isGone: () => false, isHere: () => true, blind: () => null, count: () => left.length, isProperty: () => false, field: () => ({ state: 'unknown', ids: [] }), element: (_, g) => ({ state: left.includes(g) ? 'left' : 'fixed', ids: [g] }), key: () => 'fixed', follow: (g) => g })
    const ask = (left: string[]) => proposeIssues({ project: project(v1, v2, v3), delivery: v3, issues: [made], verdict: verdict(left), renamed: {} }).proposals
    expect(ask([])).toMatchObject([{ guid: made.guid, suggest: 'resolve', of: 2 }])
    expect(ask([gid(1)])).toEqual([])
  })
})

describe('what each person gets', () => {
  it('one parcel per person, what is late first and then as they were made, and nobody’s last', () => {
    const p = project(v1, v2), again = issue({ n: 3, assignee: 'marta ' }), list = [issue({ n: 1, assignee: 'Marta', from: 'v2' }), issue({ n: 2, assignee: 'Marta', due: '2026-12-01', stream: 'S' }), again, issue({ n: 4 }), issue({ n: 5, assignee: 'Ana' }), issue({ n: 6, assignee: 'Ana', status: 'resolved' }), issue({ n: 7, assignee: 'Ana', projectId: 'q' })]
    const round = roundOf(v2, v1, [], { proposals: [{ guid: again.guid, n: 3, title: '', assignee: '', suggest: 'reopen', left: 1, of: 1, gone: 0, unknown: 0, now: [], before: [], done: { what: 'reopened', at: '', by: '' } }] })
    expect(parcels({ project: p, round, issues: list, today: '2026-12-21' }).map((x) => [x.who, x.issues.map((i) => i.n), x.fresh, x.back, x.waiting])).toEqual([['Ana', [5], 0, 0, 1], ['Marta', [2, 1, 3], 1, 1, 1], ['', [4], 0, 0, 1]])
    expect(parcels({ project: p, round, issues: [] })).toEqual([])
  })
})

const words = ['Muro sin nombre en la fachada norte', 'Puerta cortafuegos sin resistencia al fuego', 'Falta el código de clasificación', '走廊的墙没有名称', 'Forjado con «volumen» no medible & más', 'Pilar movido: revisar la cimentación']
const parcelOf = (n: number, els = 8, who = 'Marta Muñoz'): Parcel => ({ who, fresh: 0, back: 0, waiting: n, issues: Array.from({ length: n }, (_, i) => issue({ n: i + 1, title: `${words[i % words.length]} ${i}`, description: `Revisar con la dirección de obra antes del viernes. ${words[(i * 5) % words.length]}`, assignee: who, due: i % 3 ? null : '2026-12-24', elements: Array.from({ length: els }, (_, k) => ({ g: Array.from({ length: 22 }, (_, c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_$'[(i * 7919 + k * 104729 + c * c * 31 + i * c * 17 + k * c * 13) % 64]).join(''), n: `Muro básico:Ladrillo ${k}`, c: 'IfcWall' })) })) })
const P2 = project(v1, v2)
const sheet = (n: number, els?: number): LinkSheet => sheetOf(parcelOf(n, els), { project: P2, delivery: v2, by: 'Joan' })

describe('the sheet in the link', () => {
  it('goes and comes back the same when it fits', async () => {
    const s = sheet(1), packed = await packSheet(s)
    expect(packed).toMatch(/^[\w-]+$/)
    expect(await openSheet(packed)).toEqual(s)
    expect(s).toMatchObject({ project: 'Casa Ivo', version: 'v2', /* The day it is written, and not the one of its version. */ date: localDay(), from: 'Joan', who: 'Marta Muñoz', items: [{ n: 1, due: '2026-12-24', priority: 'normal' }] })
  })
  it('always fits, details go before issues, and it says what is missing', async () => {
    for (const n of [0, 1, 30, 500, 3000]) {
      const packed = await packSheet(sheet(n)), back = (await openSheet(packed))!
      expect([n, packed.length <= MAX_PACKED, back.items.length + (back.more ?? 0)]).toEqual([n, true, n])
      for (const i of back.items) expect(i.els.length + (i.more ?? 0)).toBe(8)
      // What is wrong and where are the last: an issue that is there has both.
      if (back.more) expect(back.items.every((i) => i.els.length === 1 && !!i.els[0][0] && !i.els[0][3] && !i.text)).toBe(true)
      // The most urgent are the ones that stay.
      expect(back.items.map((i) => i.n)).toEqual(back.items.map((_, i) => i + 1))
    }
  })
  it('one issue with thousands of elements', async () => {
    const back = (await openSheet(await packSheet(sheet(1, 7000))))!
    expect(back.items[0].els.length).toBeGreaterThan(10)
    expect(back.items[0].els.length + back.items[0].more!).toBe(7000)
  })
  it('has only what that person needs, with the storey and the identifiers of now', () => {
    const i = issue({ assignee: 'Marta', elements: [{ g: 'old', n: 'Muro', c: 'IfcWall' }], comments: [{ guid: 'c', at: T1, by: 'Boss', text: 'secret' }] })
    const s = sheetOf({ who: 'Marta', issues: [i], fresh: 0, back: 0, waiting: 1 }, { project: P2, delivery: v2, by: 'Joan', round: roundOf(v2, v1, [item(gid(1), 'same')], { renamed: { old: gid(1) } }) })
    expect(s.items[0].els).toEqual([['Muro', 'IfcWall', 'Planta 1', gid(1)]])
    expect(Object.keys(s).sort()).toEqual(['date', 'from', 'items', 'project', 'v', 'version', 'who'])
    expect(JSON.stringify(s)).not.toMatch(/secret|Boss|Promotora|v2\.ifc|"p"/)
    expect(JSON.stringify(s)).not.toContain(i.guid)
  })
  const raw = (v: unknown): string => gzipSync(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url')
  it('nothing damaged opens', async () => {
    const good = await packSheet(sheet(3)), v = sheet(1), it0 = v.items[0]
    for (const bad of ['', '#', 'not base64!', 'AAAA', good.slice(0, -20), good.slice(20), `${good.slice(0, 50)}AAAA${good.slice(54)}`, raw(''), raw('null'), raw('[]'), raw('{'), raw('"x"'), 'A'.repeat(50_000), raw('['.repeat(100_000))]) expect(await openSheet(bad)).toBeNull()
    for (const o of [{ v: 2 }, { v: '1' }, { project: 5 }, { who: null }, { date: 'x' }, { date: '2026-13-40' }, { items: {} }, { items: [null] }, { items: [{ ...it0, n: '1' }] }, { items: [{ ...it0, n: -1 }] }, { items: [{ ...it0, title: {} }] }, { items: [{ ...it0, els: 'x' }] }, { items: [{ ...it0, els: [['a', 'b', 'c']] }] }, { items: [{ ...it0, els: [['a', 'b', 'c', 4]] }] }]) expect([JSON.stringify(o).slice(0, 60), await openSheet(raw({ ...v, ...o }))]).toEqual([JSON.stringify(o).slice(0, 60), null])
    expect(await openSheet(undefined as never)).toBeNull()
  })
  it('a small file with a gigabyte inside is let go', async () => {
    const bomb = gzipSync(Buffer.alloc(20 * 1024 * 1024, 32)).toString('base64url')
    expect(bomb.length).toBeLessThan(32_000)
    const t = performance.now()
    expect(await openSheet(bomb)).toBeNull()
    expect(performance.now() - t).toBeLessThan(1500)
  })
  it('what is too long is cut, what is hidden goes, and nothing extra comes in', async () => {
    const s = (await openSheet(raw({ ...sheet(1), extra: 1, __proto__x: 1, more: 1e99, project: `A\u0000\u202Eb\u0007${'x'.repeat(500)}`, items: [{ n: 1, title: '<img onerror=x>\n\u2028two', priority: 'evil', due: 'soon', text: `a\r\nb\u0008${'y'.repeat(5000)}`, more: -5, onclick: 'x', els: [['n', 'c', 's', 'javascript:alert(1)'], ...Array.from({ length: 330 }, () => ['a', 'b', 'c', gid(1)])] }] })))!
    expect([s.project.slice(0, 4), s.project.length, s.more]).toEqual(['Abxx', 120, 1_000_000])
    expect(s.items[0]).toMatchObject({ title: '<img onerror=x> two', priority: 'normal', more: 31 })
    expect([s.items[0].text!.length, s.items[0].text!.slice(0, 4), s.items[0].els.length, s.items[0].els[0][3], 'due' in s.items[0], Object.keys(s.items[0]).sort(), Object.keys(s).sort()]).toEqual([1000, 'a\nby', 300, '', false, ['els', 'more', 'n', 'priority', 'text', 'title'], ['date', 'from', 'items', 'more', 'project', 'v', 'version', 'who']])
  })
})

describe('the words', () => {
  const src = ['message.ts', 'minutes.ts', 'minutes-words.ts', 'told-said.ts', 'client-page.ts', 'project-minutes.ts', 'week.ts', 'rules-said.ts', 'left.ts', 'options-said.ts', 'examples.ts', 'name.ts', 'rule-words.ts'].map((f) => readFileSync(join(process.cwd(), 'src/lib/workspace/round-send', f), 'utf8')).join('\n')
  /** The screens that borrow these words: one of them was in English in every language. */
  const dir = join(process.cwd(), 'src/components/workspace/sections/round'), screens = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).map((f) => readFileSync(join(dir, f), 'utf8')).filter((t) => /\btr\b[^=\n]*\} = useS\(\)/.test(t)).join('\n')
  it('every row has the nine languages, with the same values in each', () => {
    const vars = (t: string): string => (t.match(/\{\{\w+\}\}/g) ?? []).sort().join()
    for (const [en, row] of Object.entries(DICT)) { expect(row, en).toHaveLength(LANGS.length); for (const t of row) { expect(t.trim(), en).not.toBe(''); expect(vars(t), `${en} → ${t}`).toBe(vars(en)) } }
  })
  it('every text that is asked for has its row, and there are no others', () => {
    const asked = new Set([...src.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1]))
    const there = new Set([...screens.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1]))
    expect(Object.keys(DICT).filter((k) => !asked.has(k) && !there.has(k))).toEqual([])
    const direct = [...src.matchAll(/(?:\btr\(|\bsome\(|\bn2\(|many\(tr, |say\()'([^']+)'(?:, '([^']+)')?(?:, '([^']+)')?/g)].flatMap((m) => m.slice(1).filter(Boolean))
    expect(direct.length).toBeGreaterThan(60)
    expect(direct.filter((k) => !DICT[k])).toEqual([])
    expect([...screens.matchAll(/(?<!\w)tr\((?:[^'()]*\? )?'([^']+)'(?:\s*:\s*'([^']+)')?/g)].flatMap((m) => m.slice(1).filter(Boolean)).filter((k) => !DICT[k])).toEqual([])
    for (const table of ['DISCIPLINE', 'CLASS', 'RULE', 'KIND_WORDS', 'WHY']) for (const [, v] of new RegExp(`const ${table}\\b[^=]*= \\{([\\s\\S]*?)\\n?\\}`).exec(src)![1].matchAll(/[:[,] ?'([^']+)'(?!:)/g)) expect([v, !!DICT[v]]).toEqual([v, true])
  })
  it('says the model of its issues, and not the one of the page', () => {
    const a = del('a1', T1), b = { ...del('b1', T2), stream: 'S', trade: 'S' } as Delivery, P = project(a, b), one = parcelOf(1), mine = { ...one, issues: one.issues.map((i) => ({ ...i, origin: { ...i.origin!, deliveryId: 'a1', stream: undefined } })) } as Parcel
    const of = (p: Parcel): string[] => messageParts(p, { project: P, delivery: b }).refs.map((r) => r.v)
    expect(of(mine)).toEqual([a.label]); expect(partNames([mine], { project: P, delivery: b, nobody: '', tr: trFor('es') })[0]).not.toMatch(/Estructura|Structure/)
    const hand = { ...one, issues: one.issues.map(({ origin: _, ...i }) => i) } as Parcel
    expect(of(hand)).toEqual([]); expect(messageText(messageParts(hand, { project: P, delivery: b }), trFor('es'), 'es')).toContain(`Te escribo por ${P.name}. Tienes`)
  })
  it('the message, in Spanish', () => {
    const p = parcelOf(7), m = messageText(messageParts({ ...p, fresh: 2, back: 1 }, { project: P2, delivery: v2, link: 'https://x/r/#abc', today: '2026-12-30' }), trFor('es'), 'es')
    expect(m.split('\n').slice(0, 5)).toEqual(['Hola, Marta Muñoz:', '', 'Te escribo por Casa Ivo: v2. Tienes 7 incidencias abiertas. 2 son nuevas. 1 ha vuelto a fallar. 3 están fuera de plazo.', '', '· #1 Muro sin nombre en la fachada norte 0 (para el 24 de diciembre de 2026)'])
    expect(m).toMatch(/· y 2 más\n\nLa lista, para abrirla sin cuenta:\nhttps:\/\/x\/r\/#abc$/)
    expect(messageText(messageParts({ ...parcelOf(1), who: '' }, { project: P2, delivery: v2, today: '2026-12-01' }), trFor('es'), 'es')).toMatch(/^Hola:\n\n.*Hay 1 incidencia abierta sin asignar\.\n\n· Muro[^\n]*$/)
    expect(messageText(messageParts({ ...parcelOf(1), fresh: 1 }, { project: P2, delivery: v2, today: '2026-12-01' }), trFor('es'), 'es')).toContain('Tienes 1 incidencia abierta. Es nueva.')
  })
})

describe('the minutes', () => {
  const run = (o: Partial<ClashRun> = {}): ClashRun => ({ v: 1, id: 'v2', projectId: 'p', at: T2, sides: [{ deliveryId: 'v2', stream: '', label: 'v2', fileName: 'secret_ARQ.ifc' }, { deliveryId: 's', stream: 'S', label: 'v1', fileName: 's.ifc' }], clashes: [], total: 0, causes: [], notChecked: [], noShape: 0, tolerance: 0.01, ms: 1, ...o })
  const items = [item(gid(1), 'fixed'), item(gid(2), 'same'), item(gid(3), 'new'), item(gid(4), 'gone'), item(gid(5), 'unknown', NAME, { why: 'not-run' })]
  const model = { ...emptyModel(null), byKind: { moved: 1, added: 2 }, notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 3, meshOnly: 0 } }
  const quantities = [{ ifcClass: 'IfcWall', countBefore: 2, countAfter: 3, volumeBefore: 4, volumeAfter: 6.5, volumeMeasured: 5, volumeTotal: 5, measuredBefore: 2, measuredAfter: 3 }, { ifcClass: 'IfcDoor', countBefore: 1, countAfter: 2, volumeBefore: 0, volumeAfter: 0, volumeMeasured: 0, volumeTotal: 3 }]
  const round = roundOf(v2, v1, items, { model, quantities }), prices = { currency: 'EUR', prices: { IFCWALL: { unit: 'm3' as const, price: 100 } }, updated: '' }, tr = trFor('es'), p = { ...project(v1, v2), discipline: 'Arquitectura', prices }
  const closed = patchIssue(issue({ title: 'Cerrada' }), { status: 'closed' }, 'Ana', '2026-12-21T00:00:00.000Z'), before = patchIssue(issue({ title: 'De antes' }), { status: 'closed' }, 'Ana', '2026-12-11T00:00:00.000Z')
  const issues = [closed, before, issue({ title: 'Abierta', assignee: 'Marta', due: '2026-12-15' }), issue({ title: 'De estructura', stream: 'S' })]
  const data = (o: Partial<Parameters<typeof minutesData>[0]> = {}) => minutesData({ project: p, delivery: v2, from: v1, round, issues, withCost: true, clashes: null, today: '2026-12-22', ...o })
  it('says it all, in order, with what is not known', () => {
    const t = minutesText(data({ clashes: run({ notChecked: [] }) }), tr, 'es')
    const at = ['Acta de Arquitectura · v2', 'PROBLEMAS RESPECTO A LA V1', 'Elementos sin nombre: Nuevos 1 · Siguen ahí 1 · Arreglados 1', '1 más ya no está porque se ha quitado su elemento.', '1 más está en esta versión y no se sabe si es nuevo. El final de esta acta dice por qué.', 'CHOQUES', 'No se han encontrado choques. Arquitectura · v2 se ha comparado con Estructura · v1.', 'CAMBIOS EN EL MODELO', '2 elementos nuevos', 'CANTIDADES Y COSTE', 'Estimación de una parte del cambio: unos +250 €', 'Sin precio: Puertas.', 'INCIDENCIAS', 'Cerrada', 'Abierta (era para el 15 de diciembre de 2026)', 'QUÉ NO SE HA COMPARADO', '3 elementos no tienen forma y no se sabe si han cambiado.'].map((x) => t.replace(/\u00a0/g, ' ').indexOf(x))
    expect(at.every((x) => x >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(t).not.toMatch(/De antes|De estructura|secret|undefined|NaN|\{\{|Ifc|RULE_/)
  })
  it('says with which rules it was checked, and what does not meet them', () => {
    const check = { kind: 'ids', name: 'Junta', xml: '<ids/>' } as const, ids = { passed: 5, failed: 2, total: 8, failing: [{ name: 'Estancias', failed: 1 }, { name: 'Fuego', failed: 4 }] }
    const with_ = (o: Partial<Delivery>, found: StoredIssue[] = []): string => { const d = { ...v2, ...o }, q = { ...p, check, deliveries: [v1, d] }; return minutesText(minutesData({ project: q, delivery: d, from: v1, round, issues, clashes: null, found, today: '2026-12-22' }), tr, 'es') }
    const t = with_({ checkKey: checkKey(check), rules: 'Junta', ids }, [{ r: 'ids:Estancias', s: 'error', g: null, c: '', n: '', m: ABSENT }])
    expect(t).toContain('Comprobado con «Junta».'); expect(t).toContain('No se cumplen 2 de 8 reglas.'); expect(t).toContain('Estancias: se exige al menos uno y el modelo no tiene ninguno'); expect(t).toContain('Fuego: 4')
    expect(with_({})).toContain('Comprobado con otras reglas. No son las que el proyecto tiene ahora, que son «Junta».')
    // One of our profiles that has not changed: there is nothing to say.
    expect(minutesText(data(), tr, 'es')).not.toContain('Comprobado con')
  })
  it('is of the day it is made, says when the version came in, and calls each issue by its number', () => {
    const two = [issue({ title: 'Choque en el pasillo', n: 7 }), issue({ title: 'Choque en el pasillo', n: 9 })], t = minutesText(data({ issues: two }), tr, 'es'), head = t.split('\n').slice(0, 4).join('\n')
    expect(head).toContain('22 de diciembre de 2026'); expect(t).toContain('Esta versión llegó el 20 de diciembre de 2026.')
    expect([t.includes('#7 Choque en el pasillo'), t.includes('#9 Choque en el pasillo')]).toEqual([true, true])
    // The same day it is not said twice.
    expect(minutesText(data({ today: localDay(new Date(v2.at)) }), tr, 'es')).not.toContain('Esta versión llegó')
  })
  it('the whole change only when every line has its amount', () => {
    expect(minutesText(data({ project: { ...p, prices: { ...prices, prices: { ...prices.prices, IFCDOOR: { unit: 'unit', price: 1386.14 } } } } }), tr, 'es').replace(/\u00a0/g, ' ')).toContain('Estimación del cambio: unos +1640 €')
  })
  it('repeated names are said apart, and do not swell the table', () => {
    const d = data(), row = { rule: 'RULE_DUPLICATE_NAME', new: 2000, same: 248, fixed: 0, accepted: 0 }, more = { ...d, rules: [row, ...d.rules], counts: { ...d.counts, new: d.counts.new + 2000, same: d.counts.same + 248 } }
    const text = (x: typeof d): string => minutesText(x, tr, 'es'), t = text(more)
    expect(t).toContain('Y 2248 nombres repetidos, que casi nunca son un fallo.'); expect(t).not.toContain('Nombres repetidos'); expect(t.replace(/Y 2248 nombres[^\n]*\n/, '')).toBe(text(d))
    // Somebody decided about them, or the list is not whole: then they stay where they were.
    for (const o of [{ rules: [{ ...row, accepted: 5 }, ...d.rules], settled: 5 }, { cut: true }]) expect(text({ ...more, ...o })).toContain('Nombres repetidos')
  })
  it('names people only when it is asked to', () => {
    expect(minutesText(data(), tr, 'es')).not.toMatch(/Marta|Sin asignar/)
    expect(JSON.stringify(data())).not.toContain('Marta')
    expect(minutesText(data({ withPeople: true }), tr, 'es')).toContain('Marta: 1')
  })
  it('with the cost asked for, it never keeps quiet: it does not change, or it is not known', () => {
    const say = (o: Partial<typeof round>, q = p): string => { const t = minutesText(data({ project: q, round: { ...round, ...o } }), tr, 'es'); return t.slice(t.indexOf('CANTIDADES')) }
    expect(say({ quantities: [] })).toContain('El coste no cambia.')
    expect(say({ quantities: [quantities[1]] })).toContain('El coste no se sabe: nada de lo que cambia tiene precio.')
    expect(say({ quantities: undefined })).toContain('El coste no se sabe.')
    expect(minutesText(data({ withCost: false, round: { ...round, quantities: [] } }), tr, 'es')).not.toMatch(/coste/i)
  })
  it('without prices there is no money, and unread lines give none', () => {
    const t = minutesText(data({ withCost: false }), tr, 'es')
    expect([/€|precio|estima|coste/i.test(t), t.includes('Muros: Antes 2 · Ahora 3 · m³ antes 4 · m³ ahora 6,5')]).toEqual([false, true])
    const blind = { ...round, model: { ...model, notCompared: { ...model.notCompared, unreadable: 2 } } }, u = minutesText(data({ round: blind }), tr, 'es')
    expect(minutesText(data({ round: blind, withCost: false }), tr, 'es')).not.toMatch(/coste|€/)
    expect([u.includes('El coste no se ha estimado: una parte de un archivo no se ha podido leer.'), u.includes('€')]).toEqual([true, false])
  })
  it('"no clashes" always says between what, and what was left out', () => {
    const t = (r: ClashRun): string => minutesText(data({ clashes: r }), tr, 'es'), s = run().sides[1]
    expect(t(run({ sides: [run().sides[0]], notChecked: [{ side: s, why: 'no-file' }] }))).toMatch(/CHOQUES\nSolo se han buscado elementos repetidos dentro de Arquitectura · v2: no había otro modelo con el que compararlo\. No se ha[^\n]+\nSin comprobar: Estructura · v1\./)
    expect(t(run({ sides: [run().sides[0]] }))).toContain('ELEMENTOS DIBUJADOS DOS VECES')
    expect(t(run({ sides: [s], notChecked: [{ side: run().sides[0], why: 'too-big' }], total: 4 }))).toMatch(/CHOQUES\nEn esta versión no se han podido buscar choques\.\nSin comprobar: Arquitectura · v2\.\n/)
    expect(minutesText(data({ clashes: null }), tr, 'es')).toContain('En esta versión no se han buscado choques.')
    expect(t(run({ steel: [{ d: 1, n: 1200 }], cut: true, total: 30_000, clashes: [] }))).toMatch(/al menos 0 choques[^\n]*\nEl armado de Estructura · v1 no se ha comprobado: 1200 barras y mallas\./)
    expect(t(run({ noShape: 4 }))).toContain('Entre todos los modelos, 4 elementos no tienen forma y no se sabe si chocan.')
    expect(minutesText(data({ clashes: run({ total: 1 }) }), tr, 'es')).toContain('Se ha encontrado 1 choque. Arquitectura · v2 se ha comparado con Estructura · v1.\n')
    const w = (n: string, c: string, d: number) => ({ d, g: n, n, c }), hit = (a: ReturnType<typeof w>, b: ReturnType<typeof w>, kind: 'hard' | 'duplicate' = 'hard') => ({ a, b, kind, at: [0, 0, 0] as [number, number, number] })
    // By kind of element, whichever of the two is written first: the names of the elements are of the ones who draw.
    expect(t(run({ total: 4, clashes: [hit(w('W1', 'IFCWALL', 0), w('B1', 'IFCBEAM', 1)), hit(w('B2', 'IFCBEAM', 1), w('W2', 'IFCWALLSTANDARDCASE', 0)), hit(w('S', 'IFCSLAB', 0), w('B1', 'IFCBEAM', 1)), hit(w('W1', 'IFCWALL', 0), w('W9', 'IFCWALL', 0), 'duplicate')] }))).toMatch(/3 choques[^]*- Muros con vigas de Estructura: 2\n- Forjados con vigas de Estructura: 1\n- Total: 3\n[^]*Elementos dibujados dos veces: 1/)
  })
  it('two models that do not meet are not "no clashes"', () => {
    const t = (r: ClashRun): string => minutesText(data({ clashes: r }), tr, 'es'), m = run().sides[1], three = [...run().sides, { ...m, stream: 'M', deliveryId: 'm' }]
    const lost = 'Arquitectura · v2 y Estructura · v1 no coinciden en el espacio'
    expect(t(run({ apart: [[0, 1]] }))).toContain(lost)
    expect(t(run({ apart: [[0, 1]] }))).not.toContain('No se han encontrado choques')
    // With a third one that does meet, both things are true.
    expect(t(run({ sides: three, apart: [[0, 1]] }))).toMatch(new RegExp(`No se han encontrado choques[^\\n]*\\n${lost}`))
    expect(t(run({ byDesign: { twice: 3, embedded: 2 } }))).toContain('Entre todos los modelos, 5 cruces normales no se cuentan.')
  })
  it('says the causes with the words of the clash viewer and without the name of a file', () => {
    const e = { d: 0, g: 'g', n: 'Muro 1', c: 'IFCWALL' }, cause = { id: 'c', kind: 'moved-model' as const, clashes: [0], classes: ['IFCWALL', 'IFCBEAM'] as [string, string], storeys: [], params: { sideA: 1, sideB: 0, by: 0.5, twins: 12 }, show: 0 }
    const t = minutesText(data({ clashes: run({ total: 1, clashes: [{ a: e, b: { ...e, d: 1 }, kind: 'hard', at: [0, 0, 0] }], causes: [cause] }) }), tr, 'es', { cause: (c, r) => causeText(c, r, clashT('es')).title, cls: () => '' })
    expect(t).toContain('- El modelo de Arquitectura está desplazado 0,50 m respecto a Estructura')
    expect(t).not.toContain('secret')
  })
  it('a first version, one that was not compared and one with nothing', () => {
    const first = minutesText(data({ delivery: v1, from: null, round: roundOf(v1, null, [item(gid(1), 'new')]), issues: [] }), tr, 'es')
    expect(first).toContain('Es la primera versión: no hay otra con la que compararla.\n- Elementos sin nombre: 1\n')
    expect(first).not.toMatch(/CAMBIOS|COMPARADO|Arreglados/)
    expect(minutesText(data({ round: roundOf(v2, v1, [], { model: { ...emptyModel('no-file'), detail: 'this' } }), issues: [] }), tr, 'es')).toContain('no se conserva el archivo de esta versión')
    expect(minutesText(data({ round: roundOf(v2, v1, [], { model: emptyModel('no-file') }), issues: [] }), tr, 'es')).toMatch(/ni en esta versión ni en la anterior[\s\S]*no se conserva el archivo de la versión anterior/)
  })
  it('in other units there is no quantity and no clash to believe', () => {
    const t = minutesText(data({ round: roundOf(v2, v1, [], { model: { ...emptyModel(null), scale: 0.001 } }), clashes: run({ total: 795 }), issues: [] }), tr, 'es')
    expect(t).toContain('El modelo es 1000 veces más pequeño que la versión anterior. Parece que uno de los dos archivos tiene mal las unidades, así que no se dan cantidades ni choques.')
    expect(t).not.toMatch(/795|CHOQUES|CANTIDADES/)
  })
  it('nothing written by somebody runs in the page', () => {
    const x = '"><script>alert(1)</script><img src=x onerror=1>', h = minutesHtml(data({ project: { ...p, name: x, client: x, discipline: x }, delivery: { ...v2, label: x }, issues: [issue({ title: x, assignee: x })], withPeople: true }), tr, { studio: x, logo: 'javascript:alert(1)' }, 'es')
    expect(h).not.toMatch(/<script|<img|javascript:/)
    expect(h).toMatch(/^<!doctype html><html lang="es">/)
    expect(minutesHtml(data(), tr, { studio: 'Norte', logo: 'data:image/png;base64,AA' }, 'es')).toContain('<img class="logo" src="data:image/png;base64,AA"')
  })
  it('two models of one discipline and one version: the one that was not measured does not make the other look so', () => {
    // As in a real campus: the facades and the interiors, both of architecture, both in their v2.
    const fac = del('fac', T2, { label: 'v2', fileName: 'BW_FAC_PHASE3.ifc' }), int = del('int', T2, { label: 'v2', stream: '~p2', fileName: 'BW_INT_PHASE3.ifc' }), str = del('str', T2, { label: 'v2', stream: 'S', fileName: 'BW_STR_PHASE3.ifc' })
    const p2 = { ...project(v1, fac, int, str), discipline: 'Arquitectura', lines: [{ id: '~p2', name: 'INT', at: T2 }] }, side = (d: Delivery) => ({ deliveryId: d.id, stream: d.stream ?? '', label: d.label, fileName: d.fileName })
    const t = minutesText(data({ project: p2, delivery: fac, round: roundOf(fac, v1, []), issues: [], clashes: run({ id: 'fac', sides: [side(fac), side(str)], notChecked: [{ side: side(int), why: 'too-big' }] }) }), tr, 'es')
    expect(t).toMatch(/^Acta de Arquitectura · FAC · v2\n/)
    expect(t).toContain('No se han encontrado choques. Arquitectura · FAC · v2 se ha comparado con Estructura · v2.\n')
    expect(t).toContain('Sin comprobar: Arquitectura · INT · v2.')
    expect(t).not.toContain('Solo se han buscado')
  })
  it('one line by rule, with what was accepted apart; no code of a program in front of a client', () => {
    const empty = (k: string, state: RoundItem['state']): RoundItem => item(gid(9), state, 'RULE_EMPTY_PROPERTY_VALUE', { m: `Property "${k}" in Pset "PSet_Revit_Type_Identity Data" has an empty or null value (12 elements)`, count: { before: 12, after: 12 } })
    const r = roundOf(v2, v1, [...items, empty('Assembly Code', 'same'), empty('Mark', 'new')], { model, quantities: [...quantities, { ...quantities[0], ifcClass: 'IFCTRANSPORTELEMENT' }, { ...quantities[0], ifcClass: 'IFCDISCRETEACCESSORY' }] }), accepted = [{ rule: 'RULE_EMPTY_PROPERTY_VALUE', n: 1, why: 'Lo pone la obra', by: 'Ana', at: T2 }]
    const blocks = minutesBlocks(data({ round: r, accepted, withReasons: true }), tr, 'es'), t = minutesText(data({ round: r, accepted, withReasons: true }), tr, 'es')
    expect(blocks.find((b) => b.is === 'table')).toEqual({ is: 'table', head: ['Problema', 'Nuevos', 'Siguen ahí', 'Arreglados', 'De ellos, aceptados'], rows: [['Elementos sin nombre', '1', '1', '1', '0'], ['Datos sin rellenar', '1', '1', '0', '1'], ['Total', '2', '2', '1', '1']] })
    expect(t).toContain('Cada dato sin rellenar se cuenta una vez. El que más falta, falta en 12 elementos.')
    expect(t).not.toMatch(/PSet|Assembly|IFC|Transport|Discrete/i); expect(t.match(/^- Otros elementos/gm)).toHaveLength(1)
    // The names depend on one switch only.
    expect(t).toContain('Motivo: Lo pone la obra. Aceptado el'); expect(t).not.toContain('Ana')
    expect(minutesText(data({ round: r, accepted, withReasons: true, withPeople: true }), tr, 'es')).toContain('Lo aceptó Ana el')
  })
  it('an issue of a clash is in the minutes of the two that cross, and in no other', () => {
    const p = project(del('v1', T0)), of = (n: number, pair: string): Issue => ({ ...newIssue({ title: `c${n}`, projectId: 'p', clash: { cause: 'c', pairs: [pair] } }, n, 'Ana')! })
    const l = [of(1, 'S|a~|b'), of(2, 'M|a~S|b'), newIssue({ title: 'by hand', projectId: 'p' }, 3, 'Ana')!]
    expect(['', 'S', 'M'].map((s) => ofChain(l, p, s).map((i) => i.n))).toEqual([[1, 3], [1, 2, 3], [2, 3]])
  })
  it('a list never hides only one', () => {
    const rules = (n: number) => minutesBlocks(data({ round: roundOf(v2, v1, Array.from({ length: n }, (_, k) => item(gid(k), 'new', `Regla ${k}`))) }), tr, 'es').find((b) => b.is === 'table') as { rows: string[][] }
    expect(rules(9).rows.map((r) => r[0])).not.toContain('Otros problemas')
    expect(rules(10).rows.slice(-2)).toEqual([['Otros problemas', '2', '0', '0'], ['Total', '10', '0', '0']])
  })
  it('is whole in every language', () => {
    for (const l of ['en', ...LANGS]) { const t = minutesBlocks(data({ withPeople: true, clashes: run() }), trFor(l), l); expect([l, JSON.stringify(t).includes('{{')]).toEqual([l, false]) }
    expect([classText(tr, 'IfcWallStandardCase'), classText(tr, 'IFCSLAB'), classText(tr, 'IFCTRANSPORTELEMENT')]).toEqual(['Muros', 'Forjados', 'Otros: Transport Element'])
  })
})

describe('a file per person', () => {
  it('names a disk accepts, and never two the same', () => {
    const o = { project: { ...P2, name: 'Casa/Ivo: «Fase 2»' }, delivery: v2, nobody: 'Sin asignar', tr: trFor('es') }, of = (who: string): Parcel => ({ who, issues: [], fresh: 0, back: 0, waiting: 0 })
    expect(partNames([of('José Núñez'), of('Jose/Nunez'), of('../..'), of('王小明'), of('')], o)).toEqual(['Casa-Ivo-Fase-2_v2_Jose-Nunez.bcfzip', 'Casa-Ivo-Fase-2_v2_Jose-Nunez-2.bcfzip', 'Casa-Ivo-Fase-2_v2_person.bcfzip', 'Casa-Ivo-Fase-2_v2_王小明.bcfzip', 'Casa-Ivo-Fase-2_v2_Sin-asignar.bcfzip'])
  })
})

describe('from the drop to the minutes, with the real engines', () => {
  type M = typeof import('../round/prepare') & typeof import('../projects/store') & typeof import('../issues/store') & typeof import('../projects/backup')
  let m: M
  beforeAll(async () => {
    await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
    m = { ...await import('../round/prepare'), ...await import('../projects/store'), ...await import('../issues/store'), ...await import('../projects/backup') }
  }, 60_000)
  beforeEach(() => { clearDbs(); storage.clear() })
  const A = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F3/a.ifc'), 'latin1'), B = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F3/b.ifc'), 'latin1')
  const drop = async (t: string, name: string, to: Parameters<M['prepareRound']>[0]['to']) => { const r = await m.prepareRound({ opened: await m.openFile(new File([Buffer.from(t, 'latin1')], name)), to, by: 'me', droppedAt: Date.now() }); if (!r.ok) throw new Error(r.why); return r }
  it('assign in v2, and v3 knows whether it is done; prices survive a backup', async () => {
    const one = await drop(A, 'casa_ARQ_v1.ifc', { newProject: { name: 'Casa Ivo', check: { kind: 'profile', id: 'quality' } } }), to = { projectId: one.projectId, stream: '' }
    m.changeProjects((l) => setPrices(l, one.projectId, { currency: 'EUR', prices: { IfcWall: { unit: 'm3', price: 200 } }, updated: '' }))
    const two = await drop(B.replace("'Tunnel Wall North'", '$').replace("'Tunnel Floor'", '$'), 'casa_ARQ_v2.ifc', to), p = m.loadProjects()[0], findings = (await m.getFindings(two.delivery.id))!
    const [line] = toAssign({ project: p, round: two.round, issues: [] })
    expect([line.rule, line.items.length]).toEqual([NAME, 2])
    const draft = assign({ project: p, delivery: two.delivery, findings, round: two.round, issues: [], rule: NAME, who: 'Marta', title: 'Poner nombre' })
    await m.changeIssues((l, next) => ({ issues: [...l, newIssue(draft, next(), 'me')!] }))
    const [parcel] = parcels({ project: p, round: two.round, issues: await m.allIssues() }), back = await openSheet(await packSheet(sheetOf(parcel, { project: p, delivery: two.delivery, by: 'Joan', round: two.round })))
    expect([parcel.who, parcel.fresh, back!.items[0].els.map((e) => e[1])]).toEqual(['Marta', 1, ['IfcWall', 'IfcSlab']].map((x) => (Array.isArray(x) ? expect.arrayContaining(x) : x)))
    const [part] = await partsBcf([parcel], { project: p, delivery: two.delivery, nobody: '', tr: trFor('es'), round: two.round })
    expect([part.name, part.blob.size > 300]).toEqual(['Casa-Ivo_Arquitectura-v2_Marta.bcfzip', true])
    const files = unzipSync(new Uint8Array(await part.blob.arrayBuffer())), markup = Object.keys(files).filter((f) => f.endsWith('markup.bcf')).map((f) => strFromU8(files[f]))
    expect([markup.length, markup[0].includes('Poner nombre'), 'bcf.version' in files]).toEqual([1, true, true])
    // The wall that grew half a metre, at the price of the person.
    const cost = costOf(two.round.quantities!, p.prices), wall = cost.lines.find((l) => /^IfcWall$/i.test(l.ifcClass))!
    expect([wall.amount! > 0, cost.total]).toEqual([true, wall.amount])
    expect(minutesText(minutesData({ project: p, delivery: two.delivery, from: one.delivery, round: two.round, issues: await m.allIssues(), withCost: true, clashes: null }), trFor('es'), 'es')).toContain('1 elemento con otra forma o medida')
    // Half done, and then done.
    const three = await drop(B.replace("'Tunnel Floor'", '$'), 'casa_ARQ_v3.ifc', to)
    expect(three.round.proposals).toEqual([])
    const four = await drop(B, 'casa_ARQ_v4.ifc', to)
    expect(four.round.proposals).toMatchObject([{ title: 'Poner nombre', suggest: 'resolve', left: 0, of: 2 }])
    const saved = JSON.stringify(await m.makeBackup('x'))
    clearDbs(); storage.clear()
    expect(await m.restoreBackup(saved)).toMatchObject({ ok: true })
    expect(m.loadProjects()[0].prices).toEqual(p.prices)
    expect(Object.keys(JSON.parse(saved)).sort()).toEqual(['at', 'issues', 'kind', 'pictures', 'projects', 'rules', 'tracked', 'v', 'written'])
  }, 60_000)
})

describe('the photos and files that stay here', () => {
  it('are counted in the list by issue, and come back from the link', async () => {
    const p = parcelOf(2), back = await openSheet(await packSheet(sheetOf(p, { project: P2, delivery: v2, by: 'Joan', files: new Map([[p.issues[1].guid, [1, 2] as const]]) })))
    const at = (n: number) => back!.items.find((i) => i.n === n); expect(at(p.issues[1].n)!.files).toEqual([1, 2]); expect(at(p.issues[0].n)!.files).toBeUndefined()
  })
  it('written by hand as something else, they are left out and the list opens', async () => {
    const s = sheet(1), back = await openSheet(await packSheet({ ...s, items: [{ ...s.items[0], files: ['x', -1] as never }] })); expect(back!.items[0].title).toBe(s.items[0].title); expect(back!.items[0].files).toBeUndefined()
  })
})
