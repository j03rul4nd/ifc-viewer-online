import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseOsmFeatures } from './osm-features'
import { buildLinearLayer, buildLinearLayerSliced } from './osm-scene'
import { runSliced } from './render-scheduler'
import { runToEnd } from './steps'
import { streetSurfaceSteps, type StreetSurfaceInput, type StreetSurfaces } from './street-surface'
import { packInput, packSurfaces, unpackInput, unpackSurfaces, type Packed } from './street-surface-wire'
import sites from './__fixtures__/city/streets.json'
import * as THREE from 'three'

const site = sites.dualCarriageway
const features = parseOsmFeatures({ elements: site.elements } as Parameters<typeof parseOsmFeatures>[0])
const opts = { anchorLat: site.lat, anchorLon: site.lon, quality: 'detailed' as const }

/** What the road layer of a real place asks to be joined, and the answer. */
const asked: { input: StreetSurfaceInput; surfaces: StreetSurfaces }[] = []
const layer = buildLinearLayer(features, 'road', {
  ...opts,
  joinStreets: function* (input) {
    const surfaces = yield* streetSurfaceSteps(input)
    asked.push({ input, surfaces })
    return surfaces
  },
})

const numbers = (o: THREE.Object3D): number[][] => {
  const out: number[][] = []
  o.traverse((m) => {
    const g = (m as THREE.Mesh).geometry
    if (g) out.push(Array.from(g.getAttribute('position').array))
  })
  return out
}

describe('street surfaces, to a worker and back', () => {
  it('has a real place to pack', () => {
    expect(asked[0].input.spans.length).toBeGreaterThan(3)
    expect(asked[0].surfaces.kerbs.length).toBeGreaterThan(0)
  })

  it('loses nothing either way, to the last bit', () => {
    const { input, surfaces } = asked[0]
    const there = runToEnd(unpackInput(structuredClone(runToEnd(packInput(input)))))
    const again = runToEnd(streetSurfaceSteps(there))
    const back = runToEnd(unpackSurfaces(structuredClone(runToEnd(packSurfaces(again)))))
    const plain = (s: StreetSurfaces): unknown => ({ ...s, asphalt: [...s.asphalt].map(([id, r]) => [id, r.map((p) => p.map((q) => [q.X, q.Y]))]), onCarriageway: null })
    expect(plain(back)).toEqual(plain(surfaces))
    for (const s of input.spans.slice(0, 50)) {
      const p = s.centre[0]
      expect(back.onCarriageway(p.x, p.y)).toBe(surfaces.onCarriageway(p.x, p.y))
    }
  })
})

describe('the runner', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

  const withWorker = async (reply: (w: { onmessage?: (e: unknown) => void; onerror?: () => void }, m: { id: number; input: Packed }) => void): Promise<number[][]> => {
    vi.stubGlobal('Worker', class {
      onmessage?: (e: unknown) => void
      onerror?: () => void
      terminate(): void { /* nothing to free */ }
      postMessage(m: { id: number; input: Packed }): void { setTimeout(() => reply(this, structuredClone(m)), 0) }
    })
    const { streetSurfacesElsewhere } = await import('./street-surface-runner')
    const built = await buildLinearLayerSliced(features, 'road', { ...opts, joinStreets: streetSurfacesElsewhere })
    return numbers(built!.object)
  }

  it('builds the same layer through a worker', async () => {
    const got = await withWorker((w, { id, input }) => w.onmessage?.({
      data: { id, surfaces: runToEnd(packSurfaces(runToEnd(streetSurfaceSteps(runToEnd(unpackInput(input)))))) },
    }))
    expect(got).toEqual(numbers(layer!.object))
  }, 30_000)

  it('does the work here when the worker fails or cannot start', async () => {
    expect(await withWorker((w) => w.onerror?.())).toEqual(numbers(layer!.object))
    vi.resetModules()
    expect(await withWorker((w, { id }) => w.onmessage?.({ data: { id } }))).toEqual(numbers(layer!.object))
  }, 30_000)

  it('opens no worker for a handful of streets', async () => {
    const opened = vi.fn()
    vi.stubGlobal('Worker', opened)
    const { streetSurfacesElsewhere } = await import('./street-surface-runner')
    const few = { ...asked[0].input, spans: asked[0].input.spans.slice(0, 5), pavement: [], walks: [] }
    const got = await runSliced(streetSurfacesElsewhere(few))
    expect(opened).not.toHaveBeenCalled()
    expect(got!.carriageway).toEqual(runToEnd(streetSurfaceSteps(few)).carriageway)
  })

  it('waits for a step that yields a promise, and stops if nobody wants it any more', async () => {
    let settle = (): void => { /* set below */ }
    let after = false
    const waits = function* (): Generator<void | Promise<void>, number, void> {
      yield new Promise<void>((r) => { settle = r })
      after = true
      return 1
    }
    const done = runSliced(waits(), { alive: () => false })
    settle()
    expect(await done).toBeUndefined()
    expect(after).toBe(false)
    expect(() => runToEnd(waits())).toThrow(/runSliced/)
  })
})

describe('what lies on the ground', () => {
  it('faces up and is drawn from above only', () => {
    for (const quality of ['simple', 'detailed'] as const) {
      const made = buildLinearLayer(features, 'road', { ...opts, quality })!
      let road: THREE.Mesh | null = null
      made.object.traverse((o) => { if (o.name === 'osm-road' && (o as THREE.Mesh).isMesh) road = o as THREE.Mesh })
      const { geometry, material } = road! as THREE.Mesh
      const ground = Array.isArray(material) ? material[0] : material
      expect(ground.side).toBe(THREE.FrontSide)
      const p = geometry.getAttribute('position'), index = geometry.getIndex()
      const { start, count } = geometry.groups.find((g) => g.materialIndex === 0) ?? { start: 0, count: index?.count ?? p.count }
      const at = (i: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(p, index ? index.getX(i) : i)
      let down = 0
      for (let i = start; i < start + count; i += 3) {
        const n = at(i + 1).sub(at(i)).cross(at(i + 2).sub(at(i)))
        if (n.z < -0.05 * n.length()) down++
      }
      expect(down).toBe(0)
    }
  })
})
