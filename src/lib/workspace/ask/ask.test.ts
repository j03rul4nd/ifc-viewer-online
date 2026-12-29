// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import { dropRows, joinRows, placesOf, rowsIn, rowsOut, type Row } from '../../evidence/rows'
import type { Delivery } from '../projects/model'
import { answered, answerTo, askFor, asksIn, beforeOf, seen, withdraw, type Ask } from './ask'

const ana = { id: 'u1', name: 'Ana' }, luis = { id: 'u2', name: 'Luis' }
const d = (id: string, at: string, stream = 'S'): Delivery => ({ id, at, stream, label: id } as unknown as Delivery)
const list = async (): Promise<Ask[]> => asksIn((await placesOf('p')).rows)
beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs() })

describe('a request', () => {
  it('is kept in the project, and can be withdrawn', async () => {
    expect(await askFor('p', { what: '  the new\nstructure ', stream: 'S', to: luis, from: ana, about: 'v1' })).toMatch(/^ask:/)
    const [a] = await list()
    expect(a).toMatchObject({ what: 'the new structure', stream: 'S', to: luis, from: ana, about: 'v1', projectId: 'p' })
    await withdraw(a, 'Ana')
    expect(await list()).toEqual([])
    expect(await askFor('p', { what: ' ', to: luis, from: ana })).toBeNull()
  })
  it('joins what two people wrote at once, and nothing is lost', async () => {
    await askFor('p', { what: 'x', to: luis, from: ana })
    const [a] = await list(), before = (await rowsOut('p')) as Row<'ask'>[]
    await answered(a, 'Luis', 'v2')
    const luisHas = (await rowsOut('p')) as Row<'ask'>[]
    await dropRows('p'); await rowsIn('p', before)
    await seen(a, 'Ana')
    await rowsIn('p', luisHas)
    expect((await list())[0]).toMatchObject({ done: { deliveryId: 'v2' } }); expect((await list())[0].seen).toBeTruthy()
    // Withdrawn in one computer while it was answered in the other, whatever came first.
    await withdraw(a, 'Ana')
    const ana2 = (await rowsOut('p')) as Row<'ask'>[]
    expect(asksIn([joinRows(luisHas[0], ana2[0])])).toEqual([]); expect(asksIn([joinRows(ana2[0], luisHas[0])])).toEqual([])
  })
  it('one that cannot be read is not shown and stays', async () => {
    await rowsIn('p', [{ v: 1, id: 'ask:z', projectId: 'p', kind: 'ask', said: [{ id: 'a', at: '2026-01-01', by: 'x', from: 'person', set: { what: 3 } }] }])
    expect(await list()).toEqual([]); expect(await rowsOut('p')).toHaveLength(1)
  })
  it('is answered by the version that came by its button, or by the first later one of that discipline', () => {
    const a = { id: 'ask:1', projectId: 'p', what: 'x', to: luis, from: ana, at: '2026-02-01', stream: 'S', about: 'v1' } as Ask
    const deliveries = [d('v1', '2026-01-01'), d('m1', '2026-02-03', 'M'), d('v2', '2026-02-05'), d('v3', '2026-02-09')]
    expect(answerTo(a, { deliveries })?.id).toBe('v2'); expect(answerTo({ ...a, done: { deliveryId: 'v3', at: '' } }, { deliveries })?.id).toBe('v3')
    expect(answerTo(a, { deliveries: deliveries.slice(0, 2) })).toBeNull(); expect(answerTo({ ...a, stream: undefined }, { deliveries })?.id).toBe('m1')
    expect(beforeOf(a, deliveries[2], { deliveries })?.id).toBe('v1'); expect(beforeOf({ ...a, about: 'zz' }, deliveries[3], { deliveries })?.id).toBe('v2')
    expect(beforeOf({ ...a, about: undefined }, deliveries[0], { deliveries })).toBeNull()
  })
})
