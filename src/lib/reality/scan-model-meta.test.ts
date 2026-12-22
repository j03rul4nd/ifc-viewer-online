import { describe, expect, it } from 'vitest'
import {
  IDENTITY_MATRIX, formatScanModelFit, mul4, parseScanModelMeta, revealCutHeight, scanModelLocalMatrix,
  scanModelOpacity, SEE_THROUGH_OPACITY, splitScanModelDrop, translation4,
} from './scan-model-meta'
import { buildTemplate, modelTracks, MODEL_SEE_THROUGH } from '../cinematic/templates'
import { valueAt, LAYER_ROLES, type LayerRole } from '../cinematic/tracks'

const f = (name: string) => ({ name })
const bounds = { center: { x: 0, y: 0, z: 0 }, size: { x: 10, y: 4, z: 10 } }

describe('parseScanModelMeta', () => {
  it('accepts a colmap sidecar and defaults toScan to identity', () => {
    const m = parseScanModelMeta({ kind: 'scan-model', version: 1, frame: 'colmap', rms: 0.087, rmsRelative: 0.008 })
    expect(m?.frame).toBe('colmap')
    expect(m?.toScan).toEqual(IDENTITY_MATRIX)
    expect(m?.rmsRelative).toBe(0.008)
  })
  it('rejects other JSON, bad matrices and a missing RMS', () => {
    expect(parseScanModelMeta({ kind: 'scene', version: 1 })).toBeNull()
    expect(parseScanModelMeta({ kind: 'scan-model', version: 1, frame: 'colmap', rms: 1, toScan: [1, 2] })).toBeNull()
    expect(parseScanModelMeta({ kind: 'scan-model', version: 1, frame: 'mesh', rms: 1 })).toBeNull()
    expect(parseScanModelMeta({ kind: 'scan-model', version: 1, frame: 'colmap' })).toBeNull()
    expect(parseScanModelMeta(null)).toBeNull()
  })
})

describe('splitScanModelDrop', () => {
  it('pairs model.glb with model.json and leaves the scan files', () => {
    const files = [f('splat.sog'), f('model.glb'), f('model.json'), f('cameras.txt')]
    const r = splitScanModelDrop(files)
    expect(r.pair?.glb.name).toBe('model.glb')
    expect(r.pair?.meta.name).toBe('model.json')
    expect(r.rest.map((x) => x.name)).toEqual(['splat.sog', 'cameras.txt'])
  })
  it('leaves a lone GLB (a normal mesh) and a scene file alone', () => {
    expect(splitScanModelDrop([f('house.glb')]).pair).toBeNull()
    expect(splitScanModelDrop([f('a.glb'), f('a.scene.json')]).pair).toBeNull()
  })
})

describe('placement', () => {
  it('composes column-major matrices', () => {
    const m = mul4(translation4(1, 2, 3), translation4(10, 20, 30))
    expect(m.slice(12, 15)).toEqual([11, 22, 33])
  })
  it('keeps colmap models as authored and shifts point-cloud models by the source origin', () => {
    const toScan = translation4(823252, 6317706, 0)
    expect(scanModelLocalMatrix({ frame: 'colmap', toScan })).toEqual(toScan)
    const local = scanModelLocalMatrix({ frame: 'pointcloud', toScan }, { x: 823250, y: 6317700, z: 20 })
    expect(local.slice(12, 15)).toEqual([2, 6, -20])
  })
})

describe('inspector state', () => {
  it('formats the fit in metres or as a share of the model', () => {
    expect(formatScanModelFit({ rms: 0.702, units: 'm' })).toBe('0.70 m')
    expect(formatScanModelFit({ rms: 0.087, rmsRelative: 0.008, units: 'scan' })).toBe('0.8 %')
  })
  it('maps show / see-through to an opacity', () => {
    expect(scanModelOpacity(false, true)).toBe(0)
    expect(scanModelOpacity(true, false)).toBe(1)
    expect(scanModelOpacity(true, true)).toBe(SEE_THROUGH_OPACITY)
  })
  it('reveals from the base up and drops the cut at the end', () => {
    expect(revealCutHeight(0, 10, 0)).toBe(0)
    expect(revealCutHeight(0, 10, 0.5)).toBe(5)
    expect(revealCutHeight(0, 10, 1)).toBe(Number.POSITIVE_INFINITY)
  })
})

describe('model role in templates', () => {
  const roles = (...r: LayerRole[]) => new Set<LayerRole>(r)
  it('is a known role', () => expect(LAYER_ROLES).toContain('model'))
  it('droneReveal: the model builds up after the splat and ends see-through on an orbit', () => {
    const D = 16
    const seq = buildTemplate('droneReveal', { duration: D, bounds, roles: roles('frustums', 'points', 'splat', 'model') })
    const op = seq.tracks.find((t) => t.role === 'model' && t.channel === 'opacity')!
    const rv = seq.tracks.find((t) => t.role === 'model' && t.channel === 'reveal')!
    const splat = seq.tracks.find((t) => t.role === 'splat' && t.channel === 'opacity')!
    expect(valueAt(op.keys, 0.5 * D)).toBe(0)
    expect(valueAt(splat.keys, 0.7 * D)).toBe(1)
    expect(valueAt(op.keys, 0.85 * D)).toBe(1)
    expect(valueAt(rv.keys, 0.84 * D)).toBe(1)
    expect(valueAt(op.keys, D)).toBeCloseTo(MODEL_SEE_THROUGH)
    expect(seq.shots[seq.shots.length - 1].type).toBe('orbit')
    // No island at the end: the vignette stays wide.
    const vig = seq.vignette ?? []
    expect(vig[vig.length - 1].v).toBeGreaterThan(1)
  })
  it('droneReveal without a model keeps the island ending', () => {
    const seq = buildTemplate('droneReveal', { duration: 16, bounds, roles: roles('frustums', 'points') })
    expect(seq.tracks.some((t) => t.role === 'model')).toBe(false)
    expect(seq.shots[seq.shots.length - 1].type).toBe('pullBack')
  })
  it('bimOverlay: the model lands on the scan in the first half', () => {
    const D = 10
    const seq = buildTemplate('bimOverlay', { duration: D, bounds, roles: roles('splat', 'model') })
    const op = seq.tracks.find((t) => t.role === 'model' && t.channel === 'opacity')!
    expect(valueAt(op.keys, 0.3 * D)).toBe(0)
    expect(valueAt(op.keys, 0.7 * D)).toBe(1)
  })
  it('a model alone (no scan) gets no model tracks', () => {
    expect(buildTemplate('bimOverlay', { duration: 10, bounds, roles: roles('model') }).tracks.some((t) => t.role === 'model')).toBe(false)
  })
  it('modelTracks holds opaque before the last beat', () => {
    const [rv, op] = modelTracks(4, 6, 10)
    expect(rv.channel).toBe('reveal')
    expect(valueAt(op.keys, 8)).toBe(1)
  })
})
