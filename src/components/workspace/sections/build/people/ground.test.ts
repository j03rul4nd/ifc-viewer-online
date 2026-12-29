import { expect, it, vi } from 'vitest'
import type { Row } from '../../../../../lib/evidence/rows'
import { addedSources } from '../lanes'
import { readTimes } from '../../../../../lib/evidence/own/times'
import { groundLane, mapsLane } from './ground'
import { peopleT, type P } from './strings'

const p: P = { lang: 'es', t: (x, v) => peopleT('es', x, v), many: (x, n, v) => peopleT('es', x, { n, ...v }).split('/')[n === 1 ? 0 : 1] }
const at = (lat: number): { lat: number; lon: number } => ({ lat, lon: 2 })
const row = (id: string, name: string, more: Record<string, unknown> = {}): Row => ({ id: `brought:${id}`, kind: 'brought', said: [{ id: `${id}-1`, at: '2026-12-01T10:00:00Z', by: 'a', from: 'person', set: { of: 'drawing', name, proof: id, on: true, corners: [at(1), at(2), at(3), at(4)], ...more } }] }) as unknown as Row

it('each day on which the ground was photographed is once on the bar, and opens that day', () => {
  const open = vi.fn(), l = groundLane(p, [row('b', 'Vuelo-2026-12-01.png'), row('a', 'Vuelo-2026-11-03.png'), row('c', 'norte', { day: '2026-12-01' }), row('d', 'parcela'), row('e', 'Vuelo-2025-01-01.png'), row('f', 'Vuelo-2026-11-20.png', { on: false }), row('g', 'Vuelo-2026-11-21.png', { gone: true })], '2026-10-01', '2027-02-01', open)
  // Without a day, out of the bar, not drawn or taken away: not there.
  expect(l?.label).toBe('Fotos del terreno'); expect(l?.marks.map((m) => [m.day, m.label])).toEqual([['2026-11-03', 'Vuelo-2026-11-03.png'], ['2026-12-01', expect.stringMatching(/ y 1 más$/)]])
  l?.marks[0].onPress(); expect(open).toHaveBeenCalledWith('2026-11-03')
  expect(addedSources().map((x) => [x.kind, x.name('de')])).toContainEqual(['ground', 'Fotos vom Gelände'])
})
it('with none on its days there is no line', () => { expect(groundLane(p, [row('d', 'parcela')], '2026-10-01', '2027-02-01', () => {})).toBeNull() })
it('a map with days is one band, from its first day to its last one on the bar, and opens the last', () => {
  const open = vi.fn(), d = (id: string, t: string): { id: string; name: string; t: NonNullable<ReturnType<typeof readTimes>> } => ({ id, name: id, t: readTimes(t)! }), l = mapsLane(p, [d('sat', '2020-01-01/2026-12-27/P1D'), d('plans', '2026-11-05,2026-12-10'), d('old', '2019,2021'), d('later', '2028-01-01')], '2026-10-01', '2026-12-31', open)
  expect(l?.label).toBe('Mapas con fecha'); expect(l?.bands?.map((b) => [b.label, b.from, b.to])).toEqual([['sat', '2026-10-01', '2026-12-27'], ['plans', '2026-11-05', '2026-12-10']])
  l?.bands?.[0].onPress(); expect(open).toHaveBeenCalledWith('2026-12-27'); expect(mapsLane(p, [], '2026-10-01', '2026-12-31', open)).toBeNull()
})
