// @vitest-environment node
// What a photo laid over the model says of itself, what is said before and after it, and that neither a
// copy, nor two copies together, nor the code of before lose it.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser, rowsOf, storage } from '../workspace/round/test-kit'
import type { PhotoCamera } from './camera'
import { cameraSaid, fieldOf, floorUnder, lookOf, placedByHand, repeats, saidOf, storeyOf, whereOf } from './facts'
import type { Proof, Said, Storey } from './types'

const read = { v: 1, at: '2026-12-01T09:00:00', zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: 26, fov: { h: 69, v: 54 }, orientation: 1, make: null, model: null, drone: null, pano: null } as Proof['read']
const camera: PhotoCamera = { eye: [2.5, 3.5, 4.6], look: 370, tilt: -3, roll: 1, field: 66, shape: 4 / 3, pairs: [{ u: 0.2, v: 0.3, at: [1, 2, 3], g: 'wall' }], px: 1.2, metres: 0.3, degrees: 1.5, free: 'known' }
const one = (id: string, x: object): Said => ({ id, at: `2026-12-02T10:00:0${id.length}Z`, by: 'Nuria', ...x }) as Said
const hand = [one('h', { what: 'where', value: { x: 9, y: 9 }, d: 'v1', margin: 0.5 }), one('h', { what: 'look', value: 90, margin: 10 }), one('h', { what: 'storey', value: 'Ground', how: 'by-hand' })]
const laid = one('cc', { what: 'camera', value: camera, d: 'v1' })
const FLOORS: Storey[] = [{ key: 'Ground', name: 'Ground', z: 0 }, { key: 'First', name: 'First', z: 3 }, { key: 'Second', name: 'Second', z: 6 }]
const proof = (said: Said[]): Proof => ({ v: 1, id: 'a1', projectId: 'p', kind: 'photo', name: 'a.jpg', type: 'image/jpeg', bytes: 12, addedAt: '2026-12-02T10:00:00Z', by: 'Nuria', read, said, kept: { work: false, original: false } })

describe('a photo laid over the model', () => {
  it('gives its place, its way, its lens and its floor, before what was put by hand', () => {
    const p = proof([...hand, laid])
    expect(whereOf(p, null)).toEqual({ value: { x: 2.5, y: 3.5 }, from: 'person', how: 'over-model', margin: 0.3 })
    expect(lookOf(p, null)).toEqual({ value: 10, from: 'person', how: 'over-model', margin: 1.5 })
    expect(storeyOf(p, FLOORS)).toMatchObject({ value: { key: 'First' }, how: 'over-model' })
    expect(fieldOf(p)).toMatchObject({ h: 66, known: true }); expect(placedByHand(p)).toBe(true)
  })
  it('undone, taken off, or written in a way that is not understood, what there was comes back', () => {
    for (const s of [[{ ...laid, undone: 'x' }], [laid, one('ddd', { what: 'camera', value: null, d: '' })], [one('cc', { what: 'camera', value: { eye: 'soon' }, d: '' })]] as Said[][]) {
      const p = proof([...hand, ...s]); expect(whereOf(p, null)).toMatchObject({ value: { x: 9, y: 9 }, how: 'by-hand' }); expect(storeyOf(p, FLOORS)?.value.key).toBe('Ground'); expect(fieldOf(p).h).toBe(69)
    }
  })
  it('what a person says after it wins: the place put by hand, or only the floor', () => {
    expect(whereOf(proof([laid, ...hand]), null)).toMatchObject({ value: { x: 9, y: 9 } })
    const p = proof([laid, one('ddd', { what: 'storey', value: 'Second', how: 'by-hand' })]); expect(storeyOf(p, FLOORS)?.value.key).toBe('Second'); expect(whereOf(p, null)?.how).toBe('over-model')
  })
  it('the floor is the one under the eyes, and from the air none', () => {
    expect([1.6, 2.8, 4.6, 7.6, 11.9].map((z) => floorUnder(z, FLOORS)?.key)).toEqual(['Ground', 'First', 'First', 'Second', 'Second'])
    expect([floorUnder(40, FLOORS), floorUnder(-5, FLOORS)]).toEqual([null, null])
  })
  it('one that repeats it takes its place with more doubt, and its floor', () => {
    const p = proof(repeats(proof([laid]), 'First').map((x) => one('r', x)))
    expect(whereOf(p, null)).toMatchObject({ value: { x: 2.5, y: 3.5 }, how: 'repeated', margin: 0.8 }); expect(storeyOf(p, FLOORS)?.value.key).toBe('First'); expect(cameraSaid(p)).toBeNull()
  })
})

type Mods = typeof import('./store') & typeof import('./copy') & typeof import('../workspace/projects/full-backup') & Pick<typeof import('../workspace/projects/store'), 'changeProjects' | 'loadProjects'> & Pick<typeof import('../workspace/projects/model'), 'createProject'> & Pick<typeof import('../workspace/cde/store'), 'memoryCdeStore'>
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined })
  m = { ...await import('../workspace/projects/full-backup'), ...await import('../workspace/projects/store'), ...await import('../workspace/projects/model'), ...await import('../workspace/cde/store'), ...await import('./copy'), ...await import('./store') }
})
beforeEach(() => { clearDbs(); storage.clear(); m.loadProjects() })
const kept = async (pid: string): Promise<Proof> => (await m.evidenceOf(pid)).proofs[0]

describe('kept, copied and joined', () => {
  it('said, undone and put back', async () => {
    await m.addProofs([proof([])]); const id = await m.say('p', 'Nuria', new Map([['a1', [{ what: 'camera' as const, value: camera, d: 'v1' }]]]))
    expect(cameraSaid(await kept('p'))?.value).toEqual(camera)
    await m.unsay('p', id!); expect(cameraSaid(await kept('p'))).toBeNull(); expect(whereOf(await kept('p'), null)).toBeNull()
    await m.say('p', 'Nuria', new Map([['a1', [{ what: 'camera' as const, value: camera, d: 'v1' }]]]))
    const at = await m.takeBack('p', 'a1', ['where', 'look', 'walk', 'camera']); expect(cameraSaid(await kept('p'))).toBeNull(); await m.putBack('p', 'a1', at!); expect(cameraSaid(await kept('p'))).not.toBeNull()
  })
  it('goes in the full copy, and comes back whole', async () => {
    m.changeProjects((l) => m.createProject(l, { name: 'House', client: '', discipline: '', check: { kind: 'health' } } as unknown as Parameters<Mods['createProject']>[1])[0]); const pid = m.loadProjects()[0].id
    await m.addProofs([{ ...proof([laid]), projectId: pid }]); const b = (await m.makeFullBackup(m.memoryCdeStore()))!
    clearDbs(); storage.clear(); m.loadProjects(); expect(await m.restoreFullBackup(b.blob, m.memoryCdeStore())).toMatchObject({ ok: true, photos: 1 })
    expect((await m.evidenceOf(m.loadProjects()[0].id)).proofs[0].said).toEqual([laid])
  })
  it('of two copies, the camera of each stays once, and what one took off stays off', async () => {
    await m.addProofs([proof([laid])]); const other = one('eeeee', { what: 'camera', value: { ...camera, eye: [1, 1, 1] }, d: 'v1' })
    await m.putRows('p', { proofs: [proof([{ ...laid, undone: '2026-12-03' }, other])], notes: [] }); const said = (await kept('p')).said
    expect(said.map((s) => [s.id, !!s.undone])).toEqual([['cc', true], ['eeeee', false]]); expect(saidOf({ said }, 'where')?.value).toEqual({ x: 1, y: 1 })
  })
  it('a kind of word that this version does not know, as this one is for the code of before, is left as it is', async () => {
    const news = { id: 'n', at: '2027-02-01', by: 'Clara', what: 'next-year', value: { any: [1, { deep: true }] }, d: 'v9' } as unknown as Said
    await m.addProofs([proof([...hand, news])]); await m.say('p', 'Nuria', new Map([['a1', [{ what: 'note' as const, value: 'seen' }]]])); await m.putRows('p', { proofs: [proof([news])], notes: [] })
    const p = await kept('p'); expect(p.said.filter((s) => (s.what as string) === 'next-year')).toEqual([news]); expect(whereOf(p, null)?.value).toEqual({ x: 9, y: 9 }); expect(storeyOf(p, FLOORS)?.value.key).toBe('Ground')
    expect(rowsOf('ifc-workspace-evidence', 'proofs').size).toBe(1)
  })
})
