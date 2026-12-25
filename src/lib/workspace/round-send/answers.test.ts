// @vitest-environment node
// The way back: what a person answers goes through a mail program and is pasted
// whole. What must never happen: that half a code is read, that somebody's
// words close an issue, or that one answer counts twice.
import { beforeEach, describe, expect, it } from 'vitest'
import { newIssue, patchIssue, type Issue } from '../issues/model'
import { createProject, type Delivery, type Project } from '../projects/model'
import { clearDbs, installBrowser, storage } from '../round/test-kit'
import { MAX_MESSAGE, readCodes, writeCode, type AnswerCode } from './answer-code'
import { answersOf, canKeep, isNews, understand, type AnswerGroup } from './answers'
import { issueMark, mark } from './mark'

const NOW = Date.parse('2026-12-20T18:00:00.000Z'), AT = Date.parse('2026-12-20T17:00:00.000Z')
const del = (id: string, o: Partial<Delivery> = {}): Delivery => ({ id, label: id, at: '2026-12-01T10:00:00.000Z', fileName: `${id}.ifc`, size: 1, sha256: id, score: 80, total: 0, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: 'k', ...o })
const project = (id: string, ...d: Delivery[]): Project => ({ ...createProject([], { name: `P ${id}`, client: '', check: { kind: 'profile', id: 'quality' } })[1]!, id, deliveries: d })
const issue = (n: number, o: Partial<Issue> = {}): Issue => ({ ...newIssue({ title: `Issue ${n}`, projectId: 'p', assignee: 'Marta', elements: [{ g: 'x' }], origin: { deliveryId: 'v3', label: 'v3', rule: 'R', checkKey: 'k' } }, n, 'me')!, ...o })
const P = project('p', del('v3')), I = [1, 2, 3].map((n) => issue(n))
const code = (o: Partial<AnswerCode> = {}, what: Array<[Issue, AnswerCode['items'][number]['what'], string?]> = [[I[0], 'done'], [I[1], 'not-mine', 'Es de estructura <b>ñ</b>'], [I[2], 'question']]): AnswerCode => ({ project: mark('p'), versions: [{ d: mark('v3'), label: 'v3' }], who: 'Marta Muñoz', at: AT, items: what.map(([i, w, note]) => ({ n: i.n, g: issueMark(i.guid), what: w, v: 0, ...(note ? { note } : {}) })), ...o })
const only = (m: string, o: { projects?: Project[]; issues?: Issue[] } = {}): AnswerGroup => { const r = understand(m, { projects: o.projects ?? [P], issues: o.issues ?? I, now: NOW }); if (!r.ok || r.groups.length !== 1) throw new Error(JSON.stringify(r)); return r.groups[0] }
const wrap = (s: string, n: number, by = '\n'): string => s.replace(new RegExp(`.{${n}}`, 'g'), (x) => x + by)

describe('the code in a mail', () => {
  const c = writeCode(code())
  it('is one line that comes back the same', () => {
    expect(c).toMatch(/^LR1\.[\w-]+\.[0-9a-z]{7}$/)
    expect(readCodes(c)).toEqual({ ok: true, damaged: 0, codes: [code()] })
  })
  it('is found whatever the mail programs did to it', () => {
    const mail = (x: string): string => `Hola Joel,\r\n\r\nahí va. Marta\r\n\r\n#1 Muro: Hecho.\r\n\r\n${x}\r\n\r\n-- \r\nMarta Muñoz · Estudio 3\r\nTel. 600.000.000\r\n\r\nEl mié, 20 dic 2026 a las 17:00, Joel escribió:\r\n> Hola, Marta\r\n> https://x.test/round/#l=H4sI.abc`
    const ways: Record<string, string> = {
      whole: c, 'cut at 72': wrap(c, 72), 'cut at 72, Windows': wrap(c, 72, '\r\n'), quoted: `> ${wrap(c, 70, '\n> ')}`, 'quoted three times': `>>> ${wrap(c, 60, '\n> > > ')}`, 'quoted-printable': wrap(c, 75, '=\r\n'),
      'spaces inside': wrap(c, 10, ' '), 'a space nobody sees': wrap(c, 20, '\u200b'), 'a hard space': wrap(c, 30, '\u00a0'), 'written as HTML': `&gt; ${wrap(c, 70, '\n&gt; ')}`, 'after a word': `Código: ${c}`, 'with a full stop': `${c}.`, 'in the check': `${c.slice(0, -3)}\n> ${c.slice(-3)}`, bold: `*${c}*`,
    }
    for (const [k, x] of Object.entries(ways)) expect([k, readCodes(mail(x))]).toEqual([k, { ok: true, damaged: 0, codes: [code()] }])
  })
  it('is never half read', () => {
    const at = c.indexOf('.') + 30, other = (x: string): string => (x === 'A' ? 'B' : 'A')
    for (const x of [c.slice(0, -1), c.slice(0, 60), c.slice(0, at) + c.slice(at + 1), c.slice(0, at) + other(c[at]) + c.slice(at + 1), `${c.slice(0, at)}\nHola\n${c.slice(at)}`, 'LR1.', 'LR1..', `LR1.${'A'.repeat(40)}.${mark('A'.repeat(40))}`]) expect([x, readCodes(`hola\n${x}\n¡adiós!`)]).toEqual([x, { ok: false, why: 'damaged' }])
    // (After it, no letter: the one that is missing could be that one, and then it is whole.)
    // Each of its characters counts.
    for (let k = 0; k < c.length; k += 7) { const bad = c.slice(0, k) + (c[k] === 'a' ? 'b' : 'a') + c.slice(k + 1); expect([k, readCodes(bad).ok]).toEqual([k, false]) }
    // A good one next to a bad one: the good one is read, and the bad one is said.
    expect(readCodes(`${c}\n\n${c.slice(0, 50)}`)).toMatchObject({ ok: true, damaged: 1, codes: [{ who: 'Marta Muñoz' }] })
  })
  it('says why there is nothing to read', () => {
    expect(readCodes(' \n ')).toEqual({ ok: false, why: 'empty' })
    expect(readCodes('Hola, está todo hecho. LR1')).toEqual({ ok: false, why: 'none' })
    expect(readCodes(`${c}${' '.repeat(MAX_MESSAGE)}`)).toEqual({ ok: false, why: 'too-long' })
  })
  it('with a good check and something else inside, it is not opened', () => {
    const raw = (v: unknown): string => { const p = Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url'); return `LR1.${p}.${mark(p)}` }
    const v = [[mark('v3'), 'v3']], ok = [mark('p'), 'Marta', 1, v, [[1, 'abcde', 0, 0]]]
    expect(readCodes(raw(ok)).ok).toBe(true)
    for (const bad of ['', '{}', 'null', '['.repeat(9000), [], [...ok.slice(0, 4)], [...ok.slice(0, 4), []], ['x', ...ok.slice(1)], [mark('p'), 5, ...ok.slice(2)], [mark('p'), 'M', -1, ...ok.slice(3)], [mark('p'), 'M', 1e12, ...ok.slice(3)], [mark('p'), 'M', 1, [], ok[4]], [...ok.slice(0, 4), [[0, 'abcde', 0, 0]]], [...ok.slice(0, 4), [[1, '<b>x', 0, 0]]], [...ok.slice(0, 4), [[1, 'abcde', 3, 0]]], [...ok.slice(0, 4), [[1, 'abcde', 0, 1]]], [...ok.slice(0, 4), [[1, 'abcde', 0, 0, {}]]], [...ok.slice(0, 4), Array.from({ length: 201 }, (_, k) => [k + 1, 'abcde', 0, 0])]]) expect([JSON.stringify(bad).slice(0, 60), readCodes(raw(bad)).ok]).toEqual([JSON.stringify(bad).slice(0, 60), false])
  })
  it('two hundred answers fit in what is read', () => {
    const many = Array.from({ length: 260 }, (_, k): [Issue, 'done'] => [issue(k + 1), 'done']), big = writeCode(code({}, many))
    expect(big.length).toBeLessThan(MAX_MESSAGE / 2)
    expect((readCodes(big) as { codes: AnswerCode[] }).codes[0].items).toHaveLength(200)
  })
})

describe('what is understood', () => {
  it('says it item by item, in the words of the message', () => {
    const g = only(writeCode(code()))
    expect([g.project?.id, g.who, g.at, g.versions.map((v) => v.label)]).toEqual(['p', 'Marta Muñoz', '2026-12-20T17:00:00.000Z', ['v3']])
    expect(g.lines.map((l) => [l.n, l.said.what, l.said.note, l.state, l.said.deliveryId])).toEqual([[1, 'done', undefined, 'new', 'v3'], [2, 'not-mine', 'Es de estructura <b>ñ</b>', 'new', 'v3'], [3, 'question', undefined, 'new', 'v3']])
    // Somebody who is not the one that has it.
    expect(g.lines[0].other).toBe('Marta')
    expect('other' in only(writeCode(code({ who: ' MARTA ' }))).lines[0]).toBe(false)
  })
  it('the same one pasted twice, and the whole list with one more, are not news', () => {
    const first = only(writeCode(code({}, [[I[0], 'done']]))), kept = I.map((i) => (i === I[0] ? { ...i, said: [first.lines[0].said] } : i))
    expect(only(writeCode(code({}, [[I[0], 'done']])), { issues: kept }).lines.map((l) => l.state)).toEqual(['had'])
    expect(only(writeCode(code({ at: AT + 600_000 }, [[I[0], 'done'], [I[1], 'done']])), { issues: kept }).lines.map((l) => l.state)).toEqual(['had', 'new'])
    // Changing one's mind is.
    expect(only(writeCode(code({ at: AT + 600_000 }, [[I[0], 'question']])), { issues: kept }).lines[0].state).toBe('new')
    expect(only(writeCode(code({ at: AT - 600_000 }, [[I[0], 'question']])), { issues: kept }).lines[0].state).toBe('older')
  })
  it('of a mail with the ones before in it, the last one counts', () => {
    const g = only(`${writeCode(code({ at: AT + 60_000 }, [[I[0], 'question']]))}\n\n> ${writeCode(code({}, [[I[0], 'done'], [I[1], 'done']]))}`)
    expect(g.lines.map((l) => [l.n, l.said.what])).toEqual([[1, 'question'], [2, 'done']])
  })
  it('of another round, it says that a later one came', () => {
    const p = project('p', del('v3'), del('v4', { at: '2026-12-10T10:00:00.000Z' }))
    expect(only(writeCode(code()), { projects: [p] }).versions).toMatchObject([{ label: 'v3', later: 'v4' }])
    expect(only(writeCode(code()), { projects: [project('p', del('v9'))] })).toMatchObject({ versions: [{ label: 'v3' }], lines: [{ state: 'new', said: { deliveryId: '', label: 'v3' } }, {}, {}] })
  })
  it('of another project, of an issue that was deleted and of one that is closed', () => {
    const away = only(writeCode(code()), { projects: [project('q', del('v3'))] })
    expect([away.project, away.lines.map((l) => [l.state, canKeep(l)])]).toEqual([null, [['gone', false], ['gone', false], ['gone', false]]])
    // Its number was not given to another one: even so, it would not be mistaken for it.
    expect(only(writeCode(code()), { issues: [I[0], issue(2), patchIssue(I[2], { status: 'closed' }, 'me')] }).lines.map((l) => [l.n, l.state])).toEqual([[1, 'new'], [2, 'gone'], [3, 'closed']])
  })
  it('two people in one message are two', () => {
    const r = understand(`${writeCode(code({}, [[I[0], 'done']]))}\n${writeCode(code({ who: 'Paul' }, [[I[1], 'done']]))}`, { projects: [P], issues: I, now: NOW })
    expect(r.ok && r.groups.map((g) => [g.who, g.lines.length])).toEqual([['Marta Muñoz', 1], ['Paul', 1]])
  })
  it('nobody answers in the future', () => { expect(only(writeCode(code({ at: NOW + 9e9 }))).at).toBe('2026-12-20T18:00:00.000Z') })
})

describe('kept', () => {
  beforeEach(async () => { await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') }); clearDbs(); storage.clear() })
  it('next to the issue, without closing it nor touching anything else', async () => {
    const s = await import('../issues/store'), { keepAnswers } = await import('./answers')
    await s.changeIssues(() => ({ issues: I }))
    const g = only(writeCode(code()))
    expect(await keepAnswers(g.lines.slice(0, 2))).toBe(true)
    expect(await keepAnswers(g.lines.slice(0, 2))).toBe(true)
    const all = await s.allIssues()
    expect(all.map((i) => i.said?.length ?? 0)).toEqual([1, 1, 0])
    for (const [k, i] of all.entries()) { const { said: _, ...rest } = i; expect(rest).toEqual(I[k]) }
    // Marta has them, and it was Marta Muñoz who answered: it is not said to be Marta's.
    expect(answersOf(P, all)).toEqual([])
    const hers = all.map((i) => ({ ...i, assignee: 'marta muñoz ' }))
    expect(answersOf(P, hers).map((x) => [x.issue.n, x.said.what, x.said.by, x.checked])).toEqual([[1, 'done', 'Marta Muñoz', false], [2, 'not-mine', 'Marta Muñoz', false]])
    expect(answersOf(project('p', del('v3'), del('v4', { at: '2026-12-10T10:00:00.000Z' })), hers)[0].checked).toBe(true)
  })
})

it('the line people read was changed by hand: it is said, and not chosen by itself', () => {
  const c = writeCode(code()), read = (text: string): Array<string | undefined> => only(`${text}\n\n${c}`).lines.map((l) => l.reads)
  expect(read('#1 Issue 1: Hecho. Listo\n#2 Issue 2: No es mío. Es de estructura\n#3 Issue 3: Necesito hablarlo')).toEqual([undefined, undefined, undefined])
  expect(read('> #1 Issue 1: No es mío. Es de Paco\n#2 Issue 2: Nicht meins')).toEqual(['No es mío', undefined, undefined])
  // The mail before, below: one of the lines says it.
  expect(read('#1 Issue 1: Hecho\n\n> #1 Issue 1: Necesito hablarlo')).toEqual([undefined, undefined, undefined])
  expect(only(`#1 Issue 1: No es mío\n${c}`).lines.map(isNews)).toEqual([false, true, true])
})
