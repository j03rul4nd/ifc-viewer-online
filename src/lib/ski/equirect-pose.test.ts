import { describe, it, expect } from 'vitest'
import { sphereYaw, sphereCentreDir, headingToSceneDir, parseGPano, resolveHeading, readJpegGps, pinScenePosition, looksEquirect } from './equirect-pose'
import { equirectTextureWidth } from './equirect-pin'
import type { SceneAnchor } from '../geo/scene-anchor'

/** Minimal JPEG with an APP1 Exif segment holding a GPS IFD (little-endian TIFF). */
function jpegWithGps(lat: number[], lon: number[], alt: number): Uint8Array {
  const b = new Uint8Array(220)
  const dv = new DataView(b.buffer)
  const t = 12
  b.set([0xff, 0xd8, 0xff, 0xe1, 0, 200, 0x45, 0x78, 0x69, 0x66, 0, 0], 0)
  b.set([0x49, 0x49, 42, 0], t)
  dv.setUint32(t + 4, 8, true)
  dv.setUint16(t + 8, 1, true)
  dv.setUint16(t + 10, 0x8825, true); dv.setUint16(t + 12, 4, true); dv.setUint32(t + 14, 1, true); dv.setUint32(t + 18, 26, true)
  const g = 26
  dv.setUint16(t + g, 5, true)
  const ent = (i: number, tag: number, type: number, count: number, v: number) => {
    const e = t + g + 2 + i * 12
    dv.setUint16(e, tag, true); dv.setUint16(e + 2, type, true); dv.setUint32(e + 4, count, true); dv.setUint32(e + 8, v, true)
  }
  const data = g + 2 + 5 * 12 + 4
  ent(0, 1, 2, 2, 'N'.charCodeAt(0)); ent(1, 2, 5, 3, data); ent(2, 3, 2, 2, 'E'.charCodeAt(0)); ent(3, 4, 5, 3, data + 24); ent(4, 6, 5, 1, data + 48)
  const rat = (o: number, v: number) => { dv.setUint32(t + o, Math.round(v * 100), true); dv.setUint32(t + o + 4, 100, true) }
  lat.forEach((v, k) => rat(data + 8 * k, v))
  lon.forEach((v, k) => rat(data + 24 + 8 * k, v))
  rat(data + 48, alt)
  return b
}

const anchor: SceneAnchor = { lat: 42.55, lon: 1.7, elevationM: 2000, scene: { x: 0, y: 0, z: 0 }, rotationDeg: 0, grid: null, source: 'manual', label: 't' }

describe('equirect pose', () => {
  it('yaw puts the image centre on the heading (any anchor rotation)', () => {
    for (const rot of [0, 17, -40]) for (const h of [0, 90, 135, 270]) {
      const d = sphereCentreDir(sphereYaw(h, rot)), w = headingToSceneDir(h, rot)
      expect(d.x).toBeCloseTo(w.x, 9); expect(d.z).toBeCloseTo(w.z, 9)
    }
    expect(headingToSceneDir(0, 0).z).toBeCloseTo(-1)
    expect(headingToSceneDir(90, 0).x).toBeCloseTo(1)
  })
  it('user offset rotates clockwise', () => {
    expect(sphereYaw(10, 0, 80)).toBeCloseTo(sphereYaw(90, 0), 9)
  })
  it('parses GPano and resolves heading', () => {
    const g = parseGPano('<x:xmpmeta><rdf:Description GPano:PoseHeadingDegrees="-30" GPano:ProjectionType="equirectangular"/></x:xmpmeta>')
    expect(g.projection).toBe('equirectangular')
    expect(resolveHeading(g, null)).toEqual({ headingDeg: 330, fromMetadata: true })
    expect(resolveHeading(null, null).fromMetadata).toBe(false)
  })
  it('reads EXIF GPS and pins it in the scene', () => {
    const gps = readJpegGps(jpegWithGps([42, 33, 0], [1, 42, 0], 2100))!
    expect(gps).not.toBeNull()
    expect(gps.lat).toBeCloseTo(42.55, 6); expect(gps.lon).toBeCloseTo(1.7, 6); expect(gps.altM).toBeCloseTo(2100)
    const p = pinScenePosition(anchor, gps)
    expect(p.x).toBeCloseTo(0, 3); expect(p.z).toBeCloseTo(0, 3); expect(p.y).toBeCloseTo(100)
    expect(readJpegGps(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBeNull()
  })
  it('caps texture size', () => {
    expect(equirectTextureWidth(11904, 16384, true)).toBe(4096)
    expect(equirectTextureWidth(11904, 16384, false)).toBe(8192)
    expect(equirectTextureWidth(2000, 4096, false)).toBe(2000)
    expect(looksEquirect(8000, 4000)).toBe(true)
  })
})
