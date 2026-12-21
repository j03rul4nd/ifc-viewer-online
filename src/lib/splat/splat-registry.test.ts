import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as THREE from 'three'
import {
  registerSplatLayer, listSplatLayers, setSplatOpacity, setSplatRevealProgress, getSplatLayer, setSplatVisible, setSplatTransform, removeSplatLayer, removeAllSplatLayers,
} from './splat-registry'
import type { SplatLayerHandle } from './splat-layer'

function fakeHandle(name = 'site.spz', base?: THREE.Matrix4): SplatLayerHandle & { disposed: number; opacity: number; reveal: number } {
  const object = new THREE.Object3D()
  if (base) { object.matrixAutoUpdate = false; object.matrix.copy(base) }
  const h = { name, count: 42, anchored: !!base, georef: null, object, disposed: 0, opacity: 1, reveal: 1,
    setOpacity(v: number) { h.opacity = v }, setRevealProgress(v: number) { h.reveal = v }, dispose() { h.disposed++ } }
  return h
}

describe('splat layer lifecycle', () => {
  beforeEach(() => removeAllSplatLayers())

  it('registers, lists and finds a layer', () => {
    const h = fakeHandle()
    const id = registerSplatLayer(h)
    expect(listSplatLayers()).toEqual([expect.objectContaining({ id, name: 'site.spz', count: 42, visible: true })])
    expect(getSplatLayer(id)).toBe(h)
  })

  it('toggles visibility on the object and in the store, and asks for a frame', () => {
    const render = vi.fn()
    const h = fakeHandle()
    const id = registerSplatLayer(h, render)
    expect(setSplatVisible(id, false)).toBe(true)
    expect(h.object.visible).toBe(false)
    expect(listSplatLayers()[0].visible).toBe(false)
    expect(render).toHaveBeenCalled()
    expect(setSplatVisible('nope', true)).toBe(false)
  })

  it('applies the user transform on top of the georef matrix and stores it', () => {
    const base = new THREE.Matrix4().makeTranslation(100, 0, 0)
    const h = fakeHandle('geo.spz', base)
    const id = registerSplatLayer(h)
    expect(setSplatTransform(id, { position: [1, 2, 3], scale: 2 })).toBe(true)
    const p = new THREE.Vector3().setFromMatrixPosition(h.object.matrix)
    expect(p.toArray()).toEqual([201, 2, 3])
    expect(listSplatLayers()[0].transform).toEqual({ position: [1, 2, 3], rotation: [0, 0, 0], scale: 2 })
    // A second patch keeps the earlier fields.
    setSplatTransform(id, { rotation: [0, Math.PI / 2, 0] })
    expect(listSplatLayers()[0].transform.position).toEqual([1, 2, 3])
    expect(listSplatLayers()[0].transform.scale).toBe(2)
  })

  it('forwards clamped opacity and reveal to the layer', () => {
    const h = fakeHandle()
    const id = registerSplatLayer(h)
    expect(setSplatOpacity(id, 1.7)).toBe(true)
    expect(h.opacity).toBe(1)
    setSplatRevealProgress(id, 0.25)
    expect(h.reveal).toBe(0.25)
    setSplatRevealProgress(id, -3)
    expect(listSplatLayers()[0]).toMatchObject({ opacity: 1, reveal: 0 })
    expect(setSplatOpacity('nope', 0.5)).toBe(false)
  })

  it('rejects invalid transforms', () => {
    const id = registerSplatLayer(fakeHandle())
    expect(setSplatTransform(id, { scale: 0 })).toBe(false)
    expect(setSplatTransform(id, { position: [NaN, 0, 0] })).toBe(false)
    expect(listSplatLayers()[0].transform.scale).toBe(1)
  })

  it('removing disposes exactly once and drops the row', () => {
    const a = fakeHandle('a.spz')
    const b = fakeHandle('b.spz')
    const ida = registerSplatLayer(a)
    registerSplatLayer(b)
    expect(removeSplatLayer(ida)).toBe(true)
    expect(removeSplatLayer(ida)).toBe(false)
    expect(a.disposed).toBe(1)
    expect(listSplatLayers().map((l) => l.name)).toEqual(['b.spz'])
    removeAllSplatLayers()
    expect(b.disposed).toBe(1)
    expect(listSplatLayers()).toEqual([])
  })
})
