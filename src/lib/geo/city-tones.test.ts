// The tones of the drawn city against each other. A daylight picture of Plaça
// d'Espanya had pavement, roofs and open ground within five levels of 255: every
// tone was reasonable alone, and together they were one beige sheet.
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { settleRoof, settleWall, type Rgb } from './city-palette'
import { ASPHALT_TONE, SIDEWALK_TONE } from './sidewalks'
import { groundShade, keyIntensityFor, LIGHT_PRESETS, MAP_PAINT_LIGHT, paintedTint, skyFill, sunLight } from './map-look'
import { applyStreetGlow, createSurfaceMaterial, setStreetGlow } from './surface-shaders'

const lum = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
/** What building-mesh leaves of a flat roof's tone (its deck under the coping). */
const DECK = 0.88 * 0.9
const PLASTER: Rgb = [0.82, 0.72, 0.58], TILE: Rgb = [0.62, 0.38, 0.28]

describe('tones of the city', () => {
  // Reflectances: what a photographer's grey card would read beside each of them.
  it('goes up in clear steps: tarmac, tiled roofs, pavement, walls', () => {
    const steps = [ASPHALT_TONE, settleRoof(TILE).map((v) => v * DECK), SIDEWALK_TONE, settleWall(PLASTER)].map(lum)
    for (let i = 1; i < steps.length; i++) expect(steps[i] / steps[i - 1]).toBeGreaterThan(1.2)
    expect(steps[2] / steps[0]).toBeGreaterThan(3)
    // No wall is as white as paper.
    expect(lum(settleWall([0.95, 0.95, 0.93]))).toBeLessThan(0.75)
  })
  it('keeps tarmac cool against warm paving, and a tiled roof a tile', () => {
    expect(ASPHALT_TONE[2]).toBeGreaterThan(ASPHALT_TONE[0])
    expect(SIDEWALK_TONE[0]).toBeGreaterThan(SIDEWALK_TONE[2])
    const t = settleRoof(TILE)
    expect(t[0] / t[2]).toBeGreaterThan(1.25)
  })
})

describe('daylight under the real sun', () => {
  const ground = (alt: number) => keyIntensityFor(LIGHT_PRESETS.day, alt) * Math.sin((alt * Math.PI) / 180)
  it('gives December back part of the light June has', () => {
    expect(keyIntensityFor(LIGHT_PRESETS.day, LIGHT_PRESETS.day.sunAltitude)).toBeCloseTo(LIGHT_PRESETS.day.keyIntensity)
    // Barcelona two hours after noon: 19° at Christmas, 62° at midsummer.
    expect(ground(19) / ground(62)).toBeGreaterThan(0.5)
  })
  it('stays bounded for a sun on the horizon', () => {
    expect(keyIntensityFor(LIGHT_PRESETS.day, -4)).toBeLessThanOrEqual(LIGHT_PRESETS.day.keyIntensity * 1.35 + 1e-9)
  })
  it.each([19, 48, 62])('tells sun from shade at %s°, warm from cool, and never lets shade go black', (alt) => {
    const day = LIGHT_PRESETS.day, sun = sunLight(day, alt), sky = skyFill(day)
    expect(sun[0]).toBeGreaterThan(sun[2]); expect(sky[2]).toBeGreaterThan(sky[0])
    const left = lum(groundShade(day, alt))
    expect(left).toBeGreaterThan(0.18); expect(left).toBeLessThan(0.55)
  })
  it('puts the painted map in the same light as the lit paving', () => {
    const c = new THREE.Color(paintedTint(LIGHT_PRESETS.day, 19)), day = LIGHT_PRESETS.day
    const lit = skyFill(day).map((v, i) => v + sunLight(day, 19)[i] * Math.sin((19 * Math.PI) / 180))
    expect(lum([c.r, c.g, c.b]) * MAP_PAINT_LIGHT).toBeCloseTo(lum(lit), 1)
  })
})

describe('what no light reaches', () => {
  // Photographs, maps, water and simple detail are drawn unlit: exposure alone
  // decides how bright they come out, and 1.04 is what they were chosen under.
  it.each(['day', 'dusk'] as const)('is as bright under the %s exposure as it was drawn to be', (id) => {
    const l = LIGHT_PRESETS[id], c = new THREE.Color(l.groundTint)
    expect(l.exposure * lum([c.r, c.g, c.b])).toBeGreaterThan(0.75)
    expect(l.exposure * Math.max(c.r, c.g, c.b)).toBeLessThan(1.1)
  })
})

describe('street light after dark', () => {
  const patch = (m: THREE.Material, lib: { vertexShader: string; fragmentShader: string }) => {
    const s = { uniforms: {} as Record<string, { value: THREE.Color }>, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }
    m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer)
    return s
  }
  const lit = patch(createSurfaceMaterial('asphalt', {}), THREE.ShaderLib.standard)
  const plain = patch(applyStreetGlow(new THREE.MeshBasicMaterial({ vertexColors: true })), THREE.ShaderLib.basic)
  it('is one light for lit and plain streets, and nothing by day', () => {
    expect(lit.uniforms.uStreetGlow).toBe(plain.uniforms.uStreetGlow)
    setStreetGlow('#ffc46b', LIGHT_PRESETS.day.windowGlow)
    expect(lit.uniforms.uStreetGlow.value.getHex()).toBe(0)
    setStreetGlow('#ffc46b', LIGHT_PRESETS.night.windowGlow)
    const c = lit.uniforms.uStreetGlow.value
    expect(c.r).toBeGreaterThan(c.b)
    // Tarmac by its lamps against tarmac by the moon: it was 6 of 255.
    expect(lum([c.r, c.g, c.b]) * (0.23 + lum(ASPHALT_TONE))).toBeGreaterThan(0.015)
    setStreetGlow('#ffc46b', 0)
  })
  it('stays off grass and water', () => {
    for (const kind of ['grass', 'water'] as const) {
      expect(patch(createSurfaceMaterial(kind, {}), THREE.ShaderLib.standard).fragmentShader).not.toContain('uStreetGlow')
    }
  })
  it('patches a plain material once', () => {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true })
    applyStreetGlow(applyStreetGlow(m))
    expect(patch(m, THREE.ShaderLib.basic).fragmentShader.match(/uniform vec3 uStreetGlow/g)).toHaveLength(1)
  })
})
