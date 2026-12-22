import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  parseCamerasBinary, parseCamerasText, parseImagesBinary, parseImagesText, parsePointsBinary,
  parsePointsText, writeColmapBinary, writeColmapText, makeIntrinsics,
} from './colmap'
import { colmapToThree, quatWxyzToMat3, rotateVec } from './convert'
import { parseKitti, parseTum, sniffTrajectory } from './trajectory'
import { captureFromColmap, matchImages, readColmap, splitRealityDrop } from './capture'
import { FrustumSet, frustumCorners } from './frustum-set'
import { RealityLayer } from './reality-layer'
import type { ColmapModel } from './types'

const model: ColmapModel = {
  cameras: [makeIntrinsics(1, 'PINHOLE', 640, 480, [500, 510, 320, 240]), makeIntrinsics(2, 'SIMPLE_RADIAL', 800, 600, [700, 400, 300, 0.01])],
  images: [
    { id: 1, qvec: [1, 0, 0, 0], tvec: [0, 0, -5], cameraId: 1, name: 'img_002.jpg' },
    { id: 2, qvec: [Math.SQRT1_2, 0, Math.SQRT1_2, 0], tvec: [1, 2, 3], cameraId: 2, name: 'sub/img_001.jpg' },
  ],
  points: [
    { id: 7, xyz: [1.5, -2, 3.25], rgb: [255, 128, 0], error: 0.5 },
    { id: 9, xyz: [0, 0, 0], rgb: [1, 2, 3], error: 1 },
  ],
}

const close = (a: number[], b: number[], eps = 1e-6): void => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 6 - Math.log10(eps * 1e6)))

describe('COLMAP text', () => {
  it('round-trips cameras, images (with empty POINTS2D lines) and points', () => {
    const t = writeColmapText(model)
    expect(parseCamerasText(t.cameras)).toEqual(model.cameras)
    expect(parseImagesText(t.images)).toEqual(model.images)
    expect(parsePointsText(t.points)).toEqual(model.points)
  })
  it('reads the official layout with 2D points and comments', () => {
    const txt = '# Image list with two lines of data per image:\n#   IMAGE_ID, QW, QX, QY, QZ, TX, TY, TZ, CAMERA_ID, NAME\n# Number of images: 2\n1 1 0 0 0 0 0 0 1 a.jpg\n10.5 20.1 -1 11 22 3\n2 1 0 0 0 1 1 1 1 b c.jpg\n\n'
    const ims = parseImagesText(txt)
    expect(ims.map((i) => i.name)).toEqual(['a.jpg', 'b c.jpg'])
  })
  it('derives intrinsics per model', () => {
    expect(model.cameras[0]).toMatchObject({ fx: 500, fy: 510, cx: 320, cy: 240 })
    expect(model.cameras[1]).toMatchObject({ fx: 700, fy: 700, cx: 400, cy: 300 })
  })
})

describe('COLMAP binary', () => {
  it('round-trips the same model', () => {
    const b = writeColmapBinary(model)
    expect(parseCamerasBinary(b.cameras)).toEqual(model.cameras)
    expect(parseImagesBinary(b.images)).toEqual(model.images)
    expect(parsePointsBinary(b.points)).toEqual(model.points)
  })
  it('rejects a truncated file', () => {
    const b = writeColmapBinary(model)
    expect(() => parseImagesBinary(b.images.slice(0, 30))).toThrow(/truncated/)
  })
  it('readColmap prefers binary and builds a sorted capture', async () => {
    const b = writeColmapBinary(model)
    const files = [new File([b.cameras], 'cameras.bin'), new File([b.images], 'images.bin'), new File([b.points], 'points3D.bin')]
    const c = await readColmap(files)
    expect(c.kind).toBe('colmap-binary')
    expect(c.poses.map((p) => p.name)).toEqual(['img_002.jpg', 'sub/img_001.jpg'])
    expect(Array.from(c.points!.colors.slice(0, 3))).toEqual([255, 128, 0])
  })
})

describe('coordinate conversion', () => {
  it('identity COLMAP camera: centre -Rᵀt, looks world +Z, up is world -Y', () => {
    const { position, quaternion } = colmapToThree([1, 0, 0, 0], [0, 0, -5])
    close(position, [0, 0, 5])
    close(rotateVec(quaternion, [0, 0, -1]), [0, 0, 1])
    close(rotateVec(quaternion, [0, 1, 0]), [0, -1, 0])
  })
  it('rotated camera: known centre and viewing direction', () => {
    // R = 90° about Y. Camera centre C = -Rᵀ t.
    const q: [number, number, number, number] = [Math.SQRT1_2, 0, Math.SQRT1_2, 0]
    const { position, quaternion } = colmapToThree(q, [1, 2, 3])
    const r = quatWxyzToMat3(...q)
    const expected = [0, 1, 2].map((i) => -(r[i] * 1 + r[3 + i] * 2 + r[6 + i] * 3))
    close(position, expected)
    close(position, [3, -2, -1])
    // Optical axis (CV +Z) in world = Rᵀ·[0,0,1] = third row of R.
    close(rotateVec(quaternion, [0, 0, -1]), [r[6], r[7], r[8]])
    // A world point projected by COLMAP in front of the camera is in front of the three.js camera.
    const xw = new THREE.Vector3(...position).add(new THREE.Vector3(r[6], r[7], r[8]).multiplyScalar(4))
    const cam = new THREE.Object3D(); cam.position.set(...position); cam.quaternion.set(...quaternion); cam.updateMatrixWorld()
    const local = cam.worldToLocal(xw.clone())
    close(local.toArray(), [0, 0, -4])
  })
})

describe('TUM / KITTI', () => {
  const tum = '# timestamp tx ty tz qx qy qz qw\n1305031102.175304 1.3405 0.6266 1.6575 0.6574 0.6126 -0.2949 -0.3248\n1305031102.211214 1.3303 0.6256 1.6464 0.6579 0.6161 -0.2932 -0.3189\n'
  const kitti = '1 0 0 0 0 1 0 0 0 0 1 0\n1 0 0 0.1 0 1 0 0 0 0 1 2.5\n'
  it('sniffs the format and rejects point lists', () => {
    expect(sniffTrajectory(tum)).toBe('tum')
    expect(sniffTrajectory(kitti)).toBe('kitti')
    expect(sniffTrajectory('1 2 3\n4 5 6\n')).toBeNull()
  })
  it('TUM keeps the translation as centre and the timestamp', () => {
    const p = parseTum(tum)
    expect(p).toHaveLength(2)
    close(p[0].position, [1.3405, 0.6266, 1.6575])
    expect(p[0].timestamp).toBeCloseTo(1305031102.175304)
    // Optical axis = R·[0,0,1] = third column of R(q).
    const r = quatWxyzToMat3(-0.3248, 0.6574, 0.6126, -0.2949)
    close(rotateVec(p[0].quaternion, [0, 0, -1]), [r[2], r[5], r[8]], 1e-5)
  })
  it('KITTI reads [R|t] rows; identity looks +Z', () => {
    const p = parseKitti(kitti)
    close(p[1].position, [0.1, 0, 2.5])
    close(rotateVec(p[0].quaternion, [0, 0, -1]), [0, 0, 1])
  })
})

describe('drop split + images', () => {
  it('takes COLMAP files and photos only when a model is present', () => {
    const f = (n: string): File => new File(['x'], n)
    const s = splitRealityDrop([f('cameras.txt'), f('images.txt'), f('points3D.txt'), f('IMG_1.JPG'), f('a.ifc'), f('trajectory.txt'), f('scan.txt')])
    expect(s.colmap).toHaveLength(3); expect(s.images).toHaveLength(1); expect(s.poses).toHaveLength(1)
    expect(s.rest.map((x) => x.name)).toEqual(['a.ifc', 'scan.txt'])
    const alone = splitRealityDrop([f('photo.jpg'), f('cameras.txt')])
    expect(alone.rest).toHaveLength(2)
  })
  it('consumes COLMAP 3.12 rigs / frames instead of reporting them unsupported', () => {
    const f = (n: string): File => new File(['x'], n)
    const s = splitRealityDrop([f('cameras.bin'), f('images.bin'), f('points3D.bin'), f('frames.bin'), f('rigs.bin')])
    expect(s.colmap).toHaveLength(3); expect(s.rest).toHaveLength(0)
  })
  it('matches photos by name tail', () => {
    const m = matchImages(['sub/img_001.jpg', 'X.jpg'], [new File([''], 'img_001.jpg'), new File([''], 'x.JPG')])
    expect(m.size).toBe(2)
  })
})

describe('scene objects', () => {
  it('frustum corners follow intrinsics', () => {
    const k = frustumCorners({ width: 640, height: 480, fx: 320, fy: 320, cx: 320, cy: 240 }, 2)
    close(k[0].toArray(), [-2, 1.5, -2]); close(k[2].toArray(), [2, -1.5, -2])
  })
  it('RealityLayer reveals frustums, path and points progressively and disposes', () => {
    const c = captureFromColmap(model, 'colmap-text', 't')
    const layer = new RealityLayer(c, { levelToCameras: false })
    const lines = layer.frustums.object.children[0] as THREE.Mesh
    const segs = () => (lines.geometry as THREE.InstancedBufferGeometry).instanceCount
    layer.setRevealProgress(0)
    expect(segs()).toBe(0)
    expect(layer.points!.object.geometry.drawRange.count).toBe(0)
    layer.setRevealProgress(0.5)
    expect(segs()).toBe(8)
    expect(layer.frustums.revealedCount).toBe(1)
    layer.setRevealProgress(1)
    expect(segs()).toBe(16)
    expect(layer.points!.object.geometry.drawRange.count).toBe(2)
    layer.dispose()
    expect(layer.object.parent).toBeNull()
  })
  it('FrustumSet caps textured frustums', () => {
    const c = captureFromColmap(model, 'colmap-text', 't')
    const fs = new FrustumSet(c.poses, c.cameras, { maxTextured: 1 })
    expect(fs.defaultTexturedIndices()).toEqual([0])
    fs.dispose()
  })
})
