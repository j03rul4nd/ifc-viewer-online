import { describe, expect, it } from 'vitest'
import { readPhoto, readPhotoFile, saysNothing, type Reading } from './meta'
import { heic, jpeg, type Spec } from './photo-fixture'

const dms = (a: number, b: number, c: number) => ({ rational: [[a, 1], [b, 1], [c, 100]] as Array<[number, number]> })
const one = (a: number, b = 1) => ({ rational: [[a, b]] as Array<[number, number]> })

/** Madrid, looking 135.5 degrees, taken with an upright phone. */
const PHONE: Spec = {
  main: { 0x010f: 'Fabricado', 0x0110: 'Prueba 1', 0x0112: 6 },
  photo: { 0x9003: '2026:12:24 10:31:05', 0x9011: '+01:00', 0xa002: 4000, 0xa003: 3000, 0xa405: 26 },
  gps: { 1: 'N', 2: dms(40, 25, 1200), 3: 'W', 4: dms(3, 42, 3600), 5: [0], 6: one(6501, 10), 7: { rational: [[9, 1], [31, 1], [4, 1]] }, 0x10: 'T', 0x11: one(1355, 10), 0x1d: '2026:12:24', 0x1f: one(48, 10) },
}
const EMPTY: Reading = { v: 1, at: null, zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: null, fov: null, orientation: null, make: null, model: null, drone: null, pano: null }
const gps = (g: Spec['gps']): Reading => readPhoto(jpeg({ gps: { ...PHONE.gps, ...g } }))
const shot = (p: Spec['photo']): Reading => readPhoto(jpeg({ photo: { ...PHONE.photo, ...p } }))
const xmp = (attrs: string): string => `<x:xmpmeta><rdf:RDF><rdf:Description ${attrs}/></rdf:RDF></x:xmpmeta>`

const TRUTH: Reading = {
  v: 1, at: '2026-12-24T10:31:05', zone: '+01:00', gpsAt: '2026-12-24T09:31:04Z',
  place: { lat: 40.42, lon: -3.71, errorM: 4.8 }, altM: 650.1, look: { deg: 135.5, north: 'true' },
  focal35: 26, fov: { h: 53.1, v: 67.3 }, orientation: 6, make: 'Fabricado', model: 'Prueba 1', drone: null, pano: null,
}

describe('what a photo says', () => {
  it.each(['II', 'MM'] as const)('JPEG, %s', (order) => expect(readPhoto(jpeg({ ...PHONE, order }))).toEqual(TRUTH))
  it.each(['II', 'MM'] as const)('HEIC, %s', (order) => expect(readPhoto(heic({ ...PHONE, order, size: [4000, 3000], quarterTurns: 3 }))).toEqual(TRUTH))

  it('has the time of the camera and never moves it', () => {
    expect(shot({ 0x9011: '   :  ' })).toMatchObject({ at: '2026-12-24T10:31:05', zone: null })
    expect(readPhoto(jpeg({ photo: { 0x9003: '2026:07:01 23:59:59' } }))).toMatchObject({ at: '2026-07-01T23:59:59', zone: null })
    expect(shot({ 0x9011: '-09:30' }).zone).toBe('-09:30')
  })
  it.each(['0000:00:00 00:00:00', '    :  :     :  :  ', '2026:02:30 10:00:00', '2026:13:01 10:00:00', '2026:01:01 25:00:00', '1970:01:01 00:00:00', ''])('"%s" is not a date', (d) => {
    expect(shot({ 0x9003: d })).toMatchObject({ at: null, zone: null })
  })
  it('does not take the date of an edit for the date of the photo', () => {
    expect(readPhoto(jpeg({ main: { 0x0132: '2026:12:24 10:00:00' }, photo: { 0x9004: '2026:12:24 10:00:00' } })).at).toBeNull()
  })

  it('0,0 is not a place, and neither is one off the globe or without its side', () => {
    const zero = dms(0, 0, 0)
    expect(gps({ 2: zero, 4: zero }).place).toBeNull()
    expect(gps({ 2: zero }).place).toMatchObject({ lat: 0, lon: -3.71 })
    expect(gps({ 2: dms(95, 0, 0) }).place).toBeNull()
    expect(gps({ 3: '' }).place).toBeNull()
    expect(gps({ 2: { rational: [[40, 1], [0, 0], [0, 0]] } }).place).toBeNull()
  })
  it('the four quarters of the world', () => {
    for (const [ns, y] of [['N', 40.42], ['S', -40.42]] as const) for (const [ew, x] of [['E', 3.71], ['W', -3.71]] as const) expect(gps({ 1: ns, 3: ew }).place).toMatchObject({ lat: y, lon: x })
  })
  it('an error of zero is not known, and under the sea is under the sea', () => {
    expect(gps({ 0x1f: one(0) }).place!.errorM).toBeNull()
    expect(gps({ 5: [1] }).altM).toBe(-650.1)
  })
  it('says which north it is', () => {
    expect(gps({ 0x10: 'M' }).look).toEqual({ deg: 135.5, north: 'magnetic' })
    expect(gps({ 0x10: '' }).look).toEqual({ deg: 135.5, north: null })
    expect(gps({ 0x11: one(360) }).look!.deg).toBe(0)
    expect(gps({ 0x11: one(5, 0) }).look).toBeNull()
    expect(gps({ 0x11: one(999) }).look).toBeNull()
  })

  it('the field of view follows the turn', () => {
    const of = (o: number, size: [number, number] = [4000, 3000], p: Spec['photo'] = {}) => readPhoto(jpeg({ main: { 0x0112: o }, photo: { 0xa405: 26, ...p }, size })).fov
    for (const o of [1, 2, 3, 4]) expect(of(o)).toEqual({ h: 67.3, v: 53.1 })
    for (const o of [5, 6, 7, 8]) expect(of(o)).toEqual({ h: 53.1, v: 67.3 })
    // 3:2 is the frame of the film itself: 36 mm across.
    expect(of(1, [6000, 4000])!.h).toBeCloseTo(2 * Math.atan(36 / 52) * 180 / Math.PI, 0)
    // 16:9 and square are cuts of a 4:3 sensor.
    expect(of(1, [4000, 2250])!.h).toBe(67.3)
    expect(of(1, [3000, 3000])).toEqual({ h: 53.1, v: 53.1 })
  })
  it('cropped, zoomed or joined: it does not know the field of view', () => {
    expect(readPhoto(jpeg({ ...PHONE, size: [2000, 1000] }))).toMatchObject({ fov: null, focal35: 26 })
    expect(shot({ 0xa404: one(3) }).fov).toBeNull()
    expect(shot({ 0xa404: one(1512, 1511) }).fov).not.toBeNull()
    expect(readPhoto(jpeg({ photo: { 0xa405: 26 }, size: [12000, 3000] })).fov).toBeNull()
  })
  it('the turn of a HEIC is the one of its boxes', () => {
    expect([0, 1, 2, 3].map((quarterTurns) => readPhoto(heic({ main: { 0x0112: 6 }, quarterTurns })).orientation)).toEqual([1, 8, 3, 6])
  })

  it('a drone', () => {
    const d = (y: string, p: string, r: string) => readPhoto(jpeg({ xmp: xmp(`drone-dji:GpsLatitude="+40.42" drone-dji:GpsLongtitude="-3.71" drone-dji:AbsoluteAltitude="+700.5" drone-dji:RelativeAltitude="+50.10" drone-dji:GimbalYawDegree="${y}" drone-dji:GimbalPitchDegree="${p}" drone-dji:GimbalRollDegree="${r}"`) }))
    expect(d('-12.50', '-90.00', '+0.00')).toMatchObject({ place: { lat: 40.42, lon: -3.71 }, altM: 700.5, drone: { yaw: -12.5, pitch: -90, roll: 0, relM: 50.1 } })
    expect(d('+0.00', '-0.00', '+0.00').drone).toEqual({ yaw: null, pitch: null, roll: null, relM: 50.1 })
  })
  it('a panorama', () => {
    expect(readPhoto(jpeg({ ...PHONE, xmp: xmp('GPano:ProjectionType="equirectangular" GPano:PoseHeadingDegrees="350.5" GPano:PosePitchDegrees="0" GPano:PoseRollDegrees="0"') }))).toMatchObject({ fov: null, pano: { projection: 'equirectangular', heading: 350.5, pitch: 0, roll: 0, acrossDeg: null } })
    expect(readPhoto(jpeg({ xmp: xmp('GPano:ProjectionType="equirectangular" GPano:PoseHeadingDegrees="0" GPano:PosePitchDegrees="0" GPano:PoseRollDegrees="0" GPano:FullPanoWidthPixels="8000" GPano:CroppedAreaImageWidthPixels="4000"') })).pano).toEqual({ projection: 'equirectangular', heading: null, pitch: null, roll: null, acrossDeg: 180 })
  })
  it('XMP alone, as an editor leaves it', () => {
    expect(readPhoto(jpeg({ xmp: xmp('exif:DateTimeOriginal="2026-12-24T10:31:05.20+01:00" exif:GPSLatitude="40,25.2N" exif:GPSLongitude="3,42.6W"') }))).toMatchObject({ at: '2026-12-24T10:31:05', zone: '+01:00', place: { lat: 40.42, lon: -3.71 } })
    expect(readPhoto(heic({ main: {}, xmp: xmp('exif:DateTimeOriginal="2026-12-24T10:31:05"') })).at).toBe('2026-12-24T10:31:05')
  })

  it('a photo from a chat, and what is not a photo, say nothing', () => {
    for (const b of [jpeg({}), new Uint8Array(0), new Uint8Array([0xff, 0xd8]), new TextEncoder().encode('hello, this is not a photo')]) {
      expect(readPhoto(b)).toEqual(EMPTY)
      expect(saysNothing(readPhoto(b))).toBe(true)
    }
    expect(saysNothing(readPhoto(jpeg({ main: { 0x0112: 1 } })))).toBe(true)
    expect(saysNothing(readPhoto(jpeg(PHONE)))).toBe(false)
  })
})

describe('files that are broken, or made to break it', () => {
  it('a cut one gives what could be read, never something else', () => {
    for (const whole of [jpeg(PHONE), heic({ ...PHONE, size: [4000, 3000], quarterTurns: 3 })]) {
      let most = 0
      for (let n = 0; n <= whole.length; n++) {
        const r = readPhoto(whole.slice(0, n))
        for (const k of Object.keys(TRUTH) as Array<keyof Reading>) if (r[k] !== null) expect(r[k], `${k} at ${n}`).toEqual(k === 'place' ? { ...TRUTH.place, errorM: r.place!.errorM } : TRUTH[k])
        most = Math.max(most, Object.values(r).filter((v) => v !== null).length)
      }
      expect(most).toBe(Object.values(TRUTH).filter((v) => v !== null).length)
    }
    const cut = readPhoto(jpeg(PHONE).slice(0, 330))
    expect(cut.make).toBe('Fabricado')
    expect(cut.place).toBeNull()
  })

  it('changed at random: it always ends, fast, and what it gives is possible', () => {
    let seed = 7
    const rnd = (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n }
    const from = [jpeg({ ...PHONE, xmp: xmp('drone-dji:GimbalYawDegree="12"') }), heic(PHONE)], t = performance.now()
    for (let i = 0; i < 4000; i++) {
      const b = from[i % 2].slice()
      for (let k = 1 + rnd(6); k > 0; k--) b[rnd(b.length)] = rnd(3) ? rnd(256) : 255
      const r = readPhoto(b)
      if (r.place) { expect(Math.abs(r.place.lat)).toBeLessThanOrEqual(90); expect(Math.abs(r.place.lon)).toBeLessThanOrEqual(180) }
      if (r.look) expect(r.look.deg >= 0 && r.look.deg < 360).toBe(true)
      if (r.at) expect(Number.isNaN(Date.parse(`${r.at}Z`))).toBe(false)
      if (r.fov) expect(r.fov.h > 0 && r.fov.h < 180).toBe(true)
    }
    expect(performance.now() - t).toBeLessThan(5000)
  })

  it('counts of thousands of millions, and boxes that go nowhere', () => {
    const t = performance.now(), b = jpeg(PHONE)
    // Every count of every tag, at its largest.
    for (let e = 22; e + 12 < b.length; e++) { const x = b.slice(); x.set([255, 255, 255, 255], e); readPhoto(x) }
    const flood = new Uint8Array(8 << 20)
    flood.set(heic(PHONE).slice(0, 20))
    for (let p = 20; p + 8 <= flood.length; p += 8) flood[p + 3] = 8
    expect(readPhoto(flood).place).toBeNull()
    // Items by the thousand with 65,535 empty extents each.
    const iloc = new Uint8Array(2 << 20).fill(255); iloc.set([0, 0, 0, 0, 0, 0], 8)
    const start = [0, 0, 0, 16, ...Array.from('ftypheic', (c) => c.charCodeAt(0)), 0, 0, 0, 0, 0, 0, 0, 0, ...Array.from('meta', (c) => c.charCodeAt(0)), 0, 0, 0, 0]
    iloc.set([0, 0x20, 0, 0, ...Array.from('iloc', (c) => c.charCodeAt(0))])
    readPhoto(new Uint8Array([...start, ...iloc]))
    readPhoto(jpeg({ xmp: 'GPano:PoseHeadingDegrees='.repeat(2000) }))
    expect(performance.now() - t).toBeLessThan(5000)
  })
})

describe('from a file', () => {
  it('a HEIC keeps its metadata after the picture, past the first megabyte', async () => {
    const small = heic({ ...PHONE, size: [4000, 3000], quarterTurns: 3 })
    // The same file with a picture of 2 MB in the middle: the metadata moves and its address with it.
    const pad = 2 << 20, mdat = small.findIndex((_, i) => String.fromCharCode(...small.slice(i + 4, i + 8)) === 'mdat')
    const big = new Uint8Array(small.length + pad); big.set(small.slice(0, mdat)); big.set([0, 0x20, 0, 0, 0x66, 0x72, 0x65, 0x65], mdat); big.set(small.slice(mdat), mdat + pad)
    const dv = new DataView(big.buffer), old = mdat + 8
    for (let i = 0; i + 4 < mdat; i++) if (dv.getUint32(i) === old) { dv.setUint32(i, old + pad); break }
    expect(await readPhotoFile(new Blob([big]))).toEqual(TRUTH)
  })
  it('a file that cannot be read says nothing', async () => {
    expect(await readPhotoFile({ slice: () => { throw new Error('gone') } } as unknown as Blob)).toEqual(EMPTY)
  })
})
