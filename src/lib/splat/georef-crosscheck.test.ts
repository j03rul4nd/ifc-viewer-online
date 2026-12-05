// Cross-check: georef.json as WRITTEN by scripts/ski/georef.py (fixture produced
// by running it: --scale 2 --quat 90° about Up --translate 10 20 30) is READ by
// splat-transform.ts with the same row-major convention. The Python side
// regenerates the same file in scripts/ski/tests/test_georef_crosscheck.py.

import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import sample from './__fixtures__/georef-from-py.json'
import { anchorFromSplatGeoref, parseSplatGeoref, splatSceneMatrix } from './splat-transform'

describe('georef.json written by georef.py', () => {
  it('parses with the translation in the last column (row-major)', () => {
    const g = parseSplatGeoref(sample)
    expect(g.ok).toBe(true)
    if (!g.ok) return
    expect(g.value.epsg).toBe('EPSG:25831')
    const m = g.value.matrixRowMajor
    expect([m[3], m[7], m[11]]).toEqual([10, 20, 30])
    expect(m.slice(12)).toEqual([0, 0, 0, 1])
  })

  it('keeps the object provenance georef.py writes, with a one-line summary', () => {
    const g = parseSplatGeoref(sample)
    if (!g.ok) throw new Error(g.error)
    expect(g.value.provenance).toContain('model_aligner')
    expect(g.value.provenance).toContain('Insta360 X4')
    expect(g.value.provenanceDetail?.gpsSource).toBe('test')
    const s = parseSplatGeoref({ ...sample, provenance: 'manual' })
    expect(s.ok && s.value.provenance).toBe('manual')
    expect(s.ok && s.value.provenanceDetail).toBeUndefined()
  })

  it('maps a splat-local point to the same ENU point georef.apply() gives', () => {
    const g = parseSplatGeoref(sample)
    if (!g.ok) throw new Error(g.error)
    const local = new THREE.Matrix4().set(...(g.value.matrixRowMajor as Parameters<THREE.Matrix4['set']>))
    // georef.apply(m, (1, 0, 0)) = (10, 22, 30): scale 2, 90° about Up, + translate.
    const p = new THREE.Vector3(1, 0, 0).applyMatrix4(local)
    expect(p.x).toBeCloseTo(10, 9)
    expect(p.y).toBeCloseTo(22, 9)
    expect(p.z).toBeCloseTo(30, 9)
  })

  it('lands the local frame ENU on scene axes (x east, y up, z −north)', () => {
    const g = parseSplatGeoref(sample)
    if (!g.ok) throw new Error(g.error)
    const anchor = anchorFromSplatGeoref(g.value, 'sample')
    expect(anchor).not.toBeNull()
    const { matrix, anchored } = splatSceneMatrix(g.value, anchor!)
    expect(anchored).toBe(true)
    const p = new THREE.Vector3(1, 0, 0).applyMatrix4(matrix)
    // ENU (10, 22, 30) → scene (10, 30, −22); the origin's grid convergence is a small yaw.
    expect(p.y).toBeCloseTo(30, 6)
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(Math.hypot(10, 22), 6)
    expect(p.z).toBeLessThan(0)
  })
})
