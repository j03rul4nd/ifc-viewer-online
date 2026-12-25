import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createStreetPalette } from './city-street-material'

describe('city-street-material', () => {
  it('reads the surface position off the scene and never turns a normal by its facing side', () => {
    const palette = createStreetPalette()
    for (const m of palette.get(true, null)) {
      const { vertexShader, fragmentShader } = THREE.ShaderLib.physical
      const shader = { vertexShader, fragmentShader, uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms
      m.onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer)
      expect(shader.vertexShader).not.toContain('aSurf')
      expect(shader.vertexShader).toContain('modelMatrix * vec4( position')
      expect(shader.fragmentShader).toContain('float faceDirection = 1.0;')
    }
    palette.dispose()
  })

  it('one pair of materials for each step, shared by every cell', () => {
    const palette = createStreetPalette()
    expect(palette.get(false, 2)).toBe(palette.get(false, 2))
    expect(palette.get(false, 2)).not.toBe(palette.get(false, null))
    palette.tint.set('#336699')
    expect((palette.get(false, null)[0] as THREE.MeshBasicMaterial).color.getHexString()).toBe('336699')
  })
})
