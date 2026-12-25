import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createInteriorLight, INTERIOR_DAY, INTERIOR_NIGHT } from './interior-light'

const model = (material: THREE.Material, minY: number, maxY: number) => {
  const object = new THREE.Group()
  object.add(new THREE.Mesh(new THREE.BufferGeometry(), material))
  return { object, box: new THREE.Box3(new THREE.Vector3(-10, minY, -10), new THREE.Vector3(10, maxY, 10)) }
}
const street = (): number => 0
/** What the material's shader is given, as the renderer would compile it. */
const compiled = (m: THREE.MeshLambertMaterial) => {
  const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: THREE.ShaderLib.lambert.fragmentShader }
  m.onBeforeCompile(shader as never, null as never)
  return shader
}
const lit = (m: THREE.MeshLambertMaterial): number | undefined => compiled(m).uniforms.uInterior?.value

describe('interior light', () => {
  it('lights a station, more by night, and goes out', () => {
    const m = new THREE.MeshLambertMaterial(), light = createInteriorLight()
    light.sweep([model(m, -18, 4)], street, 0)
    expect(lit(m)).toBeCloseTo(INTERIOR_DAY)
    light.sweep([model(m, -18, 4)], street, 1)
    expect(lit(m)).toBeCloseTo(INTERIOR_NIGHT)
    light.clear()
    expect(lit(m)).toBe(0)
  })

  it('leaves a building with a basement alone, and what it shares with a station', () => {
    const shared = new THREE.MeshLambertMaterial(), only = new THREE.MeshLambertMaterial()
    const station = model(shared, -18, 4)
    station.object.add(new THREE.Mesh(new THREE.BufferGeometry(), only))
    createInteriorLight().sweep([station, model(shared, -8, 40)], street, 1)
    expect(lit(shared)).toBeUndefined()
    expect(lit(only)).toBeCloseTo(INTERIOR_NIGHT)
  })

  it('does nothing where the map has no ground', () => {
    const m = new THREE.MeshLambertMaterial()
    createInteriorLight().sweep([model(m, -18, 4)], () => null, 1)
    expect(lit(m)).toBeUndefined()
  })

  it('lies once in the shader, also with the section fill put over it', () => {
    const m = new THREE.MeshLambertMaterial(), light = createInteriorLight(), s = [model(m, -18, 4)]
    light.sweep(s, street, 1)
    const under = m.onBeforeCompile
    m.onBeforeCompile = (shader, renderer) => under.call(m, shader, renderer)
    light.sweep(s, street, 1)
    expect(compiled(m).fragmentShader.split('uniform float uInterior').length).toBe(2)
  })
})
