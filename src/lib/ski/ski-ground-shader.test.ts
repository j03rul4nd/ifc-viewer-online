import { afterEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { attachSkiGround, attachSnowCap, showSkiGround, showSnowDepth, SKI_GROUND, skiGroundActive, type SkiGroundData } from './ski-ground-shader'

const data: SkiGroundData = {
  field: { w: 1, h: 1, cell: 1, x0: 0, z0: 0, dist: new Float32Array(2), cls: new Uint8Array(1), covered: 0 },
  relief: new Uint8Array(4), rw: 1, rh: 1, reliefBox: { minX: 0, minZ: 0, maxX: 1, maxZ: 1 }, colors: [null, '#ff0000'], snowLineM: 1500,
}
const compile = (m: THREE.Material, fragment: string): string => {
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: fragment } as unknown as Parameters<THREE.Material['onBeforeCompile']>[0]
  m.onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer)
  return shader.fragmentShader
}
const wiring = { world: 'vWorld', before: '#include <opaque_fragment>' }

afterEach(() => showSkiGround(null))

describe('winter ground in the map materials', () => {
  it('leaves a material as it was while there is no ski area', () => {
    const m = new THREE.MeshBasicMaterial()
    attachSkiGround(m, wiring)
    // A hook added later, which keeps a copy of the key (map-water does).
    const key2 = m.customProgramCacheKey()
    m.customProgramCacheKey = () => `${key2}+water`
    const plain = 'void main() {\n#include <opaque_fragment>\n}'
    expect(compile(m, plain)).toBe(plain)
    expect(m.defines?.SKI_GROUND).toBeUndefined()
    const v = m.version
    showSkiGround(data)
    expect(skiGroundActive()).toBe(true)
    expect(m.version).toBeGreaterThan(v)
    expect(m.defines).toHaveProperty('SKI_GROUND')
    showSkiGround(null)
    expect(compile(m, plain)).toBe(plain)
    expect(m.defines).not.toHaveProperty('SKI_GROUND')
  })

  it('has the code and the line it had until somebody measured the snow, and again after', () => {
    const m = new THREE.MeshBasicMaterial()
    attachSkiGround(m, wiring)
    showSkiGround(data)
    expect(m.defines).not.toHaveProperty('SKI_DEEP')
    expect(SKI_GROUND.uSkiLine.value).toBe(1500)
    showSnowDepth([{ altM: 970, cm: 0 }, { altM: 1570, cm: 30 }])
    expect(m.defines).toHaveProperty('SKI_DEEP')
    expect(SKI_GROUND.uSkiLine.value).toBe(970)
    expect(SKI_GROUND.uSkiDeep.value.map((v) => v.y)).toEqual([0, 30, 30, 30])
    // The ground is built again: the measured line stays. A flat map has no heights and keeps its own.
    showSkiGround({ ...data, snowLineM: 1400 })
    expect(SKI_GROUND.uSkiLine.value).toBe(970)
    showSkiGround({ ...data, snowLineM: -1e4 })
    expect(SKI_GROUND.uSkiLine.value).toBe(-1e4)
    showSkiGround(data)
    showSnowDepth(null)
    expect(m.defines).not.toHaveProperty('SKI_DEEP')
    expect(SKI_GROUND.uSkiLine.value).toBe(1500)
  })

  it('declares its functions also where a wrapper has split main', () => {
    const m = new THREE.MeshBasicMaterial()
    attachSkiGround(m, wiring)
    showSkiGround(data)
    for (const main of ['void main() {', 'void main(\n\t\t\t) {']) {
      const out = compile(m, `${main}\n#include <opaque_fragment>\n}`)
      expect(out.indexOf('vec3 skiGround(')).toBeGreaterThan(-1)
      expect(out.indexOf('vec3 skiGround(')).toBeLessThan(out.search(/void\s+main/))
    }
    expect(() => compile(m, 'void main() {}')).toThrow()
  })

  it('freezes the painted water on level ground only', () => {
    const m = new THREE.MeshBasicMaterial()
    attachSkiGround(m, wiring)
    showSkiGround(data)
    const out = compile(m, 'void main() {\n#include <opaque_fragment>\n}')
    // Between knowing the paint and laying the ice: a painted river runs over its banks.
    const [, held] = out.match(/float water = ([\s\S]*?)water \* snow \)/) ?? []
    expect(held).toMatch(/water \*= smoothstep\(.*lie\.y/)
  })

  it('caps lit materials only once and keeps two wrapped materials apart', () => {
    const a = new THREE.MeshLambertMaterial(), b = new THREE.MeshLambertMaterial()
    b.onBeforeCompile = () => { /* another hook */ }
    attachSnowCap(a); attachSnowCap(a); attachSnowCap(b)
    const out = compile(a, 'void main() {\n#include <lights_lambert_fragment>\n}')
    expect(out.match(/uniform float uSnowCap/g)?.length).toBe(1)
    expect(a.customProgramCacheKey()).not.toBe(b.customProgramCacheKey())
  })
})
