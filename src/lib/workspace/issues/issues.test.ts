import { describe, expect, it } from 'vitest'
import { addComment, addView, byUrgency, checkAgainst, checksOf, fromRule, fromTopic, inTab, matches, mergeIssues, mergeTopic, newIssue, openFor, patchIssue, priorityFromBcf, readIssue, statusFromBcf, toTopic, type Issue } from './model'
import { diffIssues, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { exportBcfZip } from '../../bcf'

const st = (g: string | null, r = 'R1', s: StoredIssue['s'] = 'error', m = 'x'): StoredIssue => ({ r, s, g, c: 'IfcDoor', n: g ? `Door ${g}` : '', m })
const del = (id: string, over: Partial<Delivery> = {}): Delivery => ({ id, label: id, at: '2026-01-01', fileName: 'a.ifc', size: 1, sha256: id, score: 50, total: 2, errors: 2, warnings: 0, byRule: { R1: 2 }, newIssues: 0, fixedIssues: 0, checkKey: 'k', ...over })
const proj = (...deliveries: Delivery[]): Project => ({ id: 'p1', name: 'P', client: '', discipline: '', check: { kind: 'profile', id: 'q' }, minScore: null, created: '', updated: '', deliveries })
const make = (over = {}): Issue => ({ ...newIssue({ title: 'Doors' }, 1, 'Ana', '2026-01-01T00:00:00.000Z')!, ...over })

describe('an issue', () => {
  it('needs a title and keeps its history', () => {
    expect(newIssue({ title: '  ' }, 1, 'Ana')).toBeNull()
    const i = make(), j = patchIssue(i, { status: 'resolved', assignee: ' Pau ', due: '' }, 'Ana', '2026-01-02')
    expect(j.events.map((e) => e.what)).toEqual(['created', 'status', 'assignee'])
    expect(patchIssue(j, { status: 'resolved', assignee: 'Pau', title: ' ' }, 'Ana')).toBe(j)
    expect(addComment(i, '  ', 'Ana')).toBe(i)
  })
  it('is found, sorted and filed by what is urgent', () => {
    const late = make({ n: 2, due: '2026-01-05' }), soon = make({ n: 3, due: '2026-02-01' }), hot = make({ n: 4, priority: 'critical' }), done = make({ n: 5, status: 'closed', due: '2020-01-01' })
    expect([make(), hot, soon, late].sort(byUrgency('2026-01-10')).map((i) => i.n)).toEqual([2, 3, 4, 1])
    expect(inTab(done, 'overdue', '', '2026-01-10')).toBe(false)
    expect(inTab(make({ assignee: 'ana' }), 'mine', 'Ana', '')).toBe(true)
    expect(inTab(make(), 'mine', '', '')).toBe(false)
    expect(matches(make({ elements: [{ g: 'AbC' }] }), 'abc')).toBe(true)
    expect(matches(make(), '#1 door')).toBe(true)
  })
})

describe('made from a failing rule', () => {
  const stored = [st('a'), st('a'), st('b'), st(null, 'R1', 'warning', 'row 12'), st('z', 'R2')]
  const p0 = proj(del('v1'))
  const i = { ...make(), ...fromRule(p0, p0.deliveries[0], 'R1', stored) }
  const next = (over: Partial<Delivery>) => proj(del('v1'), del('v2', over))

  it('takes each element once and the problems of the file itself', () => {
    expect(i.elements.map((e) => e.g)).toEqual(['a', 'b'])
    expect(i.origin?.keys).toHaveLength(1)
    expect(openFor([i], 'p1', 'R1')).toBe(i)
    expect(openFor([{ ...i, status: 'closed' }], 'p1', 'R1')).toBeUndefined()
    // One of plumbing is not the one of architecture, though the rule is the same.
    const two = proj(del('v1'), del('s1', { stream: 'P' })), [a, p] = two.deliveries
    expect(openFor([i], 'p1', 'R1', { p: two, d: a })).toBe(i)
    expect(openFor([i], 'p1', 'R1', { p: two, d: p })).toBeUndefined()
  })
  it('the next delivery says what is left', () => {
    expect(checkAgainst(i, p0, stored)).toBeNull()
    expect(checkAgainst(i, next({ byRule: { R1: 2 } }), [st('b'), st('new')])).toEqual({ state: 'still', label: 'v2', left: 1, of: 3 })
    // The line moved, the problem is the same.
    expect(checkAgainst(i, next({ byRule: { R1: 1 } }), [st(null, 'R1', 'warning', 'row 99')])).toMatchObject({ state: 'still', left: 1 })
    expect(checkAgainst(i, next({ byRule: {} }), null)).toMatchObject({ state: 'fixed', left: 0 })
    expect(checkAgainst(i, next({ byRule: { R1: 1 } }), [st('new')])).toMatchObject({ state: 'fixed' })
  })
  it('an empty property is not filled in because its example element changed', () => {
    const empty = (g: string, prop: string, n: number): StoredIssue => ({ ...st(g, 'R1', 'warning', `Property "${prop}" in Pset "P" has an empty or null value${n > 1 ? ` (${n} elements)` : ''}.`), n: n > 1 ? `(${n} elements)` : 'Wall' })
    const e = { ...make(), ...fromRule(p0, p0.deliveries[0], 'R1', [empty('a', 'Code', 225), empty('a', 'Load', 4)]) }
    expect(e.elements).toEqual([{ g: 'a', c: 'IfcDoor' }])
    // The element given as the example was mended; 224 others were not.
    expect(checkAgainst(e, next({ byRule: { R1: 1 } }), [empty('b', 'Code', 224)])).toEqual({ state: 'still', label: 'v2', left: 1, of: 2 })
    expect(checkAgainst(e, next({ byRule: { R1: 1 } }), [empty('a', 'Other', 1)])).toMatchObject({ state: 'fixed' })
    // Past the most common ones the check only gives a total.
    expect(checkAgainst(e, next({ byRule: { R1: 2 } }), [empty('a', 'Other', 9), st(null, 'R1', 'info', '3 more')])).toEqual({ state: 'unknown', label: 'v2' })
    // Opened before this was kept: never called fixed.
    expect(checkAgainst({ ...e, origin: { ...e.origin!, keys: undefined } }, next({ byRule: { R1: 1 } }), [empty('b', 'Code', 224)])).toEqual({ state: 'unknown', label: 'v2' })
    // Comparing deliveries: the same property, one element less, is neither new nor fixed.
    expect(diffIssues([empty('a', 'Code', 225)], [empty('b', 'Code', 1)])).toEqual({ added: [], fixed: [], kept: 1 })
  })
  it('never says fixed without knowing', () => {
    expect(checkAgainst(i, next({ byRule: { R1: 5 } }), [st('new')])).toEqual({ state: 'unknown', label: 'v2' })
    expect(checkAgainst(i, next({ byRule: { R1: 5 } }), null)).toEqual({ state: 'unknown', label: 'v2' })
    expect(checkAgainst(i, next({ byRule: {}, checkKey: 'other' }), [])).toEqual({ state: 'other-check', label: 'v2' })
  })
})

describe('BCF', () => {
  it('reads what other tools write', () => {
    expect(['Active', 'ReOpened', 'In Progress', 'Resolved', 'Closed', "Won't Fix", undefined].map(statusFromBcf)).toEqual(['open', 'open', 'in_progress', 'resolved', 'closed', 'closed', 'open'])
    expect(['Critical', 'Major', 'Low', 'On hold', undefined].map(priorityFromBcf)).toEqual(['critical', 'high', 'low', 'normal', 'normal'])
  })
  it('goes out and comes back the same', async () => {
    let i = make({ due: '2026-03-01', assignee: 'Pau', priority: 'high', status: 'in_progress', description: 'a < b & "c"', labels: ['MEP'], elements: [{ g: '2O2Fr$t4X7Zf8NOew3FLOH' }] })
    i = addView(i, { guid: crypto.randomUUID(), snapshotBase64: 'data:image/jpeg;base64,AAAA', cameraPosition: { x: 1, y: 2, z: 3 }, cameraDirection: { x: 0, y: 0, z: -1 }, cameraUp: { x: 0, y: 1, z: 0 }, fieldOfView: 60 })
    i = addComment(i, 'Lowering it', 'Pau', '2026-01-03T00:00:00.000Z')
    expect(i.viewpoints[0]).not.toHaveProperty('snapshotBase64')
    ;(globalThis as { self?: unknown }).self ??= globalThis
    const { parseBcfZip } = await import('../../../workers/bcf-parser.worker')
    for (const version of ['2.1', '3.0'] as const) {
      const { topics } = parseBcfZip(exportBcfZip([toTopic(i, { [i.viewpoints[0].guid]: 'data:image/jpeg;base64,AAAA' })], version).slice().buffer as ArrayBuffer)
      const back = fromTopic(topics[0], 9, 'me')
      for (const k of ['guid', 'title', 'description', 'status', 'priority', 'assignee', 'author', 'created', 'due', 'labels', 'elements', 'comments'] as const) expect(back[k], `${version} ${k}`).toEqual(i[k])
      expect(back.viewpoints[0]).toMatchObject({ guid: i.viewpoints[0].guid, cameraPosition: { x: 1, y: 2, z: 3 } })
      expect(topics[0].viewpoints[0].snapshotBase64).toContain('base64,AAAA')
    }
  })
  it('what was answered by message is a comment of the file, once, and nobody signs words that nobody wrote', async () => {
    const said = [{ id: 'k1', at: '2026-12-23T18:00:00Z', by: 'Luis', what: 'done' as const, label: 'v1', deliveryId: 'd', note: 'Stitched with staples' }]
    const i = { ...patchIssue(make(), { status: 'closed' }, 'Marta', '2026-12-24T09:00:00Z'), said }, t = toTopic(i)
    expect(t.comments.map((c) => [c.author, c.text])).toEqual([['Luis', 'Stitched with staples']]); expect(t.status).toBe('Closed'); expect(toTopic(i).comments).toEqual(t.comments)
    const { cameBack: again } = await import('../bcf/back'), cameBackOf = (x: Issue, y: typeof t): unknown[] => again(x, y, undefined, undefined).comments
    // A button pressed, with nothing written, is told by the app.
    const pressed = toTopic({ ...i, said: [{ ...said[0], note: undefined }, { ...said[0], id: 'k2', what: 'not-mine' as const, note: 'It is of Ivo' }] } as Issue).comments; expect(pressed.map((c) => [c.author, c.text])).toEqual([['IFC Viewer Online', 'Luis: Done'], ['Luis', 'It is of Ivo'], ['IFC Viewer Online', 'Luis: Not mine']]); expect(new Set(pressed.map((c) => c.guid)).size).toBe(3)
    // It leaves in the language of who sends it, and it is the same comment: coming back it is not new.
    const { asTold } = await import('../round-send/left'), { trFor } = await import('../round-send/strings'), mine = { ...i, said: [{ ...said[0], note: undefined }] } as Issue, out = toTopic(asTold(mine, null, trFor('es'), 'es')); expect(out.comments.map((c) => c.text)).toEqual(['Luis: Hecho']); expect(cameBackOf(mine, out)).toEqual([])
    for (const c of t.comments) expect(c.guid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/)
    const { cameBack } = await import('../bcf/back'); expect(cameBack(i, t, undefined, undefined).comments).toEqual([])
    // The files of before had "Closed" as if Marta had said it: it does not come in as hers.
    const { neverSaid } = await import('./told'), [old] = neverSaid(i); expect(cameBack(i, { ...t, comments: [...t.comments, { guid: old, date: i.updated, author: 'Marta', text: 'Closed' }] }, undefined, undefined).comments).toEqual([])
  })
  it('the same topic again joins, and only replaces fields when asked', () => {
    const i = make({ status: 'resolved' }), t = { ...toTopic(i), status: 'Open', comments: [{ guid: 'c1', date: '2026-01-04', author: 'Pau', text: 'No' }] }
    expect(mergeTopic(i, toTopic(i), 'me', true)).toBe(i)
    expect(mergeTopic(i, t, 'me', false)).toMatchObject({ status: 'resolved', comments: [{ text: 'No' }] })
    const taken = mergeTopic(i, t, 'me', true)
    expect(taken.status).toBe('open')
    expect(mergeTopic(taken, t, 'me', true)).toBe(taken)
  })
})

describe('restoring', () => {
  it('leaves out what cannot be read and never repeats a number', () => {
    expect(readIssue({ ...make(), status: 'x' })).toBeNull()
    // Where two pieces crossed, and which model had been moved to its place, stay after reading it again.
    const clash = { cause: 'c', pairs: ['a|1~b|2'], versions: { a: 'v1' }, placed: { a: 's' }, at: [1, 2, 3] as [number, number, number] }
    expect(readIssue({ ...make(), clash })?.clash).toEqual(clash)
    expect(readIssue({ ...make(), clash: { ...clash, at: [1, null, 3], placed: 7 } })?.clash).toEqual({ cause: 'c', pairs: clash.pairs, versions: clash.versions })
    expect(readIssue({ ...make(), elements: [null, { g: 1 }, { g: 'a' }], comments: 3 })).toMatchObject({ elements: [{ g: 'a' }], comments: [] })
    const a = make(), b = make({ n: 1 }), newer = { ...a, title: 'New', updated: '2027', n: 7 }
    let n = 1
    expect(mergeIssues([a], [b, newer], () => ++n).map((i) => [i.n, i.title])).toEqual([[1, 'New'], [2, 'Doors']])
  })
  it('what was written on this computer and on the other one: both stay, each once', () => {
    const i = make(), mine = addComment(i, 'From here', 'B', '2026-12-02T00:00:00Z'), theirs = patchIssue(addComment(i, 'From there', 'A', '2026-12-03T00:00:00Z'), { assignee: 'Nora' }, 'A', '2026-12-03T00:00:00Z')
    for (const [a, b] of [[mine, theirs], [theirs, mine]]) {
      const [x] = mergeIssues([a], [b], () => 9)
      expect([x.assignee, x.comments.map((c) => c.text)]).toEqual(['Nora', ['From here', 'From there']])
      expect(mergeIssues([x], [b], () => 9)[0]).toEqual(x)
    }
  })
})

describe('words of the screens', () => {
  it('every one borrowed from the team screens is translated', async () => {
    const { readdirSync, readFileSync } = await import('node:fs')
    const { TEAM_LOCALES } = await import('../../../components/workspace/sections/team/locales')
    const dir = 'src/components/workspace/sections'
    for (const f of ['IssuesHome.tsx', ...readdirSync(`${dir}/issues`).filter((x) => x.endsWith('.tsx')).map((x) => `issues/${x}`)])
      for (const m of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/\btt\('([^']+)'/g)) for (const [l, d] of Object.entries(TEAM_LOCALES)) expect(m[1] in d, `${f} ${l}: ${m[1]}`).toBe(true)
  })
})

it('an issue of the structure is only checked in the structure, whatever came last', () => {
  const S = { stream: 'S' }, was = [st('a')], p = proj(del('s1', { ...S, at: '2026-01-01', byRule: { R1: 1 } }), del('s2', { ...S, at: '2026-01-02', byRule: { R1: 1 } }), del('i1', { at: '2026-01-03', byRule: { R1: 1 } }))
  const i = make({ projectId: 'p1', elements: [{ g: 'a' }], origin: { deliveryId: 's1', label: 's1', rule: 'R1', checkKey: p.deliveries[0].checkKey } })
  // The interiors came last and "a" is not in them: it still fails in the structure.
  const stored = { s2: was, i1: [st('z')] }
  expect(checksOf([i], [p], stored).get(i.guid)).toMatchObject({ state: 'still', label: 's2', left: 1 })
  // What has not been read says nothing, and never "fixed".
  expect(checksOf([i], [p], { i1: [st('z')] }).size).toBe(0)
})
