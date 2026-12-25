import { describe, expect, it } from 'vitest'
import { readPhoto } from './meta'
import { isWhole } from './sphere'
import { beganOf, bytesOf, isUnjoined, isVideo, looksRound, missingOf, moovOf, saysOf, shotName, sizeFor, stamped, stepOf, videoId, wantedOf } from './video'

const text = (s: string): number[] => [...s].map((c) => c.charCodeAt(0)), u32 = (n: number): number[] => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const box = (type: string, ...body: number[]): number[] => [...u32(body.length + 8), ...text(type), ...body]
const at1904 = Date.UTC(2026, 11, 23, 0, 31, 5) / 1000 + 2_082_844_800
const mvhd = (t = at1904): number[] => box('mvhd', 0, 0, 0, 0, ...u32(t), ...u32(t), 0, 0, 0, 0), moov = (...b: number[][]): Uint8Array => Uint8Array.from(box('moov', ...b.flat()))

describe('what a 360 video says of itself', () => {
  it('its hour and that it is round, in boxes or in the way of before', () => {
    expect(saysOf(moov(mvhd(), box('st3d', 0, 0, 0, 0, 0), box('sv3d', ...box('proj', ...box('equi', 0)))))).toEqual({ made: '2026-12-23T00:31:05', round: 'equirectangular', twoEyes: false })
    expect(saysOf(moov(mvhd(0), text('<GSpherical:Spherical>true</GSpherical:Spherical><GSpherical:ProjectionType>equirectangular</GSpherical:ProjectionType>')))).toEqual({ made: null, round: 'equirectangular', twoEyes: false })
  })
  it('a cube, two eyes and a plain one are not taken for a sphere', () => {
    expect(saysOf(moov(box('sv3d', ...box('proj', ...box('cbmp', 0)))))).toMatchObject({ round: 'other' })
    expect(saysOf(moov(box('st3d', 0, 0, 0, 0, 1)))).toMatchObject({ twoEyes: true, round: null }); expect(saysOf(moov())).toEqual({ made: null, round: null, twoEyes: false })
  })
  it('finds it at the end of the file, and not in another thing', async () => {
    const f = new Blob([Uint8Array.from([...box('ftyp', ...text('isom')), ...box('mdat', 1, 2, 3)]), moov(mvhd()) as Uint8Array<ArrayBuffer>])
    expect(saysOf((await moovOf(f))!).made).toBe('2026-12-23T00:31:05'); expect(await moovOf(new Blob(['this is not a video at all']))).toBeNull(); expect(await moovOf(new Blob([]))).toBeNull()
  })
  it('the hour of the name is of the camera, and goes first', () => {
    const local = (s: string): string => `local ${s}`
    expect(beganOf('VID_20261223_013105_00_012.mp4', { made: '2026-12-23T00:31:05' }, local)).toEqual({ at: '2026-12-23T01:31:05', by: 'name' })
    expect(beganOf('GS010012.mp4', { made: '2026-12-23T00:31:05' }, local)).toEqual({ at: 'local 2026-12-23T00:31:05', by: 'file' }); expect(beganOf('VID-20261223-WA0001.mp4', { made: null }, local)).toBeNull()
  })
  it('which files', () => { expect(['a.MP4', 'b.mov', 'c.insv', 'd.jpg'].map((name) => isVideo({ name, type: '' }))).toEqual([true, true, true, false]); expect([isUnjoined('VID.insv'), isUnjoined('VID.mp4')]).toEqual([true, false]) })
  it('the same video is the same, and one byte more is another', async () => { const a = new Blob([new Uint8Array(3000)]), b = new Blob([new Uint8Array(3001)]); expect(await videoId(a)).toBe(await videoId(new Blob([new Uint8Array(3000)]))); expect(await videoId(a)).not.toBe(await videoId(b)) })
})

describe('which moments are taken', () => {
  it('both ends first, then along all of it, and each one once', () => {
    const l = wantedOf(420); expect(l.slice(0, 3)).toEqual([0, 420, 256]); expect(new Set(l).size).toBe(l.length); expect([...l].sort((a, b) => a - b)).toEqual(Array.from({ length: 211 }, (_, i) => i * 2))
    // With 16 of them there is no hole of more than a tenth of the walk.
    const few = l.slice(0, 16).sort((a, b) => a - b); expect(Math.max(...few.slice(1).map((t, i) => t - few[i]))).toBeLessThan(42)
  })
  it('one of a second, and one of three hours', () => { expect(wantedOf(1)).toEqual([0]); expect(stepOf(3 * 3600)).toBe(7); expect(wantedOf(3 * 3600).length).toBeLessThanOrEqual(1601) })
  it('goes on where it was', () => { expect(missingOf([0, 8, 4, 2, 6], [0, 8.3, 3.6], 2)).toEqual([2, 6]); expect(missingOf([0, 2, 4], [0, 3], 2)).toEqual([]) })
  it('sizes', () => { expect(sizeFor(5760, 2880)).toEqual({ w: 4096, h: 2048 }); expect(sizeFor(1920, 960)).toEqual({ w: 1920, h: 960 }); expect(looksRound(3840, 1920)).toBe(true); expect(looksRound(1920, 1080)).toBe(false); expect(bytesOf(100, 5760)).toEqual([20e6, 90e6]) })
})

describe('a picture of it', () => {
  it('is read as any other panorama, with its hour', () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 8, 0, 16, 0, 1, 1, 17, 0, 0xff, 0xd9]), b = stamped(jpeg, '2026-12-23T01:31:05', { w: 4096, h: 2048 }), r = readPhoto(b)
    expect(r.at).toBe('2026-12-23T01:31:05'); expect(r.pano).toMatchObject({ projection: 'equirectangular', acrossDeg: 360, heading: null }); expect(isWhole({ kind: 'panorama', read: r })).toBe(true); expect(b.slice(-3)).toEqual(jpeg.slice(-3))
  })
  it('says from which moment it is', () => { expect(shotName('VID_0012.mp4', 95.4)).toBe('VID_0012 00.01.35.jpg') })
})
