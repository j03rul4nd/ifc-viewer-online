import { expect, it } from 'vitest'
import type { Row } from '../../../../lib/evidence/rows'
import { outNow, siteFirst } from './SiteToday'

const row = (id: string, ...sets: object[]): Row => ({ v: 1, id, projectId: 'p', kind: 'connector', said: sets.map((set, i) => ({ id: `${id}${i}`, at: `2026-12-1${i}T10:00:00Z`, by: 'S', from: 'person', set })) }) as unknown as Row
const stair = (code: string): object => ({ code, type: 'escalator', stops: [], out: null })
it('says what does not work now, and not what was mended or taken away', () => {
  const out = { out: { since: '2026-12-10', why: '' } }
  expect(outNow([row('c', stair('Mecánica 10'), out), row('a', stair('Mecánica 4'), out), row('b', stair('Lift'), out, { out: null }), row('d', stair('Old'), out, { off: true }), row('e', stair('Works'))])).toEqual(['Mecánica 4', 'Mecánica 10'])
})
it('the site goes first when its photos came after the last model', () => {
  const p = { deliveries: [{ at: '2026-12-10T10:00:00Z' }, { at: '2026-12-15T10:00:00Z' }] } as Parameters<typeof siteFirst>[1]
  expect([siteFirst('2026-12-16T01:00:00Z', p), siteFirst('2026-12-12T01:00:00Z', p), siteFirst('2026-12-12T01:00:00Z', { deliveries: [] })]).toEqual([true, false, true])
})
