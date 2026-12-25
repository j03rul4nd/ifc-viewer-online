// @vitest-environment node
// Photos of an iPhone in a browser that does not open them: what is seen first,
// what is kept, and what is left when somebody stops or something fails. The
// reader is a made-up one here; the real one is in ../photos/heif-decode.test.ts.

import { readFileSync } from 'node:fs'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser, storage } from '../workspace/round/test-kit'
import type { Taking } from './take'

const HEIC = new Uint8Array(readFileSync(new URL('../photos/fixtures/turned.heic', import.meta.url)))
/** Each one is another photo, by its last bytes, and says in its name how it goes. */
const photo = (name: string, bytes: Uint8Array = HEIC): File => new File([bytes as BlobPart, `\n${name}`], name, { type: '' })
const log: string[] = []
let net = true, hold: Record<string, Promise<void>> = {}

vi.mock('../photos/heic', async (real) => {
  const was = await real<typeof import('../photos/heic')>()
  return {
    ...was, needsReader: (f: Blob) => was.isHeicFile(f), browserIsBlind: () => true,
    heicTo: async (f: Blob, sizes: unknown[], o: { small?: boolean; stop?: AbortSignal; step?: (n: number) => void } = {}) => {
      const text = new TextDecoder().decode(await f.arrayBuffer()), name = /(\w+)\.heic$/i.exec(text)?.[1] ?? '?'
      if (o.small) { if (!net) throw new was.NoPicture('reader'); if (name.startsWith('bare')) throw new was.NoPicture('none'); log.push(`small ${name}`); return { out: [new Blob([`small of ${name}`])], full: { width: 1, height: 1 } } }
      log.push(`whole ${name}`); o.step?.(0.5); await hold[name]
      if (o.stop?.aborted) throw new was.NoPicture('stopped')
      if (!net) throw new was.NoPicture('reader')
      if (name.startsWith('bad')) throw new was.NoPicture('damaged')
      return { out: sizes.map((_, i) => new Blob([`${i ? 'thumb' : 'work'} of ${name}`])), full: { width: 1, height: 1 } }
    },
  }
})

type Mods = typeof import('./store') & typeof import('./take')
let m: Mods
beforeAll(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); m = { ...await import('./store'), ...await import('./take') } })
beforeEach(() => { clearDbs(); storage.clear(); log.length = 0; net = true; hold = {} })
const P = 'p', all = async () => (await m.evidenceOf(P)).proofs, word = async (id: string, size: 'thumb' | 'work' | 'original') => (await m.fileOf(id, size))?.text() ?? null
const names = async () => (await all()).map((p) => p.name).sort()

describe('photos of an iPhone', () => {
  it('are kept as they came, with a copy to look at, their hour and their place', async () => {
    const t = await m.takePhotos(P, [photo('one.HEIC'), photo('two.heic')], 'Nuria', () => undefined), [p] = await all()
    expect([t.pictures, t.fresh.length, t.blind, t.later, t.lost, t.left, t.noPlace]).toEqual([2, 2, [], [], [], 0, 0])
    expect(p.kept).toEqual({ work: true, original: true }); expect(p.read).toMatchObject({ at: '2026-12-24T10:31:05', place: { lat: 41.4036 } })
    expect(await word(p.id, 'work')).toMatch(/^work of/); expect(await word(p.id, 'thumb')).toMatch(/^thumb of/)
    const o = new Uint8Array(await (await m.fileOf(p.id, 'original'))!.arrayBuffer()); expect([...o.slice(0, HEIC.length)]).toEqual([...HEIC])
  })
  it('there is something to look at before the first one is whole, and the original is safe', async () => {
    let go = (): void => undefined; hold = { one: new Promise((r) => { go = r }) }
    const run = m.takePhotos(P, [photo('one.heic'), photo('bare.heic')], 'Nuria', () => undefined)
    await vi.waitFor(async () => { const l = await all(); expect(l.length).toBe(2); for (const p of l) expect(p.kept.original).toBe(true) })
    const one = (await all()).find((p) => p.name === 'one.heic')!
    expect(one.kept.work).toBe(false); expect(await word(one.id, 'thumb')).toBe('small of one')
    go(); await run
    expect((await all()).every((p) => p.kept.work)).toBe(true); expect(await word(one.id, 'thumb')).toBe('thumb of one')
  })
  it('one that is damaged is named, it is kept, and the others come in', async () => {
    let seen: Taking | null = null
    const t = await m.takePhotos(P, [photo('a.heic'), photo('bad.heic'), photo('c.heic')], 'Nuria', (x) => { seen = x })
    expect(t.blind).toEqual([{ name: 'bad.heic', why: 'damaged' }]); expect(await names()).toEqual(['a.heic', 'bad.heic', 'c.heic'])
    expect((await all()).map((p) => [p.name, p.kept.work, p.kept.original]).sort()).toEqual([['a.heic', true, true], ['bad.heic', false, true], ['c.heic', true, true]])
    expect(seen!.coming.map((c) => c.state)).toEqual(['ready', 'bad', 'ready'])
  })
  it('without a network they are kept, and they are seen when it is back', async () => {
    net = false
    const t = await m.takePhotos(P, [photo('a.heic')], 'Nuria', () => undefined)
    expect([t.later, t.blind, t.lost]).toEqual([['a.heic'], [], []]); expect((await all())[0].kept).toEqual({ work: false, original: true })
    net = true
    const again = await m.mendPhotos(P, await all(), () => undefined), [p] = await all()
    expect([again.healed, again.fresh, again.ids]).toEqual([1, [], []]); expect(p.kept).toEqual({ work: true, original: true }); expect(await word(p.id, 'work')).toBe('work of a')
  })
  it('stopping leaves the ones that are whole and nothing of the others', async () => {
    let go = (): void => undefined; hold = { b: new Promise((r) => { go = r }), c: new Promise(() => undefined) }
    const stop = new AbortController(), run = m.takePhotos(P, [photo('a.heic'), photo('b.heic'), photo('c.heic')], 'Nuria', () => undefined, stop.signal)
    hold.c = hold.b
    await vi.waitFor(async () => expect((await all()).filter((p) => p.kept.work).map((p) => p.name)).toEqual(['a.heic']))
    stop.abort(); go(); const t = await run
    expect(await names()).toEqual(['a.heic']); expect([t.left, t.fresh.length, t.ids.length]).toEqual([2, 1, 1])
    // And they can come again.
    hold = {}; const again = await m.takePhotos(P, [photo('a.heic'), photo('b.heic'), photo('c.heic')], 'Nuria', () => undefined)
    expect([again.had, again.fresh.length]).toEqual([1, 2]); expect(await names()).toEqual(['a.heic', 'b.heic', 'c.heic'])
  })
  it('stopping does not take away one that was here before', async () => {
    net = false; await m.takePhotos(P, [photo('a.heic')], 'Nuria', () => undefined); net = true
    let go = (): void => undefined; hold = { a: new Promise((r) => { go = r }) }
    const stop = new AbortController(), run = m.takePhotos(P, [photo('a.heic')], 'Nuria', () => undefined, stop.signal)
    await vi.waitFor(() => expect(log).toContain('whole a')); stop.abort(); go(); await run
    expect((await all()).map((p) => p.kept.original)).toEqual([true])
  })
})
