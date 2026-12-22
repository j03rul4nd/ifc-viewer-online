import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { alignSplatToCapture, cropForCapture, sharesCaptureFrame, splatWorldBox } from './splat-align'
import type { RealityLayer } from './reality-layer'

const box = (a: number[], b: number[]) => new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b))

function fakeLayer(): RealityLayer {
  const object = new THREE.Group()
  object.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
  const positions = new Float32Array(300)
  for (let i = 0; i < 100; i++) { positions[i * 3] = (i % 10) - 5; positions[i * 3 + 1] = 0; positions[i * 3 + 2] = -(i / 10) }
  return { object, subject: { min: [-5, -5, -10], max: [5, 5, 0], center: [0, 0, -5], radius: 10 }, capture: { points: { positions } } } as unknown as RealityLayer
}

describe('splat ↔ COLMAP frame', () => {
  it('matches a splat that contains the subject at a similar scale', () => {
    expect(sharesCaptureFrame(box([-40, -40, -40], [40, 40, 40]), box([-5, -5, -10], [5, 5, 0]))).toBe(true)
  })
  it('rejects a splat of another place or scale', () => {
    expect(sharesCaptureFrame(box([100, 100, 100], [140, 140, 140]), box([-5, -5, -10], [5, 5, 0]))).toBe(false)
    expect(sharesCaptureFrame(box([-1e5, -1e5, -1e5], [1e5, 1e5, 1e5]), box([-5, -5, -10], [5, 5, 0]))).toBe(false)
  })
  it('gives the splat the layer transform and a crop around the subject', () => {
    const layer = fakeLayer()
    const obj = new THREE.Object3D() as THREE.Object3D & { getBoundingBox(): THREE.Box3 }
    obj.getBoundingBox = () => box([-30, -30, -30], [30, 30, 30])
    let crop: unknown = null
    const hit = alignSplatToCapture({ object: obj, anchored: false, setCrop: (c) => { crop = c } }, [layer])
    expect(hit).toBe(layer)
    expect(obj.quaternion.angleTo(layer.object.quaternion)).toBeLessThan(1e-6)
    expect(crop).not.toBeNull()
    const wb = splatWorldBox(obj)
    expect(wb.getSize(new THREE.Vector3()).x).toBeLessThan(60)
  })
  it('leaves georeferenced splats alone', () => {
    const obj = new THREE.Object3D()
    expect(alignSplatToCapture({ object: obj, anchored: true }, [fakeLayer()])).toBeNull()
  })
  it('crop "up" is world +Y expressed in the capture frame; top sits above the points', () => {
    const c = cropForCapture(fakeLayer())
    const worldUp = c.up.clone().applyQuaternion(fakeLayer().object.quaternion)
    expect(worldUp.y).toBeCloseTo(1, 5)
    expect(c.maxSize).toBeGreaterThan(0)
    expect(Number.isFinite(c.top)).toBe(true)
  })
})
