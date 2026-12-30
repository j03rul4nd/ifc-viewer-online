import { describe, expect, it } from 'vitest'
import type { Affected, AffectedItem } from '../../../../../lib/workspace/round-affected/types'
import type { ClashElement, ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { newIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import { clashT } from '../viewer/clash-strings'
import { affectedBy, byWho, isClash, lostOnly, plainIssue, someOfGroup, toldOf } from './affected'
import { groupText, itemText, metres } from './affected-words'
import { clashTabT } from './strings'
import { elementsOf, inTurn, issuesOf, originOf } from './view'

const el = (d: number, g: string, c: string, n = g): ClashElement => ({ d, g, c, n })
const wall = el(0, 'wall', 'IFCWALL', 'Muro del pasillo'), gone = el(0, 'shed', 'IFCWALL', 'Muro del trastero')
const item = (x: ClashElement, e: ClashElement, o: Partial<AffectedItem>): AffectedItem => ({ x, e, had: 'hole', has: 'cross', at: [0, 0, 0], ...o })
const pipe = (n: number): ClashElement => el(2, `p${n}`, 'IFCPIPESEGMENT', `Tubo ${n}`), beam = el(1, 'b', 'IFCBEAM', 'Viga 04')
const items = [item(pipe(1), wall, { moved: 0.2, depth: 0.1 }), item(pipe(2), wall, { moved: 0.2, depth: 0.08 }), item(beam, wall, { had: 'touch', has: 'apart', gap: 0.1, moved: 0.2, still: ['Muro del armario'] }), item(pipe(3), gone, { had: 'touch', has: 'gone', still: [] })]
const a: Affected = { d: 0, from: { deliveryId: 'a1', label: 'v1', fileName: 'A.ifc' }, items, total: 4, counts: [], changed: 2, p: { dx: 1, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] } }
const run = { id: 'a2', projectId: 'x', sides: ['A', 'S', 'P'].map((stream, k) => ({ stream, deliveryId: ['a2', 's1', 'p1'][k], label: k ? 'v1' : 'v2', fileName: `${stream}.ifc` })), seats: [{ ok: true, say: 'fits' }, { ok: true, say: 'fits' }, { ok: true, say: 'fits' }], clashes: [], causes: [] } as unknown as ClashRun
const words = (lang: string) => { const t = toldOf(run, a), c = (s: string, v?: Record<string, unknown>) => clashTabT(lang, s, v); return t.groups.map((g) => { const x = groupText(g, c, clashT(lang)); return [x.title, x.why].join(' ') }) }

describe('who is affected, on screen', () => {
  it('one group for each thing that changed and each discipline, the serious first', () => {
    const { groups } = toldOf(run, a)
    expect(groups.map((g) => [g.what, g.x, g.items.length])).toEqual([['blocked', 2, 2], ['apart', 1, 1], ['gone', 2, 1]])
    expect(byWho(groups).map((w) => [w.x, w.n])).toEqual([[2, 3], [1, 1]])
  })
  it('what is gone is drawn from the version before, where that one was', () => {
    const { run: r } = toldOf(run, a)
    expect(r.sides[3]).toMatchObject({ deliveryId: 'a1', stream: 'A' }); expect(r.clashes[3].b).toMatchObject({ g: 'shed', d: 3 }); expect(r.clashes[0].b.d).toBe(0); expect(r.seats?.[3].p?.dx).toBe(1); expect(r.seats).toHaveLength(4)
  })
  it('says it as a person would', () => {
    expect(words('es')).toEqual(['2 tuberías ya no pasan por su hueco en «Muro del pasillo» «Muro del pasillo» se ha movido 20 cm.', expect.stringMatching(/Viga 04 ya no toca «Muro del pasillo» «Muro del pasillo» se ha movido 20 cm\.$/), expect.stringMatching(/Tubo 3 tocaba «Muro del trastero», que ya no está $/)])
    expect(words('en')[0]).toBe('2 pipes no longer go through their hole in “Muro del pasillo” “Muro del pasillo” has moved 20 cm.')
  })
  it('says how much it moved, and which way only when it is up or down', () => {
    const l = [item(pipe(1), wall, { moved: 0.2, way: 2 })], af = { ...a, items: l }, lift = { ...a, items: [item(pipe(1), wall, { moved: 0.2, way: 'up' })] }, c = (x: string, v?: Record<string, unknown>) => clashTabT('es', x, v), tr = clashT('es')
    const why = (r: ClashRun): string => groupText(toldOf(r, af).groups[0], c, tr).why
    expect(why(run)).toBe('«Muro del pasillo» se ha movido 20 cm.'); expect(groupText(toldOf(run, lift).groups[0], c, tr).why).toBe('«Muro del pasillo» se ha movido 20 cm hacia arriba, en altura.')
    expect(why({ ...run, seats: run.seats!.map((x) => ({ ...x, p: { dx: 0, dy: 0, dz: 0, turnDeg: 90, pivot: [0, 0] } })) } as ClashRun)).toBe('«Muro del pasillo» se ha movido 20 cm.')
  })
  it('the figures of one: how far, and what still holds it', () => {
    const c = (s: string, v?: Record<string, unknown>) => clashTabT('es', s, v), tr = clashT('es')
    expect(itemText(items[2], c, tr)).toBe('Ahora hay 10 cm entre los dos. Todavía toca Muro del armario.'); expect(itemText(items[3], c, tr)).toBe('No toca nada más de ese modelo.'); expect(itemText({ ...items[0], had: 'none' }, c, tr)).toBe('Se mete 10 cm.')
    expect([metres(0.025, 'es'), metres(1.254, 'es')]).toEqual(['2,5 cm', '1,25 m'])
  })
  it('only what crosses is an issue of a clash; the other is found again by its elements', () => {
    expect(toldOf(run, a).groups.map(isClash)).toEqual([true, false, false])
    const i: Issue = newIssue({ title: 't', description: '', assignee: '', projectId: 'x', elements: [{ g: 'b', c: 'IFCBEAM' }, { g: 'wall', c: 'IFCWALL' }] }, 1, 'me', '2026-12-24T00:00:00Z')!
    expect(plainIssue([{ g: 'wall', c: '' }, { g: 'b', c: '' }], 'x', [i])).toBe(i); expect(plainIssue([{ g: 'b', c: '' }], 'x', [i])).toBeUndefined(); expect(plainIssue([{ g: 'wall', c: '' }, { g: 'b', c: '' }], 'x', [{ ...i, status: 'closed' }])).toBeUndefined()
  })
  it('an issue made of these in another version is not about the ones of now; and of a half, the words are about the rest', () => {
    const t = toldOf(run, a), before = toldOf(run, { ...a, items: [item(pipe(7), wall, {}), item(pipe(8), wall, {})] }), from = (x: typeof t, k: number): Issue => ({ ...newIssue({ title: 't', projectId: 'x', elements: elementsOf(x.run, x.groups[0]), clash: { ...originOf(run, { ...x.groups[0], clashes: [] }), pairs: originOf(x.run, x.groups[0]).pairs.slice(0, k) } }, 1, 'me')! })
    expect(before.groups[0].id).toBe(t.groups[0].id)
    expect(issuesOf(t.run, [from(before, 2)]).get(t.groups[0].id)).toMatchObject({ by: [], rest: [0, 1] })
    const h = issuesOf(t.run, [from(t, 1)]).get(t.groups[0].id)!, rest = someOfGroup(t.run, t.groups[0], h.rest)
    expect([h.by[0].n, h.of, rest.items.map((i) => i.x.g)]).toEqual([1, 2, ['p2']])
    expect(groupText(rest, (s, v) => clashTabT('es', s, v), clashT('es')).title).toMatch(/^El tubo|^La tubería/)
  })
  it('a search kept from before: what its own clashes do not have does not cross', () => {
    const clash = { a: wall, b: pipe(1), kind: 'hard', at: [0, 0, 0] }, r = { ...run, clashes: [clash], affected: [a] } as unknown as ClashRun, got = affectedBy(r, 'a2')!
    expect(got.items.map((i) => i.x.g)).toEqual(['p1', 'b', 'p3']); expect(got.total).toBe(3); expect(affectedBy(r, 'a2')).toBe(got); expect(affectedBy(r, 's1')).toBeNull()
    // Of a list that was cut nobody can tell.
    expect(affectedBy({ ...r, cut: true }, 'a2')).toBe(a)
  })
})

it('what lost something without crossing is apart, until there is an issue about it', () => {
  const now = { ...run, affected: [a] } as ClashRun, id = run.sides[a.d].deliveryId, l = lostOnly(now, id, run.projectId, [])!, groups = toldOf(now, l).groups
  expect(groups.length).toBeGreaterThan(0); expect(groups.some(isClash)).toBe(false); expect(l.items.length).toBe(toldOf(now, a).groups.filter((g) => !isClash(g)).flatMap((g) => g.items).length)
  const t = toldOf(now, l), issues = t.groups.map((g) => ({ projectId: run.projectId, status: 'open', elements: elementsOf(t.run, g) }) as unknown as Issue)
  expect(lostOnly(now, id, run.projectId, issues)).toBeNull(); expect(lostOnly(null, id, run.projectId, [])).toBeNull()
})

it('the list begins with what is worth looking at: the ground after, and last the models that nobody knows to be together', () => {
  const c = (a: ClashElement, b: ClashElement) => ({ a, b, kind: 'hard' as const, at: [0, 0, 0] as [number, number, number] }), soil = el(0, 'soil', 'IFCGEOGRAPHICELEMENT'), cause = (id: string, ...clashes: number[]) => ({ id, clashes }) as unknown as ClashRun['causes'][number]
  const r = { ...run, seats: [{ ok: true, say: 'fits' }, { ok: true, say: 'fits' }, { ok: false, say: 'unknown' }], clashes: [c(soil, beam), c(wall, pipe(1)), c(wall, beam), c(soil, beam)], causes: [cause('ground', 0, 3), cause('loose', 1), cause('beam', 2), cause('mixed', 0, 2)] } as unknown as ClashRun
  expect(inTurn(r).map((x) => x.id)).toEqual(['beam', 'mixed', 'ground', 'loose']); expect(r.causes[0].id).toBe('ground')
})
