import { describe, expect, it } from 'vitest'
import { HALVES, type Half } from '../acts/given-fixture'
import { givenIn, holdOf, missing, proposals, standOf, type About, type Given, type Turn } from './given'

const words = (l: string[] = []): About[] => l.map((label) => ({ kind: 'words', label }))
const told = (h: Half): { due: string; given?: Given } => ({ due: h.due ?? '', given: h.said ? { now: h.said.now ?? '', should: h.said.should ?? '', known: h.said.known ?? [], out: h.said.out ?? '', about: words(h.said.about), sort: null, turns: [] } : undefined })
const known = (h: Half): Parameters<typeof proposals>[1] => ({ text: h.text ?? '', list: h.list, links: h.links, papers: h.papers?.map((name) => ({ name })), goal: h.goal, ...(h.rule ? { rule: h.rule.rule, pieces: h.rule.pieces, version: { id: 'v', label: h.rule.label } } : h.version ? { version: { id: 'v', label: h.version } } : {}) })

describe('ten tasks half given', () => {
  it('are ten', () => { expect(HALVES).toHaveLength(10) })
  it.each(HALVES)('$is', (h) => {
    expect(missing(told(h))).toEqual(h.missing)
    const got: Record<string, string[]> = {}
    for (const p of proposals(told(h), known(h))) got[p.part] = [...new Set([...(got[p.part] ?? []), p.from])]
    expect(got).toEqual(h.propose)
  })
})
describe('who has it', () => {
  const t = (what: Turn['what'], by: string, at: number, more: Partial<Turn> = {}): Turn => ({ what, by, at: `2026-12-27T10:0${at}:00Z`, ...more }), g = (...turns: Turn[]): Given => ({ now: '', should: '', known: [], out: '', about: [], sort: null, turns })
  it('of two that take it at once it is of the first', () => { expect(holdOf(g(t('take', 'Ana', 1, { agent: 'Claude' }), t('take', 'Luis', 2)))).toMatchObject({ by: 'Ana', agent: 'Claude', since: '2026-12-27T10:01:00Z' }) })
  it('the other one cannot hand it in nor leave it', () => { const h = holdOf(g(t('take', 'Ana', 1, { agent: 'Claude' }), t('hand', 'Luis', 2, { agent: 'Other' }), t('leave', 'Luis', 3, { agent: 'Other' }))); expect(h?.by).toBe('Ana'); expect(h?.handed).toBeNull() })
  it('sent back it is still of the same one, with why', () => { const h = holdOf(g(t('take', 'Ana', 1, { agent: 'Claude' }), t('hand', 'Ana', 2, { agent: 'Claude' }), t('back', 'Luis', 3, { why: 'the scale' }))); expect(h?.handed).toBeNull(); expect(h?.back?.why).toBe('the scale') })
  it('undone, it did not happen', () => { expect(holdOf(givenIn({}, [{ at: 'x', undone: 'y', set: { turn: t('take', 'Ana', 1) } }]) ?? undefined)).toBeNull() })
  it('ready with a part taken away is not ready', () => { expect(standOf({ due: '', given: { ...g(), sort: { as: 'ready' } } })).toBeNull() })
})
