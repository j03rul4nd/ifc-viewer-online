// @vitest-environment node
// The site work of the viewer goes out in the full copy and comes back whole,
// and asking for it never makes an empty database.

import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, fullStores, installBrowser, rowsOf, shutDbs, storage } from '../workspace/round/test-kit'

type Mods = typeof import('./site-copy') & typeof import('./snag-store') & typeof import('./unit-store') & typeof import('../workspace/projects/full-backup') & typeof import('../workspace/cde/store')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined })
  m = { ...await import('./site-copy'), ...await import('./snag-store'), ...await import('./unit-store'), ...await import('../workspace/projects/full-backup'), ...await import('../workspace/cde/store') }
})
const turn = (on: boolean): void => { (globalThis as { sessionStorage?: unknown }).sessionStorage = { getItem: () => (on ? '1' : null), setItem: () => undefined } }
beforeEach(() => { clearDbs(); storage.clear(); turn(true) })

const snag = (id: string, title: string) => ({ id, title, photoIds: ['f1'] }) as unknown as Parameters<Mods['saveSnag']>[1]
const fill = async (): Promise<void> => {
  await m.saveSnag('a.ifc', snag('s1', 'Crack')); await m.savePhoto({ project: 'a.ifc', id: 'f1', blob: new Blob(['PICTURE'], { type: 'image/webp' }), width: 4, height: 3, createdAt: 'x' })
  await m.saveUnitStates('a.ifc', { u1: { status: 'sold', buyer: 'Ann' } } as never)
}
const copy = async (): Promise<Blob> => (await m.makeFullBackup(m.memoryCdeStore()))!.blob

describe('the site work of the viewer', () => {
  it('goes and comes back whole, with the photo of the incident', async () => {
    await fill(); expect(await m.siteCount()).toBe(2)
    const z = await copy(); clearDbs()
    expect(await m.restoreFullBackup(z, m.memoryCdeStore())).toMatchObject({ ok: true })
    const p = (await m.loadPhoto('a.ifc', 'f1'))!
    expect([await p.blob.text(), p.blob.type, p.width]).toEqual(['PICTURE', 'image/webp', 4])
    expect([rowsOf('ifc-site-snags', 'snags').size, (await m.loadUnitStates('a.ifc')).u1.buyer]).toEqual([1, 'Ann'])
  })
  it('what is here wins, and nothing is doubled', async () => {
    await fill(); const z = await copy()
    await m.saveSnag('a.ifc', snag('s1', 'Crack, repaired')); await m.saveSnag('a.ifc', snag('s2', 'New'))
    await m.restoreFullBackup(z, m.memoryCdeStore())
    expect([...rowsOf('ifc-site-snags', 'snags').values()].map((x) => (x as { snag: { title: string } }).snag.title).sort()).toEqual(['Crack, repaired', 'New'])
  })
  it('asking makes nothing; what cannot be read is said; and what does not fit is counted', async () => {
    expect([await m.siteCount(), (await m.siteOut())!.n]).toEqual([0, 0]); expect(rowsOf('ifc-site-snags', 'snags').size).toBe(0)
    await fill(); const z = await copy()
    shutDbs.add('ifc-site-snags'); expect((await m.makeFullBackup(m.memoryCdeStore()))!.missing).toContain('photos')
    clearDbs(); fullStores.add('photos'); expect(await m.restoreFullBackup(z, m.memoryCdeStore())).toMatchObject({ ok: true, missing: 1 })
  })
  it('with the switch off the copy is the one of always', async () => {
    await fill(); turn(false)
    expect([...(await m.zipEntries(await copy()))!.keys()].filter((k) => k.startsWith('viewer/'))).toEqual([])
  })
})
