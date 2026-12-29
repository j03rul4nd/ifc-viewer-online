import { describe, expect, it } from 'vitest'
import { failCount, failing, fromSpecs, shareOut, readFollowUp, ruleName, readProjects, updateProject, type Delivery, type FollowUp, type Project, type StoredIssue } from '../projects/model'
import { standsFor } from '../round/types'
import { followUp } from './follow-up'
import type { Issue } from './model'

const st = (g: string | null, r = 'R1', s: StoredIssue['s'] = 'error', m = 'x'): StoredIssue => ({ r, s, g, c: 'IfcDoor', n: '', m })
const del = (id: string, stored: StoredIssue[], checkKey = 'k'): Delivery => ({ id, label: id, at: '', fileName: 'a.ifc', size: 1, sha256: id, score: 1, total: 1, errors: 1, warnings: 0, byRule: stored.reduce<Record<string, number>>((o, i) => ({ ...o, [i.r]: (o[i.r] ?? 0) + 1 }), {}), newIssues: 0, fixedIssues: 0, checkKey })
const ALL: FollowUp = { open: 'all', assignee: 'Pau', days: 3, sync: true }
const base: Project = { id: 'p1', name: 'P', client: '', discipline: '', check: { kind: 'profile', id: 'q' }, minScore: null, created: '', updated: '', deliveries: [], onDelivery: ALL }

/** Delivers one after another, as the project would. */
function site(rules: FollowUp | undefined = ALL) {
  let p: Project = { ...base, onDelivery: rules }, list: Issue[] = [], n = 0
  return {
    get list() { return list },
    set: (f: (i: Issue) => Issue) => { list = list.map(f) },
    deliver: (id: string, stored: StoredIssue[], key?: string) => {
      const d = del(id, stored, key); p = { ...p, deliveries: [...p.deliveries, d] }
      const r = followUp(list, p, d, stored, { next: () => ++n, title: (x) => `T ${x}`, author: 'Ana', now: new Date(2026, 0, 30, 12) })
      list = r.issues; return r.done
    },
  }
}

describe('when a delivery arrives', () => {
  it('an empty property stays open, and the same, while any element still has it empty', () => {
    const empty = (g: string, prop: string, n: number) => ({ ...st(g, 'R1', 'warning', `Property "${prop}" in Pset "P" has an empty or null value (${n} elements).`), n: `(${n} elements)` })
    const s = site()
    expect(s.deliver('v1', [empty('a', 'Code', 225)])).toMatchObject({ opened: 1 })
    expect(s.deliver('v2', [empty('b', 'Code', 224)])).toEqual({ opened: 0, resolved: 0, reopened: 0, grown: 0 })
    expect(s.list).toHaveLength(1)
    expect(s.deliver('v3', [empty('b', 'Code', 224), empty('b', 'Load', 2)])).toMatchObject({ opened: 0, grown: 1 })
    expect(s.deliver('v4', [])).toMatchObject({ resolved: 1 })
  })
  it('does nothing until the project asks for it', () => {
    const s = site(undefined)
    s.deliver('v1', [st('a')])
    expect(site({ ...ALL, open: 'none', sync: false }).deliver('v1', [st('a')])).toEqual({ opened: 0, resolved: 0, reopened: 0, grown: 0 })
    expect(readFollowUp({ open: 'none', sync: false, assignee: 'x', days: 1 })).toBeNull()
  })
  it('opens one issue per failing rule, with its person and its date', () => {
    const s = site()
    expect(s.deliver('v1', [st('a'), st('b'), st('c', 'R2', 'warning')]).opened).toBe(2)
    expect(s.list.map((i) => [i.n, i.title, i.assignee, i.due, i.priority, i.elements.length])).toEqual([[1, 'T R1', 'Pau', '2026-02-02', 'high', 2], [2, 'T R2', 'Pau', '2026-02-02', 'normal', 1]])
    const e = site({ ...ALL, open: 'errors', days: null })
    e.deliver('v1', [st('a'), st('c', 'R2', 'warning')])
    expect(e.list.map((i) => [i.title, i.due])).toEqual([['T R1', null]])
  })
  it('resolves what is fixed, opens it again when it comes back, and adds what is new', () => {
    const s = site()
    s.deliver('v1', [st('a'), st('b')])
    expect(s.deliver('v2', [st('b'), st('c')])).toEqual({ opened: 0, resolved: 0, reopened: 0, grown: 1 })
    expect(s.list[0].elements.map((e) => e.g)).toEqual(['a', 'b', 'c'])
    expect(s.deliver('v3', []).resolved).toBe(1)
    expect(s.list[0].events.slice(-1)[0]).toMatchObject({ what: 'status', to: 'resolved', by: 'v3' })
    expect(s.deliver('v4', [st('a')])).toEqual({ opened: 0, resolved: 0, reopened: 1, grown: 0 })
    // Same elements again: nothing to add, nothing to say.
    expect(s.deliver('v5', [st('a')])).toEqual({ opened: 0, resolved: 0, reopened: 0, grown: 0 })
  })
  it('a closed issue is a decision: its elements do not come back, others do', () => {
    const s = site()
    s.deliver('v1', [st('a'), st(null, 'R1', 'error', 'row 1')])
    s.set((i) => ({ ...i, status: 'closed' }))
    expect(s.deliver('v2', [st('a'), st(null, 'R1', 'error', 'row 7')]).opened).toBe(0)
    expect(s.deliver('v3', [st('a'), st('z')]).opened).toBe(1)
    expect(s.list[1].elements.map((e) => e.g)).toEqual(['z'])
    expect(s.list[1].origin?.keys).toBeUndefined()
  })
  it('does not judge an issue against other requirements', () => {
    const s = site()
    s.deliver('v1', [st('a')])
    expect(s.deliver('v2', [], 'other').resolved).toBe(0)
    expect(s.list[0].status).toBe('open')
  })
  it('is kept with the project and read back clean', () => {
    const [p] = updateProject([base], 'p1', { onDelivery: { open: 'errors', assignee: '  Pau ', days: 4000, sync: false } })
    expect(p.onDelivery).toEqual({ open: 'errors', assignee: 'Pau', days: 365, sync: false })
    expect(readProjects({ v: 1, projects: [{ ...p, onDelivery: { open: 'evil', sync: 'yes' } }] })[0].onDelivery).toBeUndefined()
    expect(updateProject([p], 'p1', { name: 'Other' })[0].onDelivery).toBe(p.onDelivery)
  })
  it('treats what the client’s IDS asks for like any other failure', () => {
    const spec = (name: string, gs: string[]) => ({ name, failures: gs.map((g) => ({ expressId: 1, ifcClass: 'IFCWALL', name: 'W', globalId: g, reasons: [{ code: 'missingRequired' }] })) })
    const found = fromSpecs([spec('Fire rating', ['a', 'b']), { name: 'Has a site', failures: [{ expressId: -1, ifcClass: '', name: '', reasons: [{ code: 'specRequiredButAbsent' }] }] }])
    const ids = (...failing: Array<{ name: string; failed: number }>) => ({ passed: 0, failed: failing.length, total: 2, failing })
    const d1 = { ...del('v1', []), ids: ids({ name: 'Fire rating', failed: 2 }, { name: 'Has a site', failed: 1 }) }
    expect(failing({ ...d1, byRule: { R1: 4 } }).map(([r, n]) => [ruleName(r, 'en'), n])).toEqual([['Fire rating', 2], ['Has a site', 1], ['R1', 4]])
    let n = 0
    const o = { next: () => ++n, title: (x: string) => ruleName(x, 'en'), author: 'Ana' }, p1 = { ...base, deliveries: [d1] }
    const a = followUp([], p1, d1, found, o)
    expect(a.issues.map((i) => [i.title, i.elements.length, i.origin?.keys?.length ?? 0])).toEqual([['Fire rating', 2, 0], ['Has a site', 0, 1]])
    const d2 = { ...del('v2', []), ids: ids({ name: 'Fire rating', failed: 1 }) }
    const b = followUp(a.issues, { ...p1, deliveries: [d1, d2] }, d2, fromSpecs([spec('Fire rating', ['b'])]), o)
    expect(b.issues.map((i) => i.status)).toEqual(['open', 'resolved'])
    // Fifty are listed at most: one that is not there may still fail.
    expect(failCount({ byRule: {}, ids: { ...ids({ name: 'x', failed: 1 }), failed: 60 } }, 'ids:y')).toBeNull()
  })
})

describe('the room for what an IDS asked for', () => {
  it('is shared: one rule that fails everywhere does not push out the next ones', () => {
    expect(shareOut([9121, 9121, 10], 15_000)).toBe(7495)
    expect(shareOut([5, 7], 100)).toBe(100)
    const many = (name: string, n: number) => ({ name, failures: Array.from({ length: n }, (_, i) => ({ expressId: i, ifcClass: 'IFCWALL', name: 'w', globalId: `${name}${i}`, reasons: [{ code: 'x' }] })) })
    const out = fromSpecs([many('a', 50), many('b', 3)], undefined, 20)
    expect([out.filter((x) => x.r === 'ids:a').length, out.filter((x) => x.r === 'ids:b').length]).toEqual([17, 3])
  })
  it('and the line for the rest counts all of them', () => {
    expect(standsFor({ why: 'list-cut', el: null, m: '', count: { before: null, after: 8921 } })).toBe(8921)
    expect(standsFor({ why: undefined, el: null, m: 'x', count: { before: null, after: 4 } })).toBe(1)
  })
})
