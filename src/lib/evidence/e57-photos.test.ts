// The files are made here, byte by byte, as the standard says: nobody has given
// us a real one with photos and a clear licence. What libE57Format writes is only
// tried for the ones without photos (src/lib/pointcloud/__fixtures__/e57).
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32c } from '../pointcloud/e57-codec'
import { photosInside } from './e57-photos'

const PAGE = 1024, FULL = PAGE - 4
const phys = (l: number): number => Math.floor(l / FULL) * PAGE + (l % FULL)
const JPG = (n: number): Uint8Array => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = (i * 31) & 255; b.set([0xff, 0xd8, 0xff]); return b }

function make(images: (put: (b: Uint8Array) => { at: number; n: number }) => string, scans = ''): File {
  const parts: Uint8Array[] = []; let len = 48
  const add = (b: Uint8Array): number => { const pad = (4 - (len % 4)) % 4; if (pad) { parts.push(new Uint8Array(pad)); len += pad } const at = len; parts.push(b); len += b.length; return at }
  const xml = `<?xml version="1.0" encoding="UTF-8"?><e57Root type="Structure"><data3D type="Vector">${scans}</data3D><images2D type="Vector">${images((b) => {
    const s = new Uint8Array(16 + b.length); new DataView(s.buffer).setBigUint64(8, BigInt(s.length), true); s.set(b, 16); return { at: phys(add(s)), n: b.length }
  })}</images2D></e57Root>`
  const x = new TextEncoder().encode(xml), at = add(x), pages = Math.ceil(len / FULL), flat = new Uint8Array(pages * FULL), out = new Uint8Array(pages * PAGE), head = new DataView(flat.buffer)
  let o = 48; for (const p of parts) { flat.set(p, o); o += p.length }
  flat.set(new TextEncoder().encode('ASTM-E57')); head.setUint32(8, 1, true); head.setBigUint64(16, BigInt(out.length), true); head.setBigUint64(24, BigInt(phys(at)), true); head.setBigUint64(32, BigInt(x.length), true); head.setBigUint64(40, BigInt(PAGE), true)
  for (let i = 0; i < pages; i++) { out.set(flat.subarray(i * FULL, (i + 1) * FULL), i * PAGE); new DataView(out.buffer).setUint32(i * PAGE + FULL, crc32c(out, i * PAGE, i * PAGE + FULL), false) }
  return new File([out], 'room.e57')
}
const F = (k: string, v: number): string => `<${k} type="Float">${v}</${k}>`
const pose = (q: number[] | null, t: number[]): string => `<pose type="Structure">${q ? `<rotation type="Structure">${['w', 'x', 'y', 'z'].map((k, i) => F(k, q[i])).join('')}</rotation>` : ''}<translation type="Structure">${['x', 'y', 'z'].map((k, i) => F(k, t[i])).join('')}</translation></pose>`
const blob = (tag: string, b: { at: number; n: number }): string => `<${tag} type="Blob" fileOffset="${b.at}" length="${b.n}"/>`
const near = (a: readonly number[], b: readonly number[]): void => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6))
const R = Math.SQRT1_2

describe('the photos inside a scan', () => {
  it('a camera: where it was, where it looks, how wide, when, and the same bytes', async () => {
    const big = JPG(5000)
    // Turned a quarter over X: what looked at the ground (−Z) looks along +Y, and up is Z.
    const f = make((put) => `<vectorChild type="Structure"><name type="String">Hall &amp; stairs</name><associatedData3DGuid type="String">{s1}</associatedData3DGuid><acquisitionDateTime type="Structure">${F('dateTimeValue', 1_400_000_000)}</acquisitionDateTime>${pose([R, R, 0, 0], [431000.5, 4581000.25, 12.5])}<pinholeRepresentation type="Structure">${blob('jpegImage', put(big))}<imageWidth type="Integer">4000</imageWidth><imageHeight type="Integer">3000</imageHeight>${F('focalLength', 0.02)}${F('pixelWidth', 0.00001)}${F('pixelHeight', 0.00001)}</pinholeRepresentation></vectorChild>`,
      '<vectorChild type="Structure"><guid type="String">{s1}</guid><name type="String">Station 1</name></vectorChild>')
    const x = (await photosInside(f))!, p = x.list[0]
    expect(x.n).toBe(1)
    expect(p).toMatchObject({ name: 'Hall & stairs', kind: 'flat', type: 'image/jpeg', size: 5000, at: [431000.5, 4581000.25, 12.5], px: [4000, 3000], scan: 'Station 1', taken: '2024-05-17T16:53:02.000Z' })
    near(p.look!.to, [0, 1, 0]); near(p.look!.up, [0, 0, 1]); near(p.field!, [90, 73.739795])
    expect(new Uint8Array(await (await p.read()).arrayBuffer())).toEqual(big)
  })
  it('a whole turn: its middle looks along X of the scanner, turned with it', async () => {
    const f = make((put) => `<vectorChild type="Structure">${pose([R, 0, 0, R], [1, 2, 3])}<sphericalRepresentation type="Structure">${blob('jpegImage', put(JPG(30)))}<imageWidth type="Integer">2000</imageWidth><imageHeight type="Integer">1000</imageHeight>${F('pixelWidth', Math.PI / 1000)}${F('pixelHeight', Math.PI / 1000)}</sphericalRepresentation></vectorChild>`)
    const p = (await photosInside(f))!.list[0]
    expect(p.kind).toBe('sphere'); near(p.look!.to, [0, 1, 0]); near(p.look!.up, [0, 0, 1]); near(p.field!, [360, 180]); expect(p.name).toBe('1')
  })
  it('what the file does not say is not made up', async () => {
    const f = make((put) => `<vectorChild type="Structure">${pose(null, [1, 2, 3])}<pinholeRepresentation type="Structure">${blob('jpegImage', put(JPG(30)))}</pinholeRepresentation></vectorChild><vectorChild type="Structure"><visualReferenceRepresentation type="Structure">${blob('pngImage', put(new Uint8Array([0x89, 0x50, 0x4e, 0x47])))}</visualReferenceRepresentation></vectorChild>`)
    const [a, b] = (await photosInside(f))!.list
    expect(a).toMatchObject({ at: [1, 2, 3], look: null, field: null, taken: null, scan: null, px: null })
    expect(b).toMatchObject({ kind: 'loose', at: null, look: null, type: 'image/png' })
    expect((await b.read()).size).toBe(4)
  })
  it('one that cannot be read is counted; what is not a picture is not given as one; and a damaged page stops', async () => {
    const f = make((put) => `<vectorChild type="Structure"><name type="String">no picture</name></vectorChild><vectorChild type="Structure"><visualReferenceRepresentation type="Structure">${blob('jpegImage', put(new TextEncoder().encode('<script>alert(1)</script>')))}</visualReferenceRepresentation></vectorChild>`)
    const x = (await photosInside(f))!
    expect([x.n, x.list.length]).toEqual([2, 1])
    await expect(x.list[0].read()).rejects.toThrow()
    const g = make((put) => `<vectorChild type="Structure"><visualReferenceRepresentation type="Structure">${blob('jpegImage', put(JPG(5000)))}</visualReferenceRepresentation></vectorChild>`), bytes = new Uint8Array(await g.arrayBuffer())
    bytes[2000] ^= 1
    await expect((await photosInside(new File([bytes], 'x.e57')))!.list[0].read()).rejects.toThrow()
  })
  it('a scan with no photos has none, and what is no E57 is not one', async () => {
    const dir = join(__dirname, '..', 'pointcloud', '__fixtures__', 'e57')
    expect(await photosInside(new File([new Uint8Array(readFileSync(join(dir, 'two-posed-scans.e57')))], 'a.e57'))).toEqual({ n: 0, list: [] })
    expect(await photosInside(new File(['hello'], 'a.e57'))).toBeNull()
  })
})
