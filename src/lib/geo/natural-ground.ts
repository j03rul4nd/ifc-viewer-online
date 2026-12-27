// ─── Natural ground under the map drape ──────────────────────────────────────
//
// The vector drape paints land that has no landcover polygon in the style's
// background colour — near-white. On a city block that is right: it is paved.
// On a mountainside it is wrong in the worst way, because pale ground on a
// slope reads as SNOW. Vielha (T-363) showed it: whole hillsides of pasture
// rendered as a white sheet with pale-green blotches where OSM happened to
// have a wood or a meadow polygon.
//
// This module answers "what does unmapped, open ground look like HERE" from
// altitude and slope alone, in one illustrated palette tuned against the
// terrain, the warm facades and the terracotta roofs:
//
//   valley grass → montane pasture → dry alpine turf → warm rock → snow
//
// The terrain shader then swaps the drape's empty-land colour (and lifts its
// pale wood/grass tints) for this, per pixel, with fine noise on top so a
// meadow is never one flat green.
//
// It is a MODEL, not land cover — the same honesty note as the ecosystem
// belts. That is why it only fills what the map left empty: wherever OSM says
// what is there, OSM wins.

import { snowlineM, treelineM } from './terrain-sampling'

export interface Rgb { r: number; g: number; b: number }

/** The palette. Kept small on purpose: five tones that sit together. */
export const NATURE_TONES = {
  /** Mown valley grass and lawns: the greenest, warmest note. */
  valley: { r: 0.576, g: 0.651, b: 0.435 },
  /** Grazed montane pasture: a touch cooler and more olive. */
  pasture: { r: 0.549, g: 0.612, b: 0.420 },
  /** Dry alpine turf above the trees: khaki, losing its green. */
  alpine: { r: 0.639, g: 0.627, b: 0.486 },
  /** Bare rock and scree: warm grey, the same family as the facades. */
  rock: { r: 0.640, g: 0.608, b: 0.557 },
  /** Snow: not pure white, which would glare against the sky. */
  snow: { r: 0.945, g: 0.957, b: 0.969 },
} as const satisfies Record<string, Rgb>

/** Slope beyond which open ground shows rock rather than turf, degrees. */
export const TURF_ROCK_SLOPE_DEG = 36
/** Slope beyond which snow does not hold (it slides), degrees. */
export const SNOW_SHED_SLOPE_DEG = 42
/**
 * How far below the permanent snow line the drawn one sits, metres. The
 * permanent line (terrain-sampling) puts the Pyrenees bare all year, which is
 * true in August and false for most of the months anyone looks at them. The
 * late-spring line is the readable one: caps on the highest summits only.
 */
export const SEASONAL_SNOW_DROP_M = 520
/** Width of every transition, metres of altitude: soft, never a hard edge. */
export const BELT_BLEND_M = 140

const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => ({
  r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t,
})

export interface NatureLines {
  /** Top of the green valley floor, metres. */
  valleyTopM: number
  /** Treeline: where pasture gives way to alpine turf, metres. */
  treeM: number
  /** Where turf gives way to rock outright, metres. */
  rockM: number
  /** Drawn (seasonal) snow line, metres. */
  snowM: number
}

/** The belt edges for a latitude. */
export function natureLines(latDeg: number): NatureLines {
  const tree = treelineM(latDeg)
  const snowPermanent = snowlineM(latDeg)
  const snowM = snowPermanent - SEASONAL_SNOW_DROP_M
  return {
    valleyTopM: tree * 0.5,
    treeM: tree * 0.88,
    rockM: Math.min(snowM - 60, tree + (snowPermanent - tree) * 0.35),
    snowM,
  }
}

/**
 * Colour of open ground at an altitude and slope. Continuous in both — no
 * thresholds without a blend — so neighbouring vertices never jump, which is
 * what made the old drape read as blotches.
 */
export function naturalGroundColor(elevationM: number, slopeDeg: number, lines: NatureLines): Rgb {
  const h = BELT_BLEND_M
  let c: Rgb = NATURE_TONES.valley
  c = mix(c, NATURE_TONES.pasture, smooth(lines.valleyTopM - h, lines.valleyTopM + h, elevationM))
  c = mix(c, NATURE_TONES.alpine, smooth(lines.treeM - h, lines.treeM + h, elevationM))
  c = mix(c, NATURE_TONES.rock, smooth(lines.rockM - h, lines.rockM + h, elevationM))
  // Steep ground sheds soil at any height; how much rock shows rises with it.
  c = mix(c, NATURE_TONES.rock, 0.85 * smooth(TURF_ROCK_SLOPE_DEG - 8, TURF_ROCK_SLOPE_DEG + 10, slopeDeg))
  c = mix(c, NATURE_TONES.snow, snowCover(elevationM, slopeDeg, lines))
  return c
}

/** Snow share, 0-1: by altitude, with a soft line, and shed by steep faces. */
export function snowCover(elevationM: number, slopeDeg: number, lines: NatureLines): number {
  const byAltitude = smooth(lines.snowM - BELT_BLEND_M * 0.6, lines.snowM + BELT_BLEND_M * 0.6, elevationM)
  const holds = 1 - smooth(SNOW_SHED_SLOPE_DEG - 10, SNOW_SHED_SLOPE_DEG + 8, slopeDeg)
  return byAltitude * holds
}

/**
 * What open ground nobody mapped looks like outside a city, by the part of the world: how much
 * of it shows, and how dry it is. Where that is not known (deserts, the tropics) nothing is said.
 */
export function wildGround(region: string): { show: number; dry: number } {
  switch (region) {
    case 'mediterranean': return { show: 1, dry: 0.85 }
    case 'north-america': return { show: 0.9, dry: 0.5 }
    case 'northern-europe': return { show: 0.9, dry: 0.15 }
    case 'east-asia': return { show: 0.8, dry: 0.2 }
    default: return { show: 0, dry: 0 }
  }
}

// ── Mapped greenery on a mountain site ────────────────────────────────────────

/**
 * Colour for a vertex of a MAPPED green polygon (meadow, wood, park) on a
 * montane site, in sRGB: the open-ground colour of that spot, shifted by what
 * the polygon is, lit by a soft hillshade and mottled by fine noise.
 *
 * Without it the simple green layer is one flat, unlit, minty sheet per
 * polygon laid over a terrain that is now shaded and varied — the "patches of
 * pale green" Joel pointed at. Same palette as the ground around it, so the
 * polygon reads as a change of vegetation rather than a sticker.
 */
export function mappedGreenColor(
  open: Rgb, cover: 'forest' | 'shrub' | 'orchard' | 'park' | 'bare',
  shade: number, noise: number,
): Rgb {
  const k = COVER_SHIFT[cover]
  // Broad dry/lush drift, as in the shader: warmer and lighter where dry.
  const dry = (noise - 0.5) * 0.12
  const s = shade * (0.96 + 0.08 * noise)
  return {
    r: Math.min(1, open.r * k.r * (1 + dry * 0.9) * s),
    g: Math.min(1, open.g * k.g * (1 + dry * 0.5) * s),
    b: Math.min(1, open.b * k.b * (1 - dry * 0.6) * s),
  }
}

/** Multipliers on the open-ground colour per cover class. */
const COVER_SHIFT: Record<'forest' | 'shrub' | 'orchard' | 'park' | 'bare', Rgb> = {
  // A wood's floor under the canopy: deep and cool, so the trees on it read.
  forest: { r: 0.72, g: 0.82, b: 0.72 },
  shrub: { r: 0.86, g: 0.88, b: 0.80 },
  orchard: { r: 0.95, g: 1.0, b: 0.9 },
  // Mown and watered: the greenest note on the site.
  park: { r: 0.94, g: 1.04, b: 0.92 },
  bare: { r: 1.0, g: 1.02, b: 0.98 },
}

/** Soft hillshade from a ground gradient (dz/dx east, dz/dy north). */
export function softShade(gx: number, gy: number): number {
  const len = Math.hypot(gx, gy, 1)
  const lambert = (-gx * -0.5 - gy * 0.5 + Math.SQRT1_2) / len
  return 0.74 + 0.36 * Math.max(0, lambert)
}

/** Smooth value noise in [0, 1] on metres, ~`scaleM` blobs. */
export function groundNoise(xM: number, yM: number, scaleM = 40): number {
  const x = xM / scaleM, y = yM / scaleM
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  const h = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}
