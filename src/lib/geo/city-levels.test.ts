import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createCityLevels, levelFor, pixelsPerMetre, shareOutInstances, squaresOf } from './city-levels'
import { canopyGeometry, lightCanopies } from './tree-geometry'

const M = 1 / 40_000_000

function forest(n: number, name = 'osm-trees-broadleaf'): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(canopyGeometry('broadleaf'), new THREE.MeshStandardMaterial(), n)
  mesh.name = name
  const m = new THREE.Matrix4(), color = new THREE.Color()
  for (let i = 0; i < n; i++) {
    const x = ((i * 137) % 1400) - 700, y = ((i * 911) % 1400) - 700
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x * M, y * M, 3 * M), new THREE.Quaternion(), new THREE.Vector3(3 * M, 3 * M, 7 * M)))
    mesh.setColorAt(i, color.setRGB(i / n, 0, 0))
  }
  return mesh
}

/** The farthest the outline of one shape is from the other's, seen from all round. */
function outlineError(a: THREE.BufferGeometry, b: THREE.BufferGeometry): number {
  const reach = (g: THREE.BufferGeometry, x: number, y: number, z: number): number => {
    const p = g.getAttribute('position')
    let most = -Infinity
    for (let i = 0; i < p.count; i++) most = Math.max(most, p.getX(i) * x + p.getY(i) * y + p.getZ(i) * z)
    return most
  }
  let worst = 0
  for (let i = 0; i < 24; i++) for (const el of [-0.6, -0.2, 0.2, 0.6, 1.1]) {
    const x = Math.cos(i * 0.2618) * Math.cos(el), y = Math.sin(i * 0.2618) * Math.cos(el), z = Math.sin(el)
    worst = Math.max(worst, Math.abs(reach(a, x, y, z) - reach(b, x, y, z)))
  }
  return worst
}

describe('city-levels', () => {
  it('states honestly how far a light crown is from the full one', () => {
    for (const shape of ['broadleaf', 'columnar', 'needleleaf'] as const) {
      const full = canopyGeometry(shape)
      let was = (full.index?.count ?? 0) / 3
      for (const l of lightCanopies(shape)) {
        const n = (l.geometry.index?.count ?? 0) / 3
        expect(n).toBeLessThan(was * 0.65)
        was = n
        expect(outlineError(full, l.geometry), `${shape} ${n}`).toBeLessThanOrEqual(l.error)
      }
    }
  })

  it('shares out every copy once, with its colour and its place', () => {
    const mesh = forest(2_000), holder = squaresOf(mesh, M)!
    const squares = holder.children as THREE.InstancedMesh[]
    expect(squares.length).toBeGreaterThan(9)
    expect(squares.length).toBeLessThan(36)
    expect(squares.reduce((n, s) => n + s.count, 0)).toBe(2_000)
    const m = new THREE.Matrix4(), c = new THREE.Color(), seen = new Set<number>()
    for (const s of squares) {
      expect(s.boundingSphere!.radius / M).toBeLessThan(320)
      for (let i = 0; i < s.count; i++) {
        s.getMatrixAt(i, m); s.getColorAt(i, c)
        const was = Math.round(c.r * 2_000)
        seen.add(was)
        expect(m.elements[12] / M).toBeCloseTo(((was * 137) % 1400) - 700, 1)
      }
    }
    expect(seen.size).toBe(2_000)
  })

  it('takes the lightest shape that cannot be told apart, and does not flip on the line', () => {
    const levels = [{ errorM: 0 }, { errorM: 0.2 }, { errorM: 0.7 }]
    expect(levelFor(levels, 6, 100, 0)).toBe(0)
    expect(levelFor(levels, 6, 3.9, 0)).toBe(1)
    expect(levelFor(levels, 6, 1, 0)).toBe(2)
    expect(levelFor(levels, 6, 0.1, 0)).toBe(-1)
    // 4.3 px a metre: past the line for one that is full, not for one already light.
    expect(levelFor(levels, 6, 4.3, 0)).toBe(0)
    expect(levelFor(levels, 6, 4.3, 1)).toBe(1)
  })

  it('follows the camera, and forgets a layer that left', () => {
    const scene = new THREE.Scene(), root = new THREE.Object3D(), layer = new THREE.Object3D()
    root.scale.setScalar(1 / M)
    layer.add(forest(2_000), forest(900, 'something-else'))
    const objects = [layer as THREE.Object3D]
    expect(shareOutInstances(objects, M)).toBe(1)
    root.add(layer); scene.add(root); scene.updateMatrixWorld(true)
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 5_000)
    const levels = createCityLevels()
    levels.add(layer)
    camera.position.set(0, 0, 4)
    camera.updateMatrixWorld(true)
    expect(levels.update(camera, 900)).toBe(true)
    const near = levels.stats()
    expect(near.lighter).toBeGreaterThan(0)
    expect(near.lighter).toBeLessThan(near.squares)
    expect(levels.update(camera, 900)).toBe(false)
    camera.position.set(0, 0, 20_000)
    camera.updateMatrixWorld(true)
    levels.update(camera, 900)
    expect(levels.stats().hidden).toBe(levels.stats().squares)
    root.remove(layer)
    camera.position.set(0, 0, 5)
    camera.updateMatrixWorld(true)
    levels.update(camera, 900)
    expect(levels.stats().squares).toBe(0)
  })

  it('lets the near trees be chosen from the whole mesh, once a frame', () => {
    const root = new THREE.Object3D(), layer = new THREE.Object3D(), mesh = forest(2_000)
    root.scale.setScalar(1 / M); root.position.set(10, 20, 30)
    const seen: THREE.Vector3[] = []
    mesh.onBeforeRender = () => { seen.push(mesh.worldToLocal(new THREE.Vector3(110, 20, 30)).divideScalar(M)) }
    layer.add(mesh); root.add(layer)
    shareOutInstances([layer], M)
    const squares = layer.children[0].children as THREE.InstancedMesh[]
    const draw = (s: THREE.Object3D, frame: number): void =>
      (s.onBeforeRender as unknown as (r: object) => void)({ info: { render: { frame } } })
    draw(squares[0], 1); draw(squares[1], 1); draw(squares[2], 2)
    expect(seen.length).toBe(2)
    expect(seen[0].x).toBeCloseTo(100, 3)
    expect(seen[0].y).toBeCloseTo(0, 3)
  })

  it('counts pixels the same way for both kinds of camera', () => {
    const p = new THREE.PerspectiveCamera(60, 1, 0.1, 100)
    expect(pixelsPerMetre(p, 900)(100)).toBeCloseTo(7.79, 1)
    const o = new THREE.OrthographicCamera(-50, 50, 50, -50)
    expect(pixelsPerMetre(o, 900)(1)).toBeCloseTo(9)
  })
})
