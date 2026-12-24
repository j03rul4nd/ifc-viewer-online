// @vitest-environment node
// What leaves says how many are left now, and a conversation goes both ways: the
// answer belongs to who gave it, and the reply goes in their next list. What
// must never happen: a number of another day sent as if it were of today, words
// of one person in the mouth of another, or a private comment in a message.
import { gzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import type { Said } from '../decide/types'
import { addComment, fromRule, newIssue, patchIssue, type Issue } from '../issues/model'
import { createProject, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { emptyModel } from '../round/elements'
import type { IssueProposal, Round } from '../round/types'
import { answersOf } from './answers'
import type { Known } from './known'
import { asTold, leftOf, leftText, toldOf } from './left'
import { leftNow, packSheet, sheetOf } from './link'
import { openSheet } from './link-open'
import { messageParts, messageText } from './message'
import { minutesData, minutesText } from './minutes'
import { parcels as parcelsOf } from './send'
import { LANGS, trFor } from './strings'
import { changedSince, isAnswered, passedAt, replyAt, saidNow } from './talk'

const NAME = 'RULE_EMPTY_NAME', g = (n: number): string => `1AbCdEfGhIjKlMnO${String(n).padStart(6, '0')}`
const del = (id: string, day: string): Delivery => ({ id, label: id, at: `2026-12-${day}T10:00:00.000Z`, fileName: `${id}.ifc`, size: 1, sha256: id, score: 80, total: 8, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: 'k' })
const v1 = del('v1', '01'), v2 = del('v2', '10'), v3 = del('v3', '20')
const count = (d: Delivery, n: number): void => { d.byRule = n ? { [NAME]: n } : {}; d.total = n }
const project = (...deliveries: Delivery[]): Project => ({ ...createProject([], { name: 'Casa Ivo', client: '', check: { kind: 'profile', id: 'quality' } })[1]!, id: 'p', deliveries })
const P = project(v1, v2, v3)
const found = (n: number): StoredIssue => ({ r: NAME, s: 'error', g: g(n), c: 'IfcWall', n: '', m: 'x' }) as StoredIssue
const eight = Array.from({ length: 8 }, (_, k) => g(k + 1))
const issue = (n: number, o: Partial<Issue> = {}, auto = true): Issue => ({ ...newIssue({ title: '8 elementos en 3 plantas no tienen nombre', ...(auto ? { auto: true as const } : {}), assignee: 'Marta', ...fromRule(P, v2, NAME, eight.map((_, k) => found(k + 1))) }, n, 'me', '2026-12-10T11:00:00.000Z')!, ...o })
/** v3 is the newest, and this many of the eight still fail in it. */
const known = (left: number, says?: Partial<IssueProposal>): Known => { count(v3, left); return {  models: new Map([['', { delivery: v3, els: new Map(), round: says ? { id: v3.id, items: [], proposals: [{ guid: '', of: 8, gone: 0, ...says }] } : null, findings: Array.from({ length: left }, (_, k) => found(k + 1)) }]]), asks: new Map() } as unknown as Known }
const round = (d = v3): Round => ({ v: 1, id: d.id, projectId: 'p', fromId: d === v2 ? 'v1' : 'v2', stream: '', at: d.at, items: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: emptyModel(null), proposals: [], quantities: null, timings: { total: 0 } }) as Round
let seq = 0
const said = (what: Said['what'], o: Partial<Said> = {}): Said => ({ id: `s${++seq}`, at: '2026-12-21T10:00:00.000Z', by: 'Marta', what, label: 'v2', deliveryId: 'v2', ...o })
const reply = (i: Issue, s: Said, text: string, at = '2026-12-21T12:00:00.000Z'): Issue => addComment(i, text, 'Joel', at, undefined, s.id)
const es = trFor('es'), parcels = (p: Project, issues: Issue[], r: Round) => parcelsOf({ project: p, round: r, issues, today: '2026-12-22' })
const linkSheet = (l: Issue[], p: Project, d: Delivery, r: Round, k: Known) => sheetOf(parcels(p, l, r)[0], { project: p, delivery: d, by: 'Joel', round: r, known: k, title: () => 'Elementos sin nombre', lang: 'es' })

describe('how many are left', () => {
  it('the title is the same everywhere, and beside it goes how many are left', () => {
    const l = leftNow(issue(1), P, known(2)), auto = toldOf(issue(1), l), typed = toldOf({ ...issue(1, {}, false), title: 'Los 8 muros de Juan' }, l)
    expect([auto.title, leftText(auto, es, 'es')]).toEqual(['8 elementos en 3 plantas no tienen nombre', 'quedan 2 de 8 en la v3'])
    expect([typed.title, leftText(typed, es, 'es')]).toEqual(['Los 8 muros de Juan', 'quedan 2 de 8 en la v3'])
    // Typed over: it is of a person from then on, and its number too.
    expect([auto.counted, toldOf({ ...issue(1), title: '8 puertas' }, l).counted]).toEqual([true, undefined])
  })
  it('says nothing when nothing changed, and never that somebody fixed it', () => {
    expect(leftNow(issue(1), P, known(8))).toBeNull()
    const say = (o?: Partial<IssueProposal>): string => { const i = issue(1), k = known(0, o); if (o) k.models.get('')!.round!.proposals[0].guid = i.guid; return leftText(toldOf(i, leftNow(i, P, k)), es, 'es') }
    // Not being in the list of problems is not enough: they may have been deleted, or nobody may have looked.
    expect([say({ suggest: 'resolve' }), say({ suggest: 'ask', gone: 8 }), say({ suggest: 'ask', gone: 2 }), say()]).toEqual(['ya no aparece en la v3', 'sus elementos ya no están en la v3', 'eran 8 en la v2; no se sabe cuántos quedan', 'eran 8 en la v2; no se sabe cuántos quedan'])
    expect(leftOf(issue(1), null)).toBeNull()
  })
  it('5 of 12 still fail and 7 changed class: it is not said that only 5 are left', () => {
    const i = issue(1), k = known(5, { suggest: 'ask' }), r = k.models.get('')!.round!
    r.proposals = []; Object.assign(r, { doubts: { [i.guid]: 3 } })
    const l = leftNow(i, P, k)
    expect(l).toEqual({ is: 'part', n: 5, of: 8, unsure: 3, label: 'v3' })
    expect(leftText(toldOf(i, l), es, 'es')).toBe('en la v3 siguen fallando 5 de 8; de 3 no se puede saber')
    for (const lang of ['en', ...LANGS]) { const t = leftText(toldOf(i, l), trFor(lang), lang); expect([lang, /5/.test(t), /8/.test(t), t.includes('v3'), t.includes('{')]).toEqual([lang, true, true, true, false]) }
  })
  it('in ten languages, with both numbers', () => {
    for (const lang of ['en', ...LANGS]) for (const n of [1, 2]) { const t = leftText(toldOf(issue(1), leftNow(issue(1), P, known(n))), trFor(lang), lang); expect([lang, t.includes(String(n)), t.includes('8'), t.includes('v3'), t.includes('{')]).toEqual([lang, true, true, true, false]) }
  })
  const text = (left: number, i = issue(1)): string => { const [p] = parcels(P, [i], round()); return messageText(messageParts(p, { project: P, delivery: v3, known: known(left) }), es, 'es') }
  it('the message', () => {
    expect(text(2)).toContain('· 8 elementos en 3 plantas no tienen nombre (quedan 2 de 8 en la v3')
    expect(text(8)).toMatch(/· 8 elementos en 3 plantas no tienen nombre$/m)
  })
  it('the link', () => {
    const it = (left: number) => linkSheet([issue(1)], P, v3, round(), known(left)).items[0]
    expect(it(2)).toMatchObject({ left: [2, 8, 'v3'], title: '8 elementos en 3 plantas no tienen nombre' })
    expect(it(8).left).toBeUndefined()
  })
  it('the minutes, of the version they are of', () => {
    const t = (d: Delivery, list: StoredIssue[]): string => (count(d, list.length), 0) || minutesText(minutesData({ project: P, delivery: d, from: d === v2 ? v1 : v2, round: round(d), issues: [issue(1)], clashes: null, found: list }), es, 'es')
    expect(t(v3, [found(1), found(2)])).toContain('8 elementos en 3 plantas no tienen nombre (quedan 2 de 8 en la v3')
    // Those of v2 are of the day it was made: the number was true.
    expect(t(v2, eight.map((_, k) => found(k + 1)))).toContain('8 elementos en 3 plantas no tienen nombre')
  })
  it('a file for another program: with the version, in its text', () => {
    const l = leftNow(issue(1), P, known(2)), one = asTold({ ...issue(1), description: 'Ponlos' }, l, es, 'es')
    expect([one.title, one.description]).toEqual(['8 elementos en 3 plantas no tienen nombre', 'Ponlos\n\nQuedan 2 de 8 en la v3.'])
    expect(asTold(one, l, es, 'es').description).toBe(one.description)
  })
})

describe('the conversation', () => {
  it('only a reply answers a question: a comment for oneself or another date does not', () => {
    const q = said('question'), i = issue(1, { said: [q] })
    expect(isAnswered(i, q)).toBe(false)
    expect(isAnswered(addComment(i, 'llamar a Marta', 'Joel', '2026-12-22T00:00:00.000Z'), q)).toBe(false)
    expect(isAnswered(patchIssue(i, { due: '2026-12-30' }, 'Joel', '2026-12-22T00:00:00.000Z'), q)).toBe(false)
    expect(isAnswered(reply(i, q, 'El de la izquierda'), q)).toBe(true)
    expect(isAnswered({ ...i, status: 'closed' }, q)).toBe(true)
  })
  it('answered twice: the last one is what waits, and an old reply is not a reply to it', () => {
    const a = said('question', { note: 'uno' }), b = said('question', { note: 'dos', at: '2026-12-22T10:00:00.000Z' }), i = reply(issue(1, { said: [a] }), a, 'sí'), two = { ...i, said: [a, b] }
    expect(saidNow(two)?.id).toBe(b.id); expect(isAnswered(two, b)).toBe(false); expect(replyAt(two)).toBe('')
    expect(linkSheet([two], P, v3, round(), known(8)).items[0]).toMatchObject({ told: { note: 'dos' } })
    expect(linkSheet([two], P, v3, round(), known(8)).items[0].reply).toBeUndefined()
  })
  it('given to somebody else it brings nothing along; back again, it waits again', () => {
    const no = said('not-mine'), i = issue(1, { said: [no] }), clara = patchIssue(i, { assignee: 'Clara' }, 'Joel', '2026-12-22T00:00:00.000Z')
    expect(isAnswered(clara, no)).toBe(true)
    expect(answersOf(P, [clara])).toEqual([])
    expect(linkSheet([clara], P, v3, round(), known(8)).items[0]).not.toHaveProperty('told')
    const back = patchIssue(clara, { assignee: 'Marta' }, 'Joel', '2026-12-23T00:00:00.000Z')
    expect([isAnswered(back, no), answersOf(P, [back]).length]).toEqual([false, 1])
    // What Clara says is of Clara.
    const hers = { ...clara, said: [no, said('done', { by: 'Clara' })] }
    expect(answersOf(P, [hers]).map((x) => [x.said.by, x.said.what])).toEqual([['Clara', 'done']])
  })
  it('passed on, it says who had it and why, until who has it now speaks', () => {
    const no = said('not-mine', { note: 'Las zapatas son de estructuras' }), given = patchIssue(issue(1, { said: [no] }), { assignee: 'Diego' }, 'Joel', '2026-12-22T00:00:00.000Z')
    const sheet = linkSheet([given], P, v3, round(), known(8)), mail = (i: Issue): string => messageText(messageParts(parcels(P, [i], round())[0], { project: P, delivery: v3, known: known(8) }), es, 'es')
    expect(sheet.items[0].passed).toEqual({ by: 'Marta', what: 'not-mine', note: 'Las zapatas son de estructuras' })
    expect(mail(given)).toContain('\n  Marta: No es mío. Las zapatas son de estructuras')
    expect([passedAt(given), passedAt(issue(1, { said: [no] })), passedAt({ ...given, status: 'closed' })]).toEqual(['2026-12-22T00:00:00.000Z', '', ''])
    const his = { ...given, said: [no, said('question', { by: 'Diego' })] }
    expect([linkSheet([his], P, v3, round(), known(8)).items[0].passed, mail(his).includes('Marta')]).toEqual([undefined, false])
  })
  it('new is what this person had not: made in this round or given to them since, and never what they already answered', () => {
    const p = { ...P, deliveries: [v1, v2, del('v3', '20')] }, r = round(), news = (l: Issue[]): Array<string | undefined> => { const x = parcels(p, l, r)[0]; return x.issues.map((i) => x.news?.get(i.guid)) }
    const made = (o: Partial<Issue>, n = 1): Issue => ({ ...issue(n, o), created: '2026-12-20T11:00:00.000Z', origin: { ...issue(n).origin!, deliveryId: 'v3', label: 'v3' } })
    expect(news([issue(1)])).toEqual([undefined])
    expect(news([made({})])).toEqual(['new'])
    expect(news([made({ said: [said('done')] })])).toEqual([undefined])
    // It was in the list they answered, even when of this one they said nothing.
    expect(news([made({ said: [said('done')] }), made({}, 2)])).toEqual([undefined, undefined])
    expect(news([patchIssue(issue(1, { said: [said('not-mine')] }), { assignee: 'Diego' }, 'Joel', '2026-12-22T00:00:00.000Z')])).toEqual(['new'])
  })
  it('a name with other capitals or spaces is the same person', () => {
    const q = said('question', { by: ' MARTA ' }), i = reply(issue(1, { said: [q], assignee: 'marta' }), q, 'sí')
    expect(linkSheet([i], P, v3, round(), known(8)).items[0]).toMatchObject({ told: { what: 'question' }, reply: { by: 'Joel', text: 'sí' } })
  })
  it('what was replied goes in the message and in the link; the other comments never do', () => {
    const q = said('question', { note: '¿Cuál de los dos borro?' }), i = addComment(reply(issue(1, { said: [q] }), q, 'El de la izquierda'), 'Marta siempre pregunta', 'Joel', '2026-12-21T13:00:00.000Z')
    const s = linkSheet([i], P, v3, round(), known(2)), m = messageText(messageParts(parcels(P, [i], round())[0], { project: P, delivery: v3, known: known(2) }), es, 'es')
    expect(s.items[0]).toMatchObject({ told: { what: 'question', v: 'v2', note: '¿Cuál de los dos borro?' }, reply: { by: 'Joel', text: 'El de la izquierda' } })
    expect(m).toMatch(/· 8 [^\n]*\n[^\n]*El de la izquierda/)
    expect(JSON.stringify(s) + m).not.toContain('siempre')
  })
  it('says that it has to be copied again only when there is something new', () => {
    const q = said('question'), i = issue(1, { said: [q] }), of = (x: Issue) => parcels(P, [x], round())[0], at = '2026-12-21T11:00:00.000Z'
    expect(changedSince(of(i), at)).toBe(false)
    expect(changedSince(of(reply(i, q, 'sí')), at)).toBe(true)
    expect(changedSince(of(reply(i, q, 'sí')), '2026-12-21T13:00:00.000Z')).toBe(false)
  })
  it('what they got already is not new again, from whatever version it was taken; copying twice says the same', () => {
    const l = [{ ...issue(1), created: '2026-12-21T10:00:00.000Z' }, { ...issue(2), created: '2026-12-21T12:00:00.000Z' }]
    const of = (taken?: { at: string; before?: string }) => { const [p] = parcelsOf({ project: P, round: round(), issues: l, taken: () => taken && { how: 'message', ...taken } }); return [p.waits, !!p.stale, [...(p.news ?? [])].map(([g]) => l.findIndex((i) => i.guid === g))] }
    // Taken before the second one was made; taken after both; and again without anything having changed.
    expect(of({ at: '2026-12-21T11:00:00.000Z' })).toEqual([true, true, [1]])
    expect(of({ at: '2026-12-21T13:00:00.000Z', before: '2026-12-21T11:00:00.000Z' })).toEqual([false, false, [1]])
    expect(of()[0]).toBe(true)
  })
  it('a replied one goes first in the list', () => {
    const q = said('question'), l = [issue(1, { priority: 'critical' }), reply(issue(2, { priority: 'low', said: [q] }), q, 'sí')]
    expect(parcels(P, l, round())[0].issues.map((i) => i.n)).toEqual([2, 1])
  })
})

describe('the link with a conversation', () => {
  it('fits, and keeps the replies when the rest does not', async () => {
    const l = Array.from({ length: 40 }, (_, k) => { const q = said('question', { note: `pregunta ${k} ${'¿por qué? '.repeat(40)}${Math.sin(k)}` }); return reply(issue(k + 1, { description: Array.from({ length: 80 }, (_, x) => Math.sin(k * 100 + x)).join(' '), said: [q] }), q, `respuesta ${k}`) })
    const s = linkSheet(l, P, v3, round(), known(8)), back = await openSheet(await packSheet(s))
    expect(back!.items.length).toBeGreaterThan(5)
    for (const [k, i] of back!.items.entries()) expect(i.reply?.text).toBe(s.items[k].reply!.text)
  })
  it('one of before opens as before, and what is wrong in a new one is left out', async () => {
    const zip = async (item: object): Promise<LinkItem> => (await openSheet(gzipSync(JSON.stringify({ v: 1, project: 'a', version: 'v1', date: '2026-12-20', from: '', who: 'M', items: [{ n: 1, title: 't', priority: 'normal', els: [], ...item }] })).toString('base64url')))!.items[0]
    expect(Object.keys(await zip({})).sort()).toEqual(['els', 'n', 'priority', 'title'])
    expect(Object.keys(await zip({ left: [9, 8], were: 'x', news: 'yes', told: { what: 'yes', v: 'v1' }, reply: { by: 5 } })).sort()).toEqual(['els', 'n', 'priority', 'title'])
    expect(await zip({ left: [2, 8], news: 'back', told: { what: 'question', v: 'v1', note: 'a' }, reply: { by: 'J', text: 'b' } })).toMatchObject({ left: [2, 8], news: 'back', told: { what: 'question', v: 'v1', note: 'a' }, reply: { by: 'J', text: 'b' } })
  })
})
type LinkItem = NonNullable<Awaited<ReturnType<typeof openSheet>>>['items'][number]
