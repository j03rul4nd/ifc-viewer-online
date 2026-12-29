import { describe, expect, it } from 'vitest'
import { wordsOf, type Check, type Issue } from '../../../../lib/workspace/issues/model'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import type { Round } from '../../../../lib/workspace/round/types'
import { fixedBy } from './accept'
import { draftText } from './Handover'
import { allT } from './strings'

const d = (id: string, at: string): Delivery => ({ id, label: id, at, fileName: 'a.ifc', stream: 'a.ifc' }) as unknown as Delivery
const p = { id: 'p', name: 'House', deliveries: [d('v1', '2026-06-01T10:00:00Z'), d('v2', '2026-06-08T10:00:00Z')] } as unknown as Project
const issue = (guid: string, o: Partial<Issue> = {}): Issue => ({ guid, n: 1, status: 'open', elements: [], origin: { deliveryId: 'v1', rule: 'r', label: 'v1', stream: 'a.ifc' }, ...o }) as unknown as Issue
const says = (state: Check['state']): Check => ({ state, label: 'v2', left: 0, of: 1 }) as Check
describe('accepting a delivery', () => {
  it('closes only what the check of its own file says is fixed', () => {
    const list = [issue('a'), issue('b'), issue('c'), issue('d', { status: 'resolved' }), issue('e', { origin: undefined })], checks = new Map([['a', says('fixed')], ['b', says('still')], ['d', says('fixed')]])
    expect(fixedBy(list, p, p.deliveries[1], checks).map((i) => i.guid)).toEqual(['a'])
    // The one of before does not speak for the new one.
    expect(fixedBy(list, p, p.deliveries[0], checks)).toEqual([])
  })
  it('closes a clash when only one of its two disciplines comes in the delivery', () => {
    const two = { ...p, deliveries: [...p.deliveries, { ...d('w1', '2026-06-02T10:00:00Z'), stream: 'w.ifc' }] } as unknown as Project, [, v2, w1] = two.deliveries
    const c = issue('c', { origin: undefined, lost: [{ pair: 'a.ifc|a1~w.ifc|w1' }] } as unknown as Partial<Issue>), checks = new Map([['c', says('fixed')]])
    expect(wordsOf(c, two).map((x) => x.id).sort()).toEqual(['v2', 'w1'])
    expect(fixedBy([c], two, v2, checks)).toEqual([c])
    // The other one was there before: it did not fix it.
    expect(fixedBy([c], two, w1, checks)).toEqual([])
  })
})
describe('the first words of a delivery', () => {
  const round = (o: object): Round => ({ fromId: 'v1', counts: { new: 2, same: 0, fixed: 6, gone: 0, unknown: 0 }, model: { failure: null, byKind: { added: 2, moved: 1 }, changes: [] }, ...o }) as unknown as Round, a = (k: string, v?: Record<string, unknown>): string => allT('es', k, v)
  it('come from the comparison, and only from it', () => { expect(draftText(a, round({}), 'V1')).toBe('Comparada con V1:\nPiezas nuevas: 2 · Movidas: 1\nFallos que ya no están: 6\nFallos nuevos: 2') })
  it('name each piece while they are few, and only when they are all listed', () => {
    const list = [{ kind: 'moved', el: { n: 'Muro' } }, { kind: 'added', el: { n: 'V-08' } }, { kind: 'added', el: { n: 'V-09' } }], of = (o: object): Round => round({ model: { failure: null, byKind: { added: 2, moved: 1 }, changes: list, ...o } }), name = (c: { kind: string; el: { n: string } }): string => `${c.el.n}: ${c.kind}`
    expect(draftText(a, of({}), 'V1', name)).toBe('Comparada con V1:\n- Muro: moved\n- V-08: added\n- V-09: added\nFallos que ya no están: 6\nFallos nuevos: 2')
    expect(draftText(a, of({ changes: list.slice(1) }), 'V1', name)).toContain('Piezas nuevas: 2 · Movidas: 1')
    expect(draftText(a, of({ byKind: { added: 2, moved: 1, properties_changed: 40 } }), 'V1', name)).toContain('- V-09: added\nCon otros datos: 40')
    expect(draftText(a, of({ byKind: { added: 6 }, changes: Array(6).fill(list[1]) }), 'V1', name)).toContain('Piezas nuevas: 6')
  })
  it('without one there are none', () => { expect(draftText(a, round({ fromId: null }), '')).toBe('Primera versión.'); expect(draftText(a, round({ model: { failure: 'too-big', byKind: {}, changes: [] } }), 'V1')).toBe('') })
})
