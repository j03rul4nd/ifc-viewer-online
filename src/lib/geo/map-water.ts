// ─── map-water ────────────────────────────────────────────────────────────────
// One water, whoever draws it.
//
// The same sea reaches the screen by three roads: the 3D water of the detailed
// district (osm-scene), the map painted on the relief around the model, and the
// map painted on the flat tiles beyond. Each had its own blue. The 3D water only
// exists inside the square that was fetched, so its edge ran across the open sea
// as a ruled line, and where a basin mapped past that square met the edge at an
// angle, a pale triangle of painted water was left between the two.
//
// No geometry can close that for good: outside the fetched square nobody has the
// shoreline. The map does have the water there, correctly drawn — it only has to
// be the SAME water. So the colour belongs to the map style, and everything that
// draws water asks for it here.
//
// Light follows the same rule. Painted ground takes the slope's shade, and
// elevation over a harbour is full of moored ships; water is level, so painted
// water keeps the light of level ground whatever the relief under it says.

import * as THREE from 'three'
import type { MapProvider } from './geo-types'
import { getSceneMapStyle as getMapStyle } from './basemap/map-styles'

/** What OpenStreetMap's own rasters (and most street maps) paint water with. */
const RASTER_WATER = '#aad3df'

/**
 * The colour the map in use paints its water with, or null over a photograph:
 * the sea is in the picture, in no one colour, and a flat sheet laid on part of
 * it is the very seam this file is about.
 */
export function mapWaterColor(p: Pick<MapProvider, 'kind' | 'vector'> | null): string | null {
  if (p?.vector) {
    const style = getMapStyle(p.vector.styleId)
    return style.knobs.imagery ? null : style.palette.water
  }
  return p?.kind === 'satellite' ? null : RASTER_WATER
}

/** Whether the map is a photograph, water and all. */
export function isPhotoMap(p: Pick<MapProvider, 'kind' | 'vector'> | null): boolean {
  return p !== null && mapWaterColor(p) === null
}

/**
 * What 3D water is painted with. Null leaves it to the photograph, and only
 * where the photograph is what lies under it: a relief coloured by height or
 * slope has no sea in it, so there the water is drawn, in a photograph's blue.
 */
function drawnWaterColor(p: Pick<MapProvider, 'kind' | 'vector'> | null, photoUnder: boolean): string | null {
  return mapWaterColor(p) ?? (photoUnder ? null : getMapStyle('hybrid').palette.water)
}

const lookTint = new THREE.Color()

/**
 * Give a flat water material the map's water, in the light the map's tiles take.
 * Over a photograph the material draws nothing; the mesh stays, for picking.
 */
export function paintMapWater(
  material: THREE.MeshBasicMaterial, p: Pick<MapProvider, 'kind' | 'vector'> | null, mapTint = '#ffffff', photoUnder = true,
): void {
  const color = drawnWaterColor(p, photoUnder)
  material.visible = color !== null
  if (color) material.color.set(color).multiply(lookTint.set(mapTint))
}

/**
 * Detailed water has waves, depth and the sky in it, and the paint beyond the
 * fetched square has none of that. Close by, that is the point of it; far off the
 * waves are smaller than a pixel and all that is left is another blue with a
 * ruled edge. So it settles into the map's water over this distance, metres.
 */
export const WATER_SETTLES_M: readonly [number, number] = [60, 280]

/** What detailed water settles into: the map's colour, or over a photograph the photograph. */
export function settleMapWater(
  u: { uMapWater: { value: THREE.Color }; uMapWaterMode: { value: number } },
  p: Pick<MapProvider, 'kind' | 'vector'> | null, mapTint = '#ffffff', photoUnder = true,
): void {
  const color = drawnWaterColor(p, photoUnder)
  u.uMapWaterMode.value = color ? 1 : 2
  if (color) u.uMapWater.value.set(color).multiply(lookTint.set(mapTint))
}

export interface LevelWaterUniforms {
  /** 1 while the drape has a water colour that can be recognised (vector styles). */
  uMapWaterOn: { value: number }
  uMapWater: { value: THREE.Color }
  /** The light the map's tiles take. A paving tint on the drape is for the ground, not for this. */
  uMapLight: { value: THREE.Color }
}

export function createLevelWaterUniforms(): LevelWaterUniforms {
  return { uMapWaterOn: { value: 0 }, uMapWater: { value: new THREE.Color() }, uMapLight: { value: new THREE.Color(1, 1, 1) } }
}

/** Point the uniforms at a provider's painted water, or switch the rule off. */
export function setLevelWater(u: LevelWaterUniforms, styleId: NonNullable<MapProvider['vector']>['styleId'] | null | undefined): void {
  const style = styleId ? getMapStyle(styleId) : null
  // A photograph has no water colour to recognise, and carries its own light.
  u.uMapWaterOn.value = style && !style.knobs.imagery ? 1 : 0
  if (style) u.uMapWater.value.set(style.palette.water)
}

/**
 * Painted water ignores the relief's baked shade. Chains the material's own
 * `onBeforeCompile`; needs a mapped MeshBasicMaterial with vertex colours.
 */
export function attachLevelWater(material: THREE.MeshBasicMaterial, u: LevelWaterUniforms): void {
  const prev = material.onBeforeCompile
  const prevKey = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer)
    Object.assign(shader.uniforms, u)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uMapWaterOn;
uniform vec3 uMapWater;
uniform vec3 uMapLight;`)
      // Compared near sRGB, where the palette's neighbours are evenly apart.
      .replace('#include <color_fragment>', `#if defined( USE_MAP ) && defined( USE_COLOR_ALPHA )
	vec3 mapShade = vColor.rgb;
	if ( uMapWaterOn > 0.5 ) {
		float isWater = 1.0 - smoothstep( 0.03, 0.08, distance( sqrt( sampledDiffuseColor.rgb ), sqrt( uMapWater ) ) );
		diffuseColor.rgb = mix( diffuseColor.rgb * mapShade, sampledDiffuseColor.rgb * uMapLight, isWater );
		mapShade = vec3( 1.0 );
	}
	diffuseColor *= vec4( mapShade, vColor.a );
#else
	#include <color_fragment>
#endif`)
  }
  material.customProgramCacheKey = () => `${prevKey}+level-water`
  material.needsUpdate = true
}
