import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { readExifGps, segmentSky, parsePeaksGeoJson, parseOverpassPeaks, labelPeaks, bearingDistance } from './photo-peaks'

function jpegWithGps(): Uint8Array {
  const t: number[] = []
  const w16 = (v: number): void => { t.push(v & 255, v >> 8) }
  const w32 = (v: number): void => { t.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, v >>> 24) }
  t.push(0x49, 0x49); w16(42); w32(8)
  w16(1); w16(0x8825); w16(4); w32(1); w32(26); w32(0)
  const n = 5, dataStart = 26 + 2 + n * 12 + 4
  w16(n)
  w16(1); w16(2); w32(2); t.push(78, 0, 0, 0)
  w16(2); w16(5); w32(3); w32(dataStart)
  w16(3); w16(2); w32(2); t.push(69, 0, 0, 0)
  w16(4); w16(5); w32(3); w32(dataStart + 24)
  w16(0x11); w16(5); w32(1); w32(dataStart + 48)
  w32(0)
  for (const [a, b] of [[42, 1], [33, 1], [0, 1], [1, 1], [42, 1], [36, 1], [135, 1]]) { w32(a); w32(b) }
  const app = [0x45, 0x78, 0x69, 0x66, 0, 0, ...t]
  const len = app.length + 2
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 255, ...app, 0xff, 0xd9])
}

describe('readExifGps', () => {
  it('reads lat/lon/heading from a JPEG APP1', () => {
    const r = readExifGps(jpegWithGps())
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.gps.lat).toBeCloseTo(42.55, 5)
      expect(r.gps.lon).toBeCloseTo(1.71, 5)
      expect(r.gps.headingDeg).toBe(135)
    }
  })
  it('reads the place of an iPhone photo, and says when it is not a photo', () => {
    const heic = readExifGps(new Uint8Array(readFileSync('src/lib/photos/fixtures/turned.heic')))
    expect(heic).toMatchObject({ ok: true, gps: { lat: expect.closeTo(41.4036, 4), lon: expect.closeTo(2.1744, 4) } })
    expect(readExifGps(new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 104, 101, 105, 99]))).toEqual({ ok: false, reason: 'no-gps' })
    expect(readExifGps(new Uint8Array([1, 2, 3, 4]))).toEqual({ ok: false, reason: 'not-photo' })
  })
})

describe('segmentSky', () => {
  it('finds the ridge row per column', () => {
    const w = 20, h = 30, px = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      px.set(y < 10 + (x % 5) ? [120, 170, 230, 255] : [60, 55, 50, 255], (y * w + x) * 4)
    }
    const rows = segmentSky(px, w, h)
    for (const x of [6, 10, 13]) expect(Math.abs(rows[x] - (10 + (x % 5)))).toBeLessThanOrEqual(2)
  })
})

describe('peaks', () => {
  it('parses GeoJSON and Overpass', () => {
    expect(parsePeaksGeoJson({ features: [{ geometry: { type: 'Point', coordinates: [1.6, 42.5] }, properties: { name: 'Pic', ele: '2900' } }] })).toHaveLength(1)
    expect(parseOverpassPeaks({ elements: [{ lat: 42.5, lon: 1.6, tags: { name: 'A', ele: 'x' } }, { lat: 1, lon: 1, tags: { name: 'B', ele: '2500' } }] })).toHaveLength(1)
  })
  it('labels a visible peak in frame with distance, hides an occluded one', () => {
    const obs = { lat: 42.5, lon: 1.6, eleM: 2000 }
    const peak = { name: 'North', lat: 42.59, lon: 1.6, eleM: 2800 }
    const pose = { yawDeg: 0, pitchDeg: 0, rollDeg: 0, hfovDeg: 60 }
    const labels = labelPeaks([peak], obs, { stepDeg: 1, elevDeg: new Float32Array(360) }, pose, 800, 600)
    expect(labels).toHaveLength(1)
    expect(labels[0].x).toBeCloseTo(400, 0)
    expect(labels[0].distanceM).toBeCloseTo(bearingDistance(42.5, 1.6, 42.59, 1.6).distanceM)
    expect(labelPeaks([peak], obs, { stepDeg: 1, elevDeg: new Float32Array(360).fill(20) }, pose, 800, 600)).toHaveLength(0)
  })
})
