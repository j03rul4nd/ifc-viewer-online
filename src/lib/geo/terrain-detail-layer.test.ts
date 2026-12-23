import { afterEach, describe, expect, it, vi } from 'vitest'
import type * as THREE from 'three'

// The painter answers at once with a picture that only knows whether it was closed.
const painted: Array<{ close: ReturnType<typeof vi.fn> }> = []
vi.mock('./basemap/paint-pool', () => ({
  canPaintOffThread: () => true,
  createPaintPool: () => ({
    paint: async () => {
      const bitmap = { width: 2048, height: 2048, close: vi.fn() }
      painted.push(bitmap)
      return { type: 'painted', id: 1, bitmap, points: [] }
    },
    dispose: () => {},
  }),
}))
const { createTerrainDetailLayer } = await import('./terrain-detail-layer')

const patch = { minNx: 0, maxNx: 1e-4, minNy: 0, maxNy: 1e-4 }
const view = { focusNx: 5e-5, focusNy: 5e-5, texelN: 1e-9, dpr: 1 }

async function setup() {
  const layer = createTerrainDetailLayer({ patch, baseTexelN: () => 1e-7, anisotropy: 1, constrained: false, orthoLevelCap: 0 })
  layer.setSource({ template: 't/{z}/{x}/{y}', styleId: 'light', language: 'en' } as never)
  layer.update(view, 0)
  await vi.waitFor(() => expect(painted.length).toBeGreaterThan(0))
  await Promise.resolve(); await Promise.resolve()
  const rows: Array<[number, number, boolean]> = []
  const renderer = {
    copyTextureToTexture: (_from: THREE.Texture, to: THREE.Texture, r: THREE.Box2) => { rows.push([r.min.y, r.max.y, to.generateMipmaps]) },
  } as never
  return { layer, rows, renderer }
}

describe('terrain-detail-layer: sending a square to the GPU', () => {
  afterEach(() => { painted.length = 0 })

  it('sends one strip per drawn frame and shows the square once it is whole', async () => {
    const { layer, rows, renderer } = await setup()
    for (let i = 0; i < 7; i++) layer.upload(renderer)
    expect(rows.map((r) => r[0])).toEqual([0, 256, 512, 768, 1024, 1280, 1536])
    expect(layer.debug().painted).toBe(0)
    layer.upload(renderer)
    expect(rows[7]).toEqual([1792, 2048, true])
    // The smaller copies come from the whole picture, not from each strip.
    expect(rows.slice(1, 7).every((r) => !r[2])).toBe(true)
    expect(layer.debug().painted).toBe(1)
    layer.dispose()
  })

  it('drops a square the view has left before it is whole', async () => {
    const { layer, renderer } = await setup()
    layer.upload(renderer)
    const waiting = painted[0]
    layer.update(null, 16)
    expect(waiting.close).toHaveBeenCalled()
    expect(layer.debug().inFlight).toBe(0)
    layer.dispose()
  })
})
