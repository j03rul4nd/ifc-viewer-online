import { beforeEach, expect, it, vi } from 'vitest'
import type { Row } from './rows'
const files = new Map<string, Blob>(), given: unknown[] = []
let paints = true
vi.mock('./store', () => ({ fileOf: async (id: string, k: string) => files.get(`${id}|${k}`) ?? null }))
vi.mock('./share', () => ({ copyToGive: async (b: Blob, covers: unknown[]) => { given.push(covers); return paints ? new Blob([await b.text(), ' covered']) : null } }))
const { coversIn, toGive } = await import('./covered')
const { joinRows } = await import('./rows')
const face = { x0: 0.1, y0: 0.1, x1: 0.2, y1: 0.2 }, plate = { x0: 0.5, y0: 0.5, x1: 0.6, y1: 0.6 }
beforeEach(() => { files.clear(); given.length = 0; paints = true; files.set('a|work', new Blob(['a'])); files.set('b|work', new Blob(['b'])) })

const said = (...l: Array<[at: string, covers: unknown[]]>): Row => ({ v: 1, id: 'cv:a', projectId: 'p', kind: 'cover', said: l.map(([at, covers]) => ({ id: at, at, by: 'Olga', from: 'person', set: { photo: 'a', covers } })) }) as unknown as Row

it('is of the photo, and the last word counts, also between two copies', () => {
  const one = said(['1', [face]], ['2', [face, plate]]), other = said(['1', [face]], ['3', []])
  expect(coversIn([one]).get('a')).toEqual([face, plate]); expect(coversIn([joinRows(one, other)]).get('a')).toEqual([])
  expect(coversIn([said(['1', [face, { x0: 'x' }, null]])]).get('a')).toEqual([face]); expect(coversIn([{ ...one, kind: 'visit' } as Row]).size).toBe(0)
})
it('goes covered, the other photos as they are, and nothing goes when it cannot be painted', async () => {
  const c = new Map([['a', [face]]])
  expect(await (await toGive('a', c))!.text()).toBe('a covered'); expect(given).toEqual([[face]])
  expect(await (await toGive('b', c))!.text()).toBe('b'); expect(await toGive('gone', c)).toBeNull()
  paints = false; await expect(toGive('a', c)).rejects.toThrow('cover')
})
