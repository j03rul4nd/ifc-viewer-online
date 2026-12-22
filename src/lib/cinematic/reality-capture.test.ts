import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildTemplate, sequenceDuration, valueAt, sequencePosesAt, withRegisteredLayers, type Bounds, type CameraPose } from '.'
import { RealityLayer } from '../reality/reality-layer'
import { frustumsFadeable, installRealityCinematics } from '../reality/cinematic'
import { importRealityCapture, removeRealityLayer, getRealityLayers } from '../reality/import'
import type { RealityCapture } from '../reality/types'

const B: Bounds = { center: { x: 0, y: 5, z: 0 }, size: { x: 20, y: 10, z: 10 } }
const focus: CameraPose = { position: { x: 30, y: 2, z: 0 }, target: { x: 28, y: 2, z: 0 }, fovDeg: 40 }

function capture(n = 10): RealityCapture {
  const poses = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    return { name: `img${i}.jpg`, position: [Math.cos(a) * 10, 5, Math.sin(a) * 10] as [number, number, number], quaternion: [0, 0, 0, 1] as [number, number, number, number] }
  })
  return { kind: 'colmap-text', name: 'ring', cameras: new Map(), poses, points: { positions: new Float32Array([0, 0, 0, 1, 1, 1, 2, 2, 2]), colors: new Uint8Array(9).fill(200) } }
}

describe('droneReveal with a capture', () => {
  const roles = new Set(['ifc', 'points', 'splat', 'frustums'] as const)
  it('opens on the focus frustum, then pulls back; still fills the duration', () => {
    const seq = buildTemplate('droneReveal', { duration: 20, bounds: B, roles, focus, aspect: 9 / 16 })
    expect(sequenceDuration(seq)).toBeCloseTo(20)
    const p0 = sequencePosesAt(seq, B, 9 / 16, 0).a
    expect(p0.position).toEqual(focus.position)
    const p5 = sequencePosesAt(seq, B, 9 / 16, 5).a
    expect(Math.hypot(p5.position.x - B.center.x, p5.position.z - B.center.z)).toBeGreaterThan(20)
  })
  it('frustums reveal one by one, points live, splat crosses, IFC lands last', () => {
    const seq = buildTemplate('droneReveal', { duration: 20, bounds: B, roles, focus })
    const tr = (role: string, ch: string) => seq.tracks.find((t) => t.role === role && t.channel === ch)!.keys
    expect(valueAt(tr('frustums', 'opacity'), 0)).toBe(1)
    expect(valueAt(tr('frustums', 'reveal'), 0)).toBe(0)
    expect(valueAt(tr('frustums', 'reveal'), 10)).toBe(1)
    expect(valueAt(tr('points', 'reveal'), 5)).toBeGreaterThan(0)
    expect(valueAt(tr('points', 'opacity'), 16)).toBe(0)
    expect(valueAt(tr('splat', 'opacity'), 9)).toBe(0)
    expect(valueAt(tr('splat', 'opacity'), 14)).toBe(1)
    expect(valueAt(tr('ifc', 'opacity'), 14)).toBe(0)
    expect(valueAt(tr('ifc', 'opacity'), 19.5)).toBe(1)
  })
  it('a splat of another place stays hidden; the points densify instead', () => {
    const seq = buildTemplate('droneReveal', { duration: 20, bounds: B, roles, focus, splatOverlaps: false })
    const tr = (role: string, ch: string) => seq.tracks.find((t) => t.role === role && t.channel === ch)?.keys
    for (const t of [0, 10, 14, 20]) expect(valueAt(tr('splat', 'opacity')!, t)).toBe(0)
    expect(tr('splat', 'reveal')).toBeUndefined()
    expect(valueAt(tr('points', 'opacity')!, 20)).toBe(1)
    expect(valueAt(tr('points', 'grow')!, 5)).toBe(0)
    expect(valueAt(tr('points', 'grow')!, 16)).toBe(1)
  })
  it('without a splat the points stay to the end', () => {
    const seq = buildTemplate('droneReveal', { duration: 20, bounds: B, roles: new Set(['points', 'frustums']) })
    const keys = seq.tracks.find((t) => t.role === 'points' && t.channel === 'opacity')!.keys
    expect(valueAt(keys, 20)).toBe(1)
  })
})

describe('reality layers on the timeline', () => {
  it('frustum fadeable keeps at least one frustum and hides the trajectory', () => {
    const layer = new RealityLayer(capture(), { levelToCameras: false })
    const f = frustumsFadeable(layer)
    const lines = layer.frustums.object.children[0] as THREE.Mesh
    const segs = () => (lines.geometry as THREE.InstancedBufferGeometry).instanceCount
    f.setRevealProgress!(0)
    expect(segs()).toBe(8)
    f.setOpacity(0.5)
    expect(layer.trajectory!.object.visible).toBe(false)
    f.restore!()
    expect(segs()).toBe(80)
    expect(layer.trajectory!.object.visible).toBe(true)
  })
  it('auto-registers on import and unregisters on remove', async () => {
    const off = installRealityCinematics()
    const before = withRegisteredLayers({}).frustums?.length ?? 0
    const scene = new THREE.Scene()
    const host = { scene, requestRender() {} }
    const txt = (name: string, s: string) => new File([s], name)
    const res = await importRealityCapture([
      txt('cameras.txt', '1 PINHOLE 640 480 500 500 320 240\n'),
      txt('images.txt', '1 1 0 0 0 0 0 0 1 a.jpg\n\n2 1 0 0 0 1 0 0 1 b.jpg\n\n'),
      txt('points3D.txt', '1 0 0 5 255 0 0 0.1\n2 1 0 5 0 255 0 0.1\n'),
    ], host)
    expect(res.layers.length).toBe(1)
    const reg = withRegisteredLayers({})
    expect((reg.frustums?.length ?? 0) - before).toBe(1)
    expect(reg.points?.length ?? 0).toBeGreaterThan(0)
    removeRealityLayer(res.layers[0])
    expect(withRegisteredLayers({}).frustums?.length ?? 0).toBe(before)
    expect(getRealityLayers().length).toBe(0)
    off()
  })
})
