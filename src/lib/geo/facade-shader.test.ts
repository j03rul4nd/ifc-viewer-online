// What a facade shader must keep true whoever edits it. It cannot be compiled here,
// so this looks for the two ways it has broken: a name used and never declared, and a
// window pattern that the mesh writes and the shader does not read back.
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createFacadeMaterial, createUnlitFacadeMaterial, currentLightTint, setFacadeLook } from './facade-shader'
import { attachSnowCap } from '../ski/ski-ground-shader'
import { BUILDING_FINISHES, LIGHT_PRESETS } from './map-look'
import { genericFacadeTypology, towerFacadeTypology } from './facade-typologies'

const built = (m: THREE.Material, lib: { vertexShader: string; fragmentShader: string }) => {
  const s = { uniforms: {} as Record<string, unknown>, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }
  m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer)
  return s
}
const lit = () => createFacadeMaterial(), plain = () => createUnlitFacadeMaterial()

describe('facade shaders', () => {
  it.each([['lit', lit, THREE.ShaderLib.standard], ['unlit', plain, THREE.ShaderLib.basic]] as const)(
    'declares every uniform it uses, with and without snow (%s)', (_n, make, lib) => {
      for (const snow of [false, true]) {
        const m = make(); if (snow) attachSnowCap(m)
        const s = built(m, lib)
        for (const src of [s.vertexShader, s.fragmentShader]) {
          for (const name of new Set(src.match(/\bu[A-Z][A-Za-z]+\b/g) ?? [])) {
            expect(src, name).toMatch(new RegExp(`(uniform \\w+ |#define )${name}\\b`))
          }
          expect(src.split('{').length).toBe(src.split('}').length)
        }
        for (const m2 of s.fragmentShader.matchAll(/uniform \w+ (u[A-Z]\w+);/g)) expect(s.uniforms, m2[1]).toHaveProperty(m2[1])
      }
    })
  it('reads back the kind, the pattern and the seed the mesh writes in one number', () => {
    for (const kind of [0, 1, 2]) for (const style of [0, 1, 2, 3]) for (const n of [0, 100, 255]) {
      const code = kind + 4 * style + (n + 0.5) / 256, whole = Math.floor(code)
      expect(Math.floor(whole / 4)).toBe(style); expect(whole - 4 * Math.floor(whole / 4)).toBe(kind)
      expect(Math.floor(Math.fround(code - whole) * 256)).toBe(n)
    }
  })
  it('tells plain surfaces the light of the day, and the preset\'s own tint after dark', () => {
    setFacadeLook(BUILDING_FINISHES.natural, LIGHT_PRESETS.day, 48)
    const day = currentLightTint().clone()
    expect(day.r).toBeGreaterThan(day.b)
    setFacadeLook(BUILDING_FINISHES.natural, LIGHT_PRESETS.night)
    const night = new THREE.Color(LIGHT_PRESETS.night.groundTint)
    expect(currentLightTint().r).toBeCloseTo(night.r, 5)
    expect(day.g).toBeGreaterThan(night.g * 3)
  })
  it('has more than one window pattern everywhere, and none the shader lacks', () => {
    for (const r of ['mediterranean', 'western-europe', 'northern-europe', 'north-america', 'east-asia', 'generic'] as const) {
      const p = genericFacadeTypology('apartments', 20, r)!.rhythms!
      expect(new Set(p).size).toBeGreaterThan(1)
      expect(p.every((k) => k >= 0 && k <= 3)).toBe(true)
    }
    expect(new Set(towerFacadeTypology('tower', 90)!.rhythms).size).toBe(4)
  })
})
