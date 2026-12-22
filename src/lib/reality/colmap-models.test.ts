import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import {
  CAMERA_MODELS, makeIntrinsics, parseCamerasBinary, parseCamerasText, parseImagesBinary,
  parseImagesText, parsePointsBinary, parsePointsText, writeColmapBinary, writeColmapText,
} from './colmap'
import type { ColmapModel } from './types'

// Regression: COLMAP 4.x writes camera model ids beyond the classic 0–10.
const fixture: ColmapModel = {
  cameras: CAMERA_MODELS.map(([name, n], i) =>
    makeIntrinsics(i + 1, name, 1600, 900, Array.from({ length: n }, (_, k) => (k === 0 ? 1184.04 : 0.5 + k)))),
  images: CAMERA_MODELS.map((_, i) => ({ id: i + 1, qvec: [1, 0, 0, 0] as [number, number, number, number], tvec: [i, 0, 0] as [number, number, number], cameraId: i + 1, name: `f_${i}.jpg` })),
  points: [{ id: 1, xyz: [1, 2, 3], rgb: [10, 20, 30], error: 0.25 }],
}

describe('COLMAP camera models (ids 0–18)', () => {
  it('covers every CameraModelId of COLMAP 4.x', () => {
    expect(CAMERA_MODELS.length).toBe(19)
    expect(CAMERA_MODELS[8][0]).toBe('SIMPLE_RADIAL_FISHEYE')
    expect(CAMERA_MODELS[10]).toEqual(['THIN_PRISM_FISHEYE', 12])
    expect(CAMERA_MODELS[11]).toEqual(['RAD_TAN_THIN_PRISM_FISHEYE', 16])
    expect(CAMERA_MODELS[18]).toEqual(['SKEWED_PINHOLE', 5])
  })
  it('binary and text parses of the same fixture agree for all models', () => {
    const b = writeColmapBinary(fixture)
    const t = writeColmapText(fixture)
    expect(parseCamerasBinary(b.cameras)).toEqual(parseCamerasText(t.cameras))
    expect(parseImagesBinary(b.images)).toEqual(parseImagesText(t.images))
    expect(parsePointsBinary(b.points)).toEqual(parsePointsText(t.points))
    expect(parseCamerasBinary(b.cameras).map((c) => c.model)).toEqual(CAMERA_MODELS.map(([n]) => n))
  })
  it('gives sane intrinsics for the spherical model', () => {
    const c = makeIntrinsics(1, 'EQUIRECTANGULAR', 4000, 2000, [4000, 2000])
    expect(c.cx).toBe(2000)
    expect(c.fx).toBeGreaterThan(0)
  })
  it('names the unsupported id', () => {
    const b = new DataView(new ArrayBuffer(32))
    b.setUint32(0, 1, true); b.setInt32(8, 1, true); b.setInt32(12, 99, true)
    expect(() => parseCamerasBinary(b.buffer)).toThrow(/99/)
  })
})

// Cross-check on a real COLMAP 4.2.1 reconstruction when present locally.
const SILOS = 'C:/data/reality-capture/pexels/silos/'
const ab = (p: string): ArrayBuffer => { const x = readFileSync(p); return x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) as ArrayBuffer }
describe.skipIf(!existsSync(SILOS + 'sparse/0/cameras.bin'))('COLMAP 4.2.1 silos bin vs txt', () => {
  it('parses identically', () => {
    const cb = parseCamerasBinary(ab(SILOS + 'sparse/0/cameras.bin'))
    const ct = parseCamerasText(readFileSync(SILOS + 'sparse_txt/cameras.txt', 'utf8'))
    expect(cb.map((c) => c.model)).toEqual(ct.map((c) => c.model))
    cb.forEach((c, i) => expect(c.fx).toBeCloseTo(ct[i].fx, 6))
    const ib = parseImagesBinary(ab(SILOS + 'sparse/0/images.bin'))
    const it2 = parseImagesText(readFileSync(SILOS + 'sparse_txt/images.txt', 'utf8'))
    expect(ib.length).toBe(it2.length)
    expect(parsePointsBinary(ab(SILOS + 'sparse/0/points3D.bin')).length).toBeGreaterThan(1000)
  }, 30000)
})
