// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { degreeAt } from '../frame'
import { GROUND } from './own.truth'
import { cornersOf } from './seat'
import { levelFor, openTiff, readTiff, type Tiff } from './tiff'

const dir = 'src/lib/evidence/own/fixtures/', open = async (n: string): Promise<Tiff> => { const t = await openTiff(new Blob([readFileSync(dir + n)])); if (typeof t === 'string') throw new Error(t); return t }
async function whole(t: Tiff): Promise<Uint8ClampedArray> { const out = new Uint8ClampedArray(t.w * t.h * 4), why = await readTiff(t, t.levels[0], (p) => { if ('rgba' in p) for (let r = 0; r < p.h; r++) out.set(p.rgba.subarray(r * p.w * 4, (r + 1) * p.w * 4), ((p.y + r) * t.w + p.x) * 4) }); expect(why).toBeNull(); return out }
const dot = (a: Uint8ClampedArray, w: number, x: number, y: number): number[] => [...a.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)]

describe('the photo of a GeoTIFF', () => {
  it('goes to its place under five centimetres, and its dots are the ones that were written', async () => {
    const t = await open('ground.tif'); expect([t.w, t.h, t.epsg]).toEqual([400, 300, 25831])
    cornersOf(t.six!, t.w, t.h, 'EPSG:25831')!.forEach((c, i) => { const [lat, lon] = GROUND.corners[i], m = degreeAt(lat); expect(Math.hypot((c.lat - lat) * m.n, (c.lon - lon) * m.e)).toBeLessThan(0.05) })
    const a = await whole(t); for (const [x, y, ...c] of GROUND.dots) expect(dot(a, t.w, x, y), `${x},${y}`).toEqual(c)
  })
  it('one that another program packed, in strips and with LZW, without a place', async () => { const t = await open('lzw.tif'), a = await whole(t); expect(t.six).toBeNull(); expect([dot(a, 400, 10, 10), dot(a, 400, 390, 10), dot(a, 400, 390, 290), dot(a, 400, 10, 290), dot(a, 400, 100, 100)]).toEqual([[220, 30, 30, 255], [30, 160, 60, 255], [30, 60, 220, 255], [230, 200, 20, 255], [245, 245, 245, 255]]) })
  it('heights are not a photo, and a cut file is said', async () => {
    const b = readFileSync(dir + 'ground.tif'), t = await open('ground.tif'); t.levels[0].ifd[258] = [16, 16, 16, 16]; expect(await readTiff(t, t.levels[0], () => undefined)).toBe('numbers')
    expect(await openTiff(new Blob([b.subarray(0, 60)]))).toBe('broken'); expect(await openTiff(new Blob(['hello, it is me']))).toBe('broken'); expect(await openTiff(new Blob([Uint8Array.from([0x49, 0x49, 43, 0, 8, 0, 0, 0, 16, 0])]))).toBe('too-big')
    const u = await open('ground.tif'); u.levels.push({ ...u.levels[0], w: 100, h: 75 }); expect([levelFor(u, 90).w, levelFor(u, 200).w, levelFor(u, 9000).w]).toEqual([100, 400, 400])
  })
})
