// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { storeyOf } from './facts'
import { mapIn, mapOut, proofIn, saidOut, usedTexts } from './level-refs'
import { levelsOf, type LevelFile } from './levels'
import { floorsOf, type CountedStorey } from './plan'
import type { Proof, Said, SiteMap } from './types'

// As the code of before saved it (`986f75a42`): floors by their name, without levels.
const st = (name: string, z: number, n: number, key = name): CountedStorey => ({ key, name, z, n }), FILES: LevelFile[] = [{ stream: '', storeys: [st('Nivel', 0, 40, 'Nivel|0.00'), st('Nivel', 3, 30, 'Nivel|3.00'), st('Cubierta', 6, 5)] }, { stream: 'S', storeys: [st('Losa 0', -0.1, 9), st('Losa 1', 2.9, 60)] }]
const by = (n: number, undone = false): { id: string; at: string; by: string; undone?: string } => ({ id: `s${n}`, at: `2026-12-0${n}T10:00:00Z`, by: 'Nuria', ...(undone ? { undone: '2026-12-09T10:00:00Z' } : {}) })
const photo = (id: string, ...said: Said[]): Proof => ({ v: 1, id, projectId: 'p', kind: 'photo', name: `${id}.jpg`, type: 'image/jpeg', bytes: 1, addedAt: '2026-12-01T10:00:00Z', by: 'Nuria', read: { v: 1 } as Proof['read'], said, kept: { work: true, original: true } })
const SAVED = [
  photo('a', { ...by(1), what: 'storey', value: 'Nivel|0.00', how: 'by-hand' }), photo('b', { ...by(1), what: 'storey', value: 'Losa 1', how: 'whole-visit' }), photo('c', { ...by(1), what: 'storey', value: 'Cubierta', how: 'by-hand' }, { ...by(2, true), what: 'storey', value: 'Sótano', how: 'by-hand' }),
  photo('d', { ...by(1), what: 'walk', value: { path: [{ x: 0, y: 0 }, { x: 9, y: 0 }], storey: 'Nivel|0.00' }, d: 'v1' }), photo('e', { ...by(1), what: 'where', value: { x: 1, y: 2 }, d: 'v1', margin: 0.5 }), photo('f'),
]
const MAP = { v: 1, projectId: 'p', base: null, over: [{ id: 'o1', proof: 'x', page: 1, name: 'a.pdf', storey: 'Losa 1', d: 'v1', pairs: [], opacity: 0.6, on: true, at: '', by: '' }], zones: [{ id: 'z1', name: 'Baño', storey: 'Nivel|0.00', ring: [0, 0, 1, 0, 1, 1], d: 'v1', at: '', by: '' }], place: null } as SiteMap

describe('what the code of before saved', () => {
  const used = usedTexts(SAVED, MAP), l = levelsOf('p', [], FILES, used.all, used.live), old = floorsOf(FILES.map((f) => f.storeys)), text = (k: string): string | null => l.floors.find((f) => f.ids.includes(k))?.text ?? null
  it('every photo, plan, walk and zone is on the floor where it was', () => {
    expect(l.floors.map((f) => [f.name, f.z, f.of])).toEqual(old.map((f) => [f.name, f.z, f.of]))
    for (const p of SAVED) expect([p.id, storeyOf(proofIn(p, l.resolve), l.floors)?.value.z]).toEqual([p.id, storeyOf(p, old)?.value.z])
    const m = mapIn(MAP, l.resolve), z = (k: string): number => l.floors.find((f) => f.key === k)!.z; expect([z(m.over![0].storey), z(m.zones![0].storey), z((proofIn(SAVED[3], l.resolve).said[0] as { value: { storey: string } }).value.storey)]).toEqual([3, 0, 0].map((h, i) => (i ? h : old.find((f) => f.key === 'Losa 1')!.z)))
    // A floor that was only said and taken back is not a floor of the list.
    expect(l.floors).toHaveLength(3)
  })
  it('what nobody touches goes back to the disk as it was', () => {
    const m = mapIn(MAP, l.resolve); expect(mapOut(MAP, { over: m.over, zones: m.zones }, l.resolve, text)).toEqual({ over: MAP.over, zones: MAP.zones })
    const moved = mapOut(MAP, { over: [{ ...m.over![0], opacity: 1, storey: l.floors[0].key }] }, l.resolve, text).over![0]; expect([moved.storey, moved.level, moved.opacity]).toEqual(['Nivel|0.00', l.floors[0].key, 1])
  })
  it('what is said now is read by the code of before too', () => {
    for (const f of l.floors) { const s = saidOut({ what: 'storey', value: f.key, how: 'by-hand' } as const, text) as unknown as { value: string; level: string }; expect([old.find((o) => o.key === s.value)?.z, s.level]).toEqual([f.z, f.key]) }
  })
})
