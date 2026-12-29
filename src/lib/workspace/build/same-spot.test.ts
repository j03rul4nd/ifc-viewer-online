// @vitest-environment node
import { expect, it } from 'vitest'
import type { Proof } from '../../evidence/types'
import { sameSpot } from './same-spot'
import { takenOf } from './was-there'

const photo = (id: string, day: string, at?: [number, number, number], floor = 'P1', more: unknown[] = []): Proof => ({ v: 1, id, projectId: 'p', kind: 'photo', name: id, type: 'image/jpeg', bytes: 1, addedAt: '2027-06-01', by: '', read: { at: `${day}T10:00:00` }, kept: { work: true, original: true }, said: [...(at ? [{ id: 'a', what: 'where', value: { x: at[0], y: at[1] }, d: 'd', margin: 0.5, at: '', by: '' }, { id: 'b', what: 'look', value: at[2], d: 'd', margin: 5, at: '', by: '' }] : []), { id: 'c', what: 'storey', value: floor, at: '', by: '' }, ...more] }) as unknown as Proof
const list = (l: Proof[]) => takenOf(l, 'photo').list, find = (l: Proof[], id: string) => { const t = list(l); return sameSpot(t, t.find((x) => x.p.id === id)!)?.p.id ?? null }

it('the last one of before that is near and looks the same way', () => {
  const l = [photo('a', '2027-03-01', [0, 0, 350]), photo('b', '2027-03-08', [1, 1, 10]), photo('turned', '2027-03-09', [1, 1, 100]), photo('up', '2027-03-10', [0, 0, 0], 'P2'), photo('far', '2027-03-11', [9, 0, 0]), photo('now', '2027-03-20', [0.5, 0, 5])]
  expect(find(l, 'now')).toBe('b'); expect(find(l, 'b')).toBe('a'); expect(find(l, 'a')).toBe(null)
})
it('one of the same day is the same visit, and without a place nothing is said', () => {
  expect(find([photo('a', '2027-03-20', [0, 0, 0]), photo('now', '2027-03-20', [0, 0, 0])], 'now')).toBe(null)
  expect(find([photo('a', '2027-03-01'), photo('now', '2027-03-20')], 'now')).toBe(null)
})
it('what somebody said wins', () => { expect(find([photo('a', '2027-03-01', [50, 0, 0]), photo('b', '2027-03-02', [0, 0, 0]), photo('now', '2027-03-20', [0, 0, 0], 'P1', [{ id: 'z', what: 'link', value: { to: 'proof', id: 'a' }, at: '', by: '', from: 'person' }])], 'now')).toBe('a') })
