import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import * as THREE from 'three'
import { RealityLayerRows } from './SceneGroupTree'
import { importRealityCapture, removeRealityLayer, setRealityLayerVisible, realityLayersVersion } from '../lib/reality/import'

describe('scene tree: reality captures', () => {
  it('lists captures, toggles visibility and removes', async () => {
    expect(renderToStaticMarkup(<RealityLayerRows />)).toBe('')
    const res = await importRealityCapture([
      new File(['1 PINHOLE 640 480 500 500 320 240\n'], 'cameras.txt'),
      new File(['1 1 0 0 0 0 0 0 1 a.jpg\n\n'], 'images.txt'),
    ], { scene: new THREE.Scene(), requestRender() {} })
    const layer = res.layers[0]
    expect(renderToStaticMarkup(<RealityLayerRows />)).toContain('scene-reality-row')
    const v = realityLayersVersion()
    setRealityLayerVisible(layer, false)
    expect(layer.object.visible).toBe(false)
    expect(realityLayersVersion()).toBeGreaterThan(v)
    removeRealityLayer(layer)
    expect(renderToStaticMarkup(<RealityLayerRows />)).toBe('')
  })
})
