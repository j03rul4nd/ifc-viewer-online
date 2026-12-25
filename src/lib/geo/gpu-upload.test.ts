import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { uploadGeometry } from './gpu-upload'

describe('uploadGeometry', () => {
  it('draws every mesh once off screen, instances with their own buffers, and leaves the renderer as it was', async () => {
    const drawn: Array<{ geometry: unknown; matrices: unknown }> = []
    let target: unknown = 'screen'
    const renderer = {
      getRenderTarget: () => target, setRenderTarget: (t: unknown) => { target = t },
      render: (scene: THREE.Scene) => {
        expect(target).not.toBe('screen')
        const m = scene.children[0] as THREE.InstancedMesh
        drawn.push({ geometry: m.geometry, matrices: m.instanceMatrix })
      },
    } as unknown as THREE.WebGLRenderer
    const root = new THREE.Group()
    const wall = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
    const trees = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 5)
    root.add(wall, trees)
    await uploadGeometry(renderer, root, () => true)
    expect(drawn).toEqual([{ geometry: wall.geometry, matrices: undefined }, { geometry: trees.geometry, matrices: trees.instanceMatrix }])
    expect(target).toBe('screen')
    expect(root.children).toEqual([wall, trees])
  })
})
