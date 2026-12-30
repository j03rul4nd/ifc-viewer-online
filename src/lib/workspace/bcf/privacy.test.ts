// What is covered in a photo, and where it was taken, are in no byte of the file that goes out: not in the views, not in the documents, not in the raw parts that came.
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import { jpeg } from '../../evidence/photo-fixture'
import type { Came } from './bring'
import type { Ver } from './kept'

/** The canvas of this place: a picture with nothing of the camera, that says how many were covered. */
const can = vi.hoisted(() => ({ paint: true }))
vi.mock('../../evidence/share', async (real) => ({ ...(await real<object>()), copyToGive: async (_: Blob, covers: readonly unknown[]) => (can.paint ? new Blob([jpeg({ size: [100 + covers.length, 50] }) as BlobPart], { type: 'image/jpeg' }) : null) }))

let F: typeof import('./test-file'), B: typeof import('./bring'), I: typeof import('../issues/store'), P: typeof import('../issues/papers'), W: typeof import('../issues/bcf-file'), E: typeof import('../../evidence/store'), A: typeof import('../../evidence/attach'), C: typeof import('../../evidence/covered'), S: typeof import('../round-send/parts')
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); vi.stubEnv('VITE_FEATURE_SITE', '1')
  F = await import('./test-file'); B = await import('./bring'); I = await import('../issues/store'); P = await import('../issues/papers'); W = await import('../issues/bcf-file'); E = await import('../../evidence/store'); A = await import('../../evidence/attach'); C = await import('../../evidence/covered'); S = await import('../round-send/parts')
})
beforeEach(() => { clearDbs(); can.paint = true })

const SERIAL = 'SERIAL-99', gps = { 1: 'N', 2: { rational: [[41, 1], [23, 1], [30, 1]] }, 3: 'E', 4: { rational: [[2, 1], [10, 1], [12, 1]] } }
const photo = (n: number): Uint8Array => jpeg({ main: { 0x10f: 'Maker', 0x110: SERIAL, 0x13b: 'Paula Author' }, gps, xmp: `<x:xmpmeta GPSLatitude="41,23.5N" n="${n}"/>`, size: [400 + n, 300] } as never)
const SECRET = photo(1), PLACED = photo(2), SHOT = photo(3), LOOSE = photo(4)
const has = (b: Uint8Array, x: Uint8Array | string): boolean => { const t = typeof x === 'string' ? strToU8(x) : x; outer: for (let i = 0; i + t.length <= b.length; i++) { for (let j = 0; j < t.length; j++) if (b[i + j] !== t[j]) continue outer; return true } return false }
/** Every byte of the finished file, opened: neither the original nor a word of the camera. */
const clean = (z: Record<string, Uint8Array>, ...bare: Uint8Array[]): void => { for (const [n, b] of Object.entries(z)) for (const x of [...bare, 'Exif', 'http://ns.adobe.com', 'GPSLatitude', SERIAL, 'Paula Author']) expect(has(b, x), `${n}: ${typeof x === 'string' ? x : 'the original'}`).toBe(false) }

const ref21 = (id: string, f: string): string => `<DocumentReference Guid="a1b2c3d4-0000-4000-8000-0000000000${id}" isExternal="false"><ReferencedDocument>${f}</ReferencedDocument><Description>De ${id}</Description></DocumentReference>`
/** With the photo that will be covered as a document and as the picture of the view, another one as a document, and one that nobody names. */
const file21 = (): Record<string, Uint8Array> => ({ ...F.FILE21, [`${F.T1}/markup.bcf`]: strToU8(F.MARKUP21.replace('<RelatedTopic', `${ref21('e1', 'cara.jpg')}${ref21('e2', 'lugar.jpg')}<RelatedTopic`).replace('Foto.png', 'Foto.jpg')), [`${F.T1}/Foto.jpg`]: SECRET, [`${F.T1}/cara.jpg`]: SECRET, [`${F.T1}/lugar.jpg`]: PLACED, [`${F.T1}/suelta.jpg`]: LOOSE, [`${F.T1}/sello.png`]: SHOT })
const comes = async (files: Record<string, Uint8Array>): Promise<Came> => {
  const x = await F.bring(files), c: Came = { name: 'a.bcfzip', version: '2.1', topics: x.topics, kept: x.kept, whole: x.whole, left: [] }, p = (await B.plan(c))!, l = await P.newPapers(c, p.rows), r = await B.bring(c, p, new Set(), 'Ivan', 'p1'); if (!r.ok) throw new Error()
  await P.attachCame(l, 'Ivan'); return c
}
const cover = async (name: string): Promise<string> => { const p = (await E.evidenceOf('p1')).proofs.find((x) => x.name === name)!; await C.sayCovers('p1', 'Marta', p.id, [{ x0: 0, y0: 0, x1: 0.5, y1: 0.5 }]); return p.id }
const out = async (v: Ver, take?: boolean): Promise<{ z: Record<string, Uint8Array>; missing: string[] }> => { const m = await W.writeBcf(await I.allIssues(), v, take); await m.given(); return { z: unzipSync(new Uint8Array(await m.blob.arrayBuffer())), missing: m.missing } }
/** The file in 3.0, made by us from that one before anything was covered, but with the originals put back in its documents. */
async function file30(): Promise<Record<string, Uint8Array>> {
  const { makeZip } = await import('./zip'), M = await import('../issues/model'), c = await F.bring(file21()), i = M.fromTopic(c.topics[0], 1, 'Ivan')
  return unzipSync(makeZip([{ issue: i, topic: M.toTopic(i), kept: c.kept[0] }], c.whole ? [c.whole] : [], '3.0').zip)
}

describe.each([['2.1', file21], ['3.0', file30]] as const)('a file that came in %s', (_, made) => {
  it.each([['2.1', true], ['2.1', undefined], ['3.0', true], ['3.0', undefined]] as const)('goes in %s with nothing of what was covered nor of the camera (attached: %s)', async (v, take) => {
    await comes(await made()); await cover('cara.jpg'); const { z, missing } = await out(v, take); expect(missing).toEqual([]); clean(z, SECRET, PLACED, SHOT, LOOSE)
    const c = await F.bring(z), { papersIn } = await import('./papers'), its = papersIn(c.kept[0], c.whole)
    // Each one is there once, where it was and with its words: the covered one painted, the other as it was without its place.
    expect(its.map((x) => x.name).sort()).toEqual(['cara.jpg', 'lugar.jpg', 'nota.pdf'])
    expect(its.find((x) => x.name === 'cara.jpg')!.b).toEqual(jpeg({ size: [101, 50] })); expect(its.find((x) => x.name === 'lugar.jpg')!.b).toEqual(jpeg({ size: [402, 300] })); expect(c.kept[0].markup).toContain('De e1')
    expect(c.topics[0].viewpoints[0].snapshotBase64).toBeTruthy()
    const guids = [...c.kept[0].markup.matchAll(/<DocumentReference [^>]*Guid="([^"]+)"/g)].map((m) => m[1]); expect(new Set(guids).size).toBe(guids.length)
  })
  it('with no attached files, the ones that came inside do not go either, and the box counts them', async () => {
    await comes(await made()); expect((await P.papersWith(await I.allIssues())).files + (await P.papersWith(await I.allIssues())).photos).toBe(3)
    const { papersIn } = await import('./papers')
    for (const v of ['2.1', '3.0'] as const) { const { z } = await out(v, false), c = await F.bring(z); expect(papersIn(c.kept[0], c.whole)).toEqual([]); expect(Object.keys(z).join()).not.toMatch(/nota\.pdf|cara\.jpg|lugar\.jpg|documents\//i); expect(c.kept[0].markup).not.toContain('<DocumentReference ') }
  })
  it('one that cannot be painted does not go, in no place, and it is said by its name', async () => {
    await comes(await made()); await cover('cara.jpg'); can.paint = false
    for (const v of ['2.1', '3.0'] as const) { const { z, missing } = await out(v, true); clean(z, SECRET, PLACED); expect(missing).toContain('cara.jpg'); const all = Object.values(z).map((b) => strFromU8(b)).join(); expect(all).not.toContain('cara.jpg'); expect(all).not.toContain('Foto.jpg'); expect(all).toContain('lugar.jpg') }
  })
  it('the one of each person says nothing more', async () => {
    await comes(await made()); await cover('cara.jpg'); const l = await I.allIssues(), project = { id: 'p1', name: 'Casa', deliveries: [] } as never
    for (const version of ['2.1', '3.0'] as const) for (const { blob } of await S.partsBcf([{ who: 'Marta', issues: l } as never], { project, delivery: { label: 'v1', discipline: 'ARQ' } as never, nobody: '-', tr: ((x: string) => x) as never, version })) clean(unzipSync(new Uint8Array(await blob.arrayBuffer())), SECRET, PLACED, SHOT, LOOSE)
  })
  it('it goes and comes twice and is still there once, with one code', async () => {
    await comes(await made()); await cover('cara.jpg')
    for (const v of ['2.1', '3.0', '2.1'] as const) { const { z } = await out(v, true); clean(z, SECRET, PLACED); await comes(z); const c = await F.bring(z), { papersIn } = await import('./papers'); expect(papersIn(c.kept[0], c.whole)).toHaveLength(3) }
    expect((await E.evidenceOf('p1')).proofs).toHaveLength(2)
  })
})

it('a picture attached here as a paper goes covered and without its data too', async () => {
  await comes(F.FILE21); await A.attachFiles('p1', [new File([SECRET as BlobPart], 'cara.jpg'), new File([PLACED as BlobPart], 'lugar.jpg')], { to: 'issue', id: F.T1 }, 'Marta'); await cover('cara.jpg')
  for (const v of ['2.1', '3.0'] as const) { const { z, missing } = await out(v, true); expect(missing).toEqual([]); clean(z, SECRET, PLACED); expect(Object.values(z).filter((b) => b[0] === 0xff && b[1] === 0xd8)).toHaveLength(2) }
})
it('a picture that nobody here can clean does not go, and is named', async () => {
  const { heic } = await import('../../evidence/photo-fixture'), raw = heic({ gps, xmp: 'GPSLatitude' } as never); can.paint = false
  await comes({ ...F.FILE21, [`${F.T1}/markup.bcf`]: strToU8(F.MARKUP21.replace('nota.pdf', 'movil.heic')), [`${F.T1}/movil.heic`]: raw }); const { z, missing } = await out('2.1'); clean(z, raw); expect(missing).toEqual(['movil.heic']); expect(strFromU8(z[`${F.T1}/markup.bcf`])).not.toContain('<DocumentReference')
})
