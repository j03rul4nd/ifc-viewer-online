import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { parseSplatGeoref, splatSceneMatrix, anchorFromSplatGeoref } from './splat-transform'
import { parsePlyHeader, spzSplatCount, checkSplatBudget, MAX_SPLATS_LOW_MEMORY, isSplatExtension } from './splat-format'
import { splitSplatDrop, georefFor } from './splat-drop'

const E = 390000, N = 4710000, H = 2100
const base = { epsg: 25831, originENU: [E, N, H], provenance: 'test' }

describe('parseSplatGeoref', () => {
  it('accepts flat row-major, nested rows and missing matrix', () => {
    const flat = parseSplatGeoref({ ...base, matrix4x4: [2, 0, 0, 1, 0, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1] })
    expect(flat.ok && flat.value.epsg).toBe('EPSG:25831')
    const nested = parseSplatGeoref({ ...base, matrix4x4: [[2, 0, 0, 1], [0, 2, 0, 0], [0, 0, 2, 0], [0, 0, 0, 1]] })
    expect(nested.ok && nested.value.matrixRowMajor).toEqual(flat.ok && flat.value.matrixRowMajor)
    expect(parseSplatGeoref(base).ok).toBe(true)
  })
  it('rejects bad input', () => {
    expect(parseSplatGeoref(null).ok).toBe(false)
    expect(parseSplatGeoref({ ...base, epsg: undefined }).ok).toBe(false)
    expect(parseSplatGeoref({ ...base, originENU: [1, 2] }).ok).toBe(false)
    expect(parseSplatGeoref({ ...base, matrix4x4: [1, 2, 3] }).ok).toBe(false)
    expect(parseSplatGeoref({ ...base, matrix4x4: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1] }).ok).toBe(false)
  })
})

describe('splatSceneMatrix', () => {
  const g = parseSplatGeoref({ ...base, matrix4x4: [1, 0, 0, 5, 0, 1, 0, 7, 0, 0, 1, 3, 0, 0, 0, 1] })
  if (!g.ok) throw new Error('fixture')
  const anchor = anchorFromSplatGeoref(g.value, 'a')!
  it('own anchor: origin at scene 0, ENU → x east, y up, z −north', () => {
    expect(anchor).not.toBeNull()
    const { matrix, anchored } = splatSceneMatrix(g.value, anchor)
    expect(anchored).toBe(true)
    const p = new THREE.Vector3(0, 0, 0).applyMatrix4(matrix)
    expect(p.y).toBeCloseTo(3, 6)
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(Math.hypot(5, 7), 6)
    expect(p.x).toBeGreaterThan(0)
    expect(p.z).toBeLessThan(0)
    const up = new THREE.Vector3(0, 0, 10).applyMatrix4(matrix)
    expect(up.y - p.y).toBeCloseTo(10, 6)
  })
  it('origin shifts with a neighbouring anchor in the same grid', () => {
    const other = { ...anchor, scene: { x: 100, y: 0, z: 0 }, grid: { code: 'EPSG:25831', e: E - 50, n: N }, elevationM: H - 10 }
    const p = new THREE.Vector3(0, 0, 0).applyMatrix4(splatSceneMatrix(g.value, other).matrix)
    expect(p.x).toBeCloseTo(155, 0)
    expect(p.y).toBeCloseTo(13, 6)
  })
})

describe('splat-format', () => {
  const enc = (s: string) => new TextEncoder().encode(s)
  it('parses splat PLY header vs plain cloud', () => {
    const h = parsePlyHeader(enc('ply\nformat binary_little_endian 1.0\nelement vertex 42\nproperty float x\nproperty float f_dc_0\nproperty float opacity\nproperty float scale_0\nproperty float rot_0\nend_header\n'))
    expect(h).toEqual(expect.objectContaining({ vertexCount: 42, isSplat: true }))
    expect(parsePlyHeader(enc('ply\nelement vertex 3\nproperty float x\nend_header\n'))?.isSplat).toBe(false)
    expect(parsePlyHeader(enc('nope'))).toBeNull()
  })
  it('reads SPZ count', () => {
    const b = new Uint8Array(16); b.set([0x4e, 0x47, 0x53, 0x50]); new DataView(b.buffer).setUint32(8, 1234, true)
    expect(spzSplatCount(b)).toBe(1234)
    expect(spzSplatCount(new Uint8Array(16))).toBeNull()
  })
  it('budget refuses only on low memory above the cap', () => {
    expect(checkSplatBudget(MAX_SPLATS_LOW_MEMORY + 1, true).ok).toBe(false)
    expect(checkSplatBudget(MAX_SPLATS_LOW_MEMORY + 1, false).ok).toBe(true)
    expect(checkSplatBudget(null, true).ok).toBe(true)
    expect(isSplatExtension('a.SPZ')).toBe(true)
  })
  it('splits a drop and pairs sidecars', () => {
    const f = (n: string) => new File(['x'], n)
    const s = splitSplatDrop([f('a.spz'), f('b.ply'), f('a.georef.json'), f('m.ifc')])
    expect([s.splats.length, s.plys.length, s.georefs.length, s.rest.length]).toEqual([1, 1, 1, 1])
    expect(georefFor('a.spz', s.georefs)?.name).toBe('a.georef.json')
  })
})
