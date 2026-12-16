import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { modelRegistry } from './model-registry'
import { dataUrlToBlob, shouldThumbnail } from './model-thumbnail'
import { orbitPosition, parseCaptureRequest } from './embed-capture'

const entry = (modelId: string) => ({ modelId, fileName: `${modelId}.ifc`, ifcBuffer: new ArrayBuffer(0), opfsCacheKey: '', expressIDToType: new Map<number, string>(), loadedAt: Date.now() })

describe('registry thumbnails', () => {
  let revoke: ReturnType<typeof vi.fn>
  beforeEach(() => {
    modelRegistry.clear()
    revoke = vi.fn()
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { revokeObjectURL: revoke, createObjectURL: () => 'blob:x' }))
  })
  afterEach(() => { modelRegistry.clear(); vi.unstubAllGlobals() })

  it('sets a thumbnail, revokes the old one on replace and on unregister', () => {
    modelRegistry.register(entry('m1'))
    const seen = vi.fn()
    const off = modelRegistry.subscribe(seen)
    modelRegistry.setThumbnail('m1', 'blob:1')
    expect(modelRegistry.get('m1')?.thumbnailUrl).toBe('blob:1')
    modelRegistry.setThumbnail('m1', 'blob:2')
    expect(revoke).toHaveBeenCalledWith('blob:1')
    modelRegistry.unregister('m1')
    expect(revoke).toHaveBeenCalledWith('blob:2')
    expect(seen).toHaveBeenCalledTimes(3)
    off()
  })
  it('revokes a thumbnail for a model that is not registered, and all on clear', () => {
    modelRegistry.setThumbnail('gone', 'blob:g')
    expect(revoke).toHaveBeenCalledWith('blob:g')
    modelRegistry.register(entry('a')); modelRegistry.register(entry('b'))
    modelRegistry.setThumbnail('a', 'blob:a'); modelRegistry.setThumbnail('b', 'blob:b')
    const v = modelRegistry.version()
    modelRegistry.clear()
    expect(revoke).toHaveBeenCalledWith('blob:a')
    expect(revoke).toHaveBeenCalledWith('blob:b')
    expect(modelRegistry.version()).toBeGreaterThan(v)
  })
})

describe('thumbnail limits', () => {
  it('skips big models and low-memory devices', () => {
    expect(shouldThumbnail(10e6)).toBe(true)
    expect(shouldThumbnail(151 * 1024 * 1024)).toBe(false)
    expect(shouldThumbnail(10e6, 4)).toBe(false)
    expect(shouldThumbnail(10e6, 8)).toBe(true)
  })
  it('decodes a data URL', async () => {
    const b = dataUrlToBlob('data:image/webp;base64,' + btoa('abc'))!
    expect(b.type).toBe('image/webp')
    expect(await b.text()).toBe('abc')
    expect(dataUrlToBlob('nope')).toBeNull()
  })
})

describe('embed capture helpers', () => {
  it('orbits around the target on the vertical axis, keeping height and distance', () => {
    const t = { x: 1, y: 0, z: 1 }, s = { x: 11, y: 5, z: 1 }
    const q = orbitPosition(s, t, Math.PI / 2)
    expect(q.y).toBe(5)
    expect(q.x).toBeCloseTo(1); expect(q.z).toBeCloseTo(11)
    const full = orbitPosition(s, t, Math.PI * 2)
    expect(full.x).toBeCloseTo(11); expect(full.z).toBeCloseTo(1)
  })
  it('parses capture options with clamps and a still-only fallback', () => {
    expect(parseCaptureRequest({})).toEqual({ cover: true, clip: false })
    expect(parseCaptureRequest({ clip: { seconds: 99, size: 480, fps: 'x' } })).toEqual({ cover: true, clip: { seconds: 10, size: 480, fps: 24 } })
  })
})
