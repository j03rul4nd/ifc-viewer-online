// ─── facade-shader ────────────────────────────────────────────────────────────
// A physically based material for the surrounding buildings.
//
// The problem it solves: every other surface in the scene is lit by one agreed
// sun — the terrain, the grass, the water, the tree canopies, the carriageways.
// The buildings were the last thing shading themselves, and a block that does
// not react to the same light as the ground it stands on is exactly what makes
// a view read as a diagram.
//
// It was originally a self-lit ShaderMaterial with its own `uSunLocal`. That was
// right when nothing else had real lighting; once the ground moved to PBR with a
// sky environment it became the second sun in a scene that had just been reduced
// to one. Now it extends MeshStandardMaterial like the surfaces do, so it picks
// up the same key light, the same sky, and received shadows for free.
//
// VERTEX COLOUR IS THE ALBEDO — storey banding, ground-floor glazing, tagged
// building colours, all baked by building-mesh. Three's own `color_fragment`
// already multiplies it into the diffuse, so almost nothing has to be injected.
//
// The one thing worth adding is roughness. building-mesh encodes glazing as
// DARKER bands, and dark-and-smooth versus pale-and-matte is precisely the
// difference between a window and a rendered wall. Deriving roughness from the
// albedo's own luminance costs three lines and is what finally makes windows
// reflect the sky instead of reading as grey paint.

import { STORE_SKIN_GLSL } from './store-skin-shader'
import * as THREE from 'three'
import { OPEN_PARS, OPEN_UNIFORMS } from './city-openness'
import type { SurfaceSun } from './surface-shaders'
import { groundLight, skyFill, sunLight, type BuildingFinish, type LightPreset } from './map-look'

// ── The look (map-look.ts) ────────────────────────────────────────────────────
// Module-level uniforms, shared by every facade material: there is one city on
// screen, and a look change must reach it in the next frame without a rebuild
// or a recompile — only these values move.
/** Exported for what stands out of a facade (house-relief-layer). */
export const FACADE_LOOK = {
  uFinishTint: { value: new THREE.Color(1, 1, 1) },
  uFinishMix: { value: 0 },
  uFinishRelief: { value: 1 },
  uWindowGlow: { value: 0 },
  uGlowColor: { value: new THREE.Color('#ffd9a0') },
  /** What the light preset does to an UNLIT surface (simple detail). */
  uLightTint: { value: new THREE.Color(1, 1, 1) },
  /** World Y of the map's ground — where the street-level wash starts. */
  uGroundY: { value: 0 },
  /** Towards the sun, world axes: what shades the UNLIT facades (simple, far cells). */
  uSunDir: { value: new THREE.Vector3(-0.38, 0.74, 0.55) },
  /** The sun on a face that meets it, and the sky on one that does not: the light the lit city is in. */
  uKeyShade: { value: new THREE.Color(1, 1, 1) },
  uSkyShade: { value: new THREE.Color(1, 1, 1) },
}

/**
 * Aim the unlit facades at the scene's sun. The lit ones follow the key light by
 * themselves; without this the far city kept a fixed north-west light and its
 * bright side was the near city's dark one.
 */
export function setFacadeSun(x: number, y: number, z: number): void {
  FACADE_LOOK.uSunDir.value.set(x, y, z).normalize()
}

/** Tell the facades where the street is (the map ground moves with placement). */
export function setFacadeGround(y: number): void {
  FACADE_LOOK.uGroundY.value = y
}

/**
 * The night light that falls ON the facades, shared by the lit and the unlit
 * material so both detail levels read the same after dark:
 *   • street level — shopfronts and street lights wash the first ~6 m warm, measured
 *     from the building's own foot: from the map's one level a street a few metres lower
 *     had a hard edge across its first floor;
 *   • landmarks — from ~40 m of REAL building height (aTopH), an uplight
 *     sheen over the facade and a lit crown over its top quarter. Without the
 *     attribute it falls back to the fragment's own height.
 * `hy`: metres over the foot of the wall. Needs: uWindowGlow, vLookN, vTopH. Zero by day.
 */
const NIGHT_WASH_GLSL = /* glsl */ `
  float lookNightWash(float hy) {
    if (uWindowGlow <= 0.0 || abs(vLookN.y) >= 0.5) return 0.0;
    float k = clamp(1.0 - hy / 7.0, 0.0, 1.0);
    float wash = k * k * smoothstep(-6.0, 0.0, hy) * 0.045;
    if (vTopH > 0.0) {
      float landmark = smoothstep(40.0, 80.0, vTopH);
      float rel = clamp(hy / vTopH, 0.0, 1.0);
      wash += landmark * 0.10 * smoothstep(0.86, 0.99, rel);
    } else {
      wash += smoothstep(35.0, 90.0, hy) * 0.03;
    }
    return wash;
  }
`

/** Vertex side of the above: world position/normal and the building height. */
const NIGHT_WASH_VERTEX_DECL = /* glsl */ `
  attribute float aTopH;
  varying float vTopH;
  varying vec3 vLookPos;
  varying vec3 vLookN;
`
const NIGHT_WASH_VERTEX_MAIN = /* glsl */ `
  vTopH = aTopH;
  vLookPos = (modelMatrix * vec4(position, 1.0)).xyz;
  vLookN = normalize(mat3(modelMatrix) * normal);
`
const NIGHT_WASH_FRAG_DECL = /* glsl */ `
  uniform float uGroundY;
  varying float vTopH;
  varying vec3 vLookPos;
  varying vec3 vLookN;
`

/** Point every facade at a finish and a light preset. Instant: uniforms only. */
export function setFacadeLook(finish: BuildingFinish, light: LightPreset, sunAltitudeDeg = light.sunAltitude): void {
  FACADE_LOOK.uFinishTint.value.set(finish.tint)
  FACADE_LOOK.uFinishMix.value = finish.tintMix
  FACADE_LOOK.uFinishRelief.value = finish.relief
  FACADE_LOOK.uWindowGlow.value = light.windowGlow
  FACADE_LOOK.uGlowColor.value.set(light.glowColor)
  // By day a plain surface gets the light it stands in; after dark the preset's own
  // tint, which was mixed by eye with the lamps that are not in any sum.
  const day = Math.min(1, Math.max(0, (1 - light.windowGlow) * 1.45))
  FACADE_LOOK.uLightTint.value.set(light.groundTint).lerp(new THREE.Color(...groundLight(light, sunAltitudeDeg)), day)
  // After dark the lit city also gets what its lamps throw back, which is in no sum: set
  // by eye so the near district does not end in a dark ring.
  const after = 1 + 0.8 * light.windowGlow * light.windowGlow
  FACADE_LOOK.uKeyShade.value.setRGB(...sunLight(light, sunAltitudeDeg)).multiplyScalar(after)
  FACADE_LOOK.uSkyShade.value.setRGB(...skyFill(light)).multiplyScalar(after)
}

/**
 * The facade at 'simple' detail: no lighting (cheap — the reason simple
 * exists), but the same finish, the same light tint as the ground and the
 * same lit windows at night, so a look reads the same at every detail level.
 * Glazing is found by luminance (the storey bands are darker), like the lit
 * material does for facades without a fabric.
 */
export function createUnlitFacadeMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true })
  material.name = 'facade-unlit'
  material.customProgramCacheKey = () => 'facade-unlit-look-10'
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, FACADE_LOOK)
    const token = '#include <color_fragment>'
    if (!shader.fragmentShader.includes(token)) {
      throw new Error('facade-shader: three no longer emits <color_fragment> (unlit)')
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        ${NIGHT_WASH_VERTEX_DECL}
        uniform vec3 uSunDir;
        uniform float uGroundY;
        uniform vec3 uKeyShade;
        uniform vec3 uSkyShade;
        varying vec3 vSunShade;
      `)
      .replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        ${NIGHT_WASH_VERTEX_MAIN}
        {
          // building-mesh bakes a fixed north-west light into unlit walls.
          // It is a known function of the normal, so it is divided out here and
          // the scene's own sun put in its place — per vertex, one quad per wall.
          float baked = abs(normal.z) < 0.5
            ? 0.42 + 0.48 * max(0.0, dot(normal.xy, vec2(-0.707, 0.707))) : 0.86;
          float key = max(0.0, dot(vLookN, uSunDir));
          // A roof sees the whole sky; a wall half of it, and less the lower it
          // stands between its neighbours.
          float deep = 1.0 - clamp((vLookPos.y - uGroundY) / 22.0, 0.0, 1.0);
          float seen = mix(0.92 - 0.42 * deep * deep, 1.0, max(0.0, vLookN.y));
          // Nothing here casts a shadow, and with every wall in full sun the far city was a
          // pale rim round the near one. In a street of ordinary width the sun comes down
          // the wall only so far: below that the houses opposite have it.
          float line = max(0.0, 17.0 - 16.0 * uSunDir.y / max(0.05, length(uSunDir.xz)));
          float reached = line > 0.0 ? 0.2 + 0.8 * smoothstep(line - 9.0, line + 7.0, vLookPos.y - uGroundY) : 1.0;
          key *= mix(reached, 0.94, max(0.0, vLookN.y));
          vSunShade = (uSkyShade * seen + uKeyShade * key) / baked;
        }
      `)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vSunShade;
        uniform vec3 uLightTint;
        // The snow that lies on roofs (ski-ground-shader) knows it by this name.
        #define uFacadeTint uLightTint
        uniform vec3 uFinishTint;
        uniform float uFinishMix;
        uniform float uFinishRelief;
        uniform float uWindowGlow;
        uniform vec3 uGlowColor;
        ${NIGHT_WASH_FRAG_DECL}
        ${NIGHT_WASH_GLSL}
        float lookHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      `)
      .replace(token, /* glsl */ `
        #include <color_fragment>
        {
          float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          float relief = mix(1.0, clamp(sqrt(lum / 0.36), 0.45, 1.3), uFinishRelief);
          vec3 c = mix(diffuseColor.rgb, uFinishTint * relief * 0.62, uFinishMix) * vSunShade;

          // Lit windows at night. Simple detail has no fabric to tell where
          // the openings are, so a window grid is laid on every WALL (never a
          // roof) in world metres: storeys of 3.1 m, bays of 3.2 m, about half
          // the panes lit at random. By day the same panes are dark glass: without
          // them the far city was grey boxes behind a line where the near one ends.
          float win = 0.0;
          if (abs(vLookN.y) < 0.5) {
            vec2 along = normalize(vec2(-vLookN.z, vLookN.x));
            vec2 g = vec2(dot(vLookPos.xz, along) / 3.2, vLookPos.y / 3.1);
            vec2 cell = floor(g);
            vec2 f = fract(g);
            float pane = step(0.33, f.x) * step(f.x, 0.67) * step(0.2, f.y) * step(f.y, 0.76);
            float lit = step(0.5, lookHash(cell + floor(vLookPos.xz * 0.05)));
            // When a cell is smaller than a couple of pixels the pattern
            // would shimmer: fade to its average density instead.
            float fine = clamp(max(fwidth(g.x), fwidth(g.y)) * 1.5 - 0.6, 0.0, 1.0);
            win = mix(pane * lit, 0.05, fine);
            float glass = mix(pane, 0.19, fine) * step(0.5, vLookPos.y - uGroundY);
            c = mix(c, c * vec3(0.30, 0.33, 0.37), glass * 0.85);
          }
          // No luminance glow here: simple-detail buildings are flat colours,
          // so a dark-painted block would read as one huge lit window.
          // Street level after dark: shopfronts and street lights wash the
          // first storeys warm, fading out by ~6 m. It is what puts the city's
          // light ON THE GROUND rather than only in its windows.
          float wash = lookNightWash(vLookPos.y - uGroundY);
          diffuseColor.rgb = c + uGlowColor * uWindowGlow * (win * 0.9 + wash);
        }
      `)
  }
  return material
}

/** The current light tint, for plain unlit layers (roads, parks, water…). */
export function currentLightTint(): THREE.Color {
  return FACADE_LOOK.uLightTint.value
}

export interface FacadeMaterialOptions {
  /**
   * Kept for callers that still pass it, and ignored: the facade is lit by the
   * scene and the sky environment now, both of which already follow the relief
   * sun. Aiming a third light here is what the rewrite removed.
   */
  sun?: SurfaceSun
}

/** Roughness of a pale, matte wall — render, stone, brick. */
const WALL_ROUGHNESS = 0.94
/** Roughness of glazing. Low, but not a mirror: architectural glass is coated. */
const GLASS_ROUGHNESS = 0.22
/**
 * Albedo luminance at which a band stops reading as glass and starts reading as
 * wall. Glazing is baked at roughly half the wall's brightness, so the midpoint
 * between them is the natural split.
 */
const GLASS_BELOW = 0.13
/**
 * Luminance band that counts as a WINDOW for night glow. Much darker than
 * GLASS_BELOW: that one only steers roughness, where a wall read as slightly
 * glossy costs nothing; for glow the same mistake lit whole Barcelona facades
 * orange. The bands are baked at about half the wall, and brick is dark itself.
 */
const GLOW_LUMA_LOW = 0.02
const GLOW_LUMA_HIGH = 0.055

/**
 * Lit facades. One material for the whole neighbourhood — the buildings are a
 * single merged geometry, so this is one draw call however many blocks there are.
 */
export function createFacadeMaterial(_opts: FacadeMaterialOptions = {}): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0,
    roughness: WALL_ROUGHNESS,
  })
  material.name = 'facade-lit'
  material.customProgramCacheKey = () => 'facade-lit-look-15'
  // 1 when the wall's metres come as small integers (geometry-pack LAYOUT), 0 as floats.
  const units = { value: 0 }
  material.userData.facadeUnits = units

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlassRoughness = { value: GLASS_ROUGHNESS }
    shader.uniforms.uWallRoughness = { value: WALL_ROUGHNESS }
    shader.uniforms.uGlassBelow = { value: GLASS_BELOW }
    Object.assign(shader.uniforms, FACADE_LOOK, OPEN_UNIFORMS)
    shader.uniforms.uFacadeUnits = units

    const emissiveToken = '#include <emissivemap_fragment>'
    if (!shader.fragmentShader.includes(emissiveToken)) {
      throw new Error('facade-shader: three no longer emits <emissivemap_fragment>')
    }

    const token = '#include <roughnessmap_fragment>'
    if (!shader.fragmentShader.includes(token)) {
      // Silent failure here would look like "the buildings just went matte"
      // after a three upgrade, which is a miserable thing to debug.
      throw new Error('facade-shader: three no longer emits <roughnessmap_fragment>')
    }

    const colorToken = '#include <color_fragment>'
    if (!shader.fragmentShader.includes(colorToken)) {
      throw new Error('facade-shader: three no longer emits <color_fragment>')
    }

    // THE PROCEDURAL FACADE. Walls that building-mesh tagged with a fabric
    // (aFacB.y > 0: a storey height) get their openings drawn here, per pixel:
    // a quad per wall instead of two per storey, and windows that line up in
    // bays, carry shutters and balconies, and stop at a party wall. Everything
    // else — roofs, the storey-banded facade used where no fabric is known —
    // arrives with the attributes at zero and is left exactly as it was.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        attribute vec4 aFacA;
        attribute vec4 aFacB;
        attribute vec4 aFacC;
        uniform float uFacadeUnits;
        varying vec4 vFacA;
        varying vec4 vFacB;
        varying vec4 vFacC;
        ${NIGHT_WASH_VERTEX_DECL}
      `)
      .replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        vFacA = aFacA * mix(1.0, 0.01, uFacadeUnits);
        vFacB = aFacB * mix(1.0, 1.0 / 1024.0, uFacadeUnits);
        vFacC = aFacC * mix(vec4(1.0), vec4(1.0, 1.0, 1.0, 64.0), uFacadeUnits);
        ${NIGHT_WASH_VERTEX_MAIN}
      `)

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        uniform float uGlassRoughness;
        uniform float uWallRoughness;
        uniform float uGlassBelow;
        uniform vec3 uFinishTint;
        uniform float uFinishMix;
        uniform float uFinishRelief;
        uniform float uWindowGlow;
        uniform vec3 uGlowColor;
        uniform vec3 uSunDir;
        ${NIGHT_WASH_FRAG_DECL}
        ${NIGHT_WASH_GLSL}
        varying vec4 vFacA;
        varying vec4 vFacB;
        varying vec4 vFacC;
        ${OPEN_PARS}
        float facHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        // Share of a pixel of width w that [-hw, hw] covers around x. The width
        // is handed in: taking fwidth of a REPEATED coordinate spikes at every
        // repeat and drew a dotted line down each bay.
        float facCover(float x, float hw, float w) { return clamp((hw - abs(x)) / w + 0.5, 0.0, 1.0); }
        // A stripe pattern that fades to its average once it is finer than a pixel,
        // instead of shimmering into moire across a whole street.
        float facStripes(float x, float w, float duty) {
          return mix(step(1.0 - duty, fract(x)), duty, clamp(w * 1.5, 0.0, 1.0));
        }
      `)
      .replace(colorToken, /* glsl */ `
        #include <color_fragment>
        float facRough = -1.0;
        float facGlow = 0.0;   // 1 where a pane is lit from inside (night)
        float facGlass = 0.0;  // 1 where the sky shows in a pane
        vec3 facLamp = vec3(1.0); // what the light behind a pane does to the look's own
        if (vFacB.y > 0.0) {
          float u = vFacA.x, h = vFacA.y, L = vFacA.z, top = vFacA.w;
          float G = vFacB.x, S = vFacB.y, bw = vFacB.z, ww = abs(vFacB.w); // below 0: the street door is a body too
          float wu = max(fwidth(u), 1e-4), wh = max(fwidth(h), 1e-4);
          vec3 wall = diffuseColor.rgb;
          vec3 col = wall;
          float rough = uWallRoughness;
          vec3 iron = vec3(0.10, 0.11, 0.115);
          // The kind and the seed ride one float as kind + (n + 0.5) / 256.
          // BOTH ARE READ BACK AS INTEGERS: an interpolated constant is only
          // constant to the last few bits, and the hash below multiplies those
          // bits by 43758 — that was the speckle on every pane.
          float code = floor(vFacC.w), style = floor(code / 8.0);
          float kind = code - 8.0 * style;              // 0 windows, 1 balconies, 2 curtain wall; 3 more for a mountain house
          float seed = floor(fract(vFacC.w) * 256.0);
          // A mountain house (alpine-houses): 3 more, a stone foot and boards over it.
          // 6 and 7: balconies that are bodies (house-relief), of a town and of a mountain
          // house. Their doors are drawn here, they are not.
          // Pattern 4: a framed window in a wall of concrete panels, one to a bay and a storey. 5: in plain render.
          // 6 and 7 (street-forms): walls of small tiles, with a band of glass to a bay or a framed window.
          bool panels = style > 3.5 && style < 4.5, tiled = style > 5.5, estate = style > 3.5;
          if (estate) style = tiled && style < 6.5 ? 2.0 : 1.0;
          bool built = kind > 5.5;
          if (built) kind = kind > 6.5 ? 4.0 : 1.0;
          bool alpine = kind > 2.5;
          if (alpine) {
            kind -= 3.0;
            iron = vec3(0.23, 0.145, 0.09);
            float fine = 1.0 - smoothstep(0.05, 0.22, max(wu, wh));
            // Rubble in courses, wherever the wall is stone: the foot, and what shows of the footing on the low side.
            float row = floor(h / 0.27), stoneU = u / 0.52 + facHash(vec3(row, seed, 1.0)) * 7.0;
            vec3 rubble = mix(vec3(0.36, 0.335, 0.30), vec3(0.50, 0.465, 0.41), mix(0.5, facHash(vec3(floor(stoneU), row, seed)), fine));
            vec2 joint = abs(vec2(fract(stoneU), fract(h / 0.27)) - 0.5);
            rubble *= 1.0 - 0.30 * fine * smoothstep(0.40, 0.49, max(joint.x, joint.y));
            bool boards = wall.r > wall.b * 1.65;
            bool allStone = wall.r < 0.60 && !boards;
            if (boards) wall *= 1.0 - fine * (0.16 * facStripes(u * 5.5, wu * 5.5, 0.86) - 0.10 * (facHash(vec3(floor(u * 5.5), seed, 4.0)) - 0.5));
            float foot = 1.0 - smoothstep(G - 0.10 - wh, G - 0.10 + wh, h);
            wall = allStone ? rubble * 1.08 : mix(wall, rubble, foot);
            col = wall;
            // The beam the timber stands on.
            col = mix(col, iron * 1.15, facCover(h - G, 0.13, wh) * (allStone ? 0.0 : 1.0));
          }

          // Render weathers darker towards the street and catches the sky at the top.
          col *= mix(0.94, 1.03, clamp(h / max(top, 1.0), 0.0, 1.0));
          // Forty years of sun and rain: slow, wide and faint, never a texture.
          col *= 1.0 + 0.028 * sin(u * 0.41 + seed + 1.7 * sin(h * 0.27 + seed)) * sin(h * 0.33 + seed * 0.7) + 0.015 * sin(u * 1.3 + h * 0.21 + seed * 2.0);
          // The ground floor is stone or a darker render, on a plinth.
          float based = kind < 2.0 && !estate ? step(0.45, facHash(vec3(seed, 1.0, 6.0))) : 0.0;
          if (h < G) col *= mix(0.95, 0.80, based);
          // What it is built of, at arm's length and gone within a street: courses of
          // brick on a red wall, blocks on a stone base. Each is its own mean from afar.
          float close = max(wu, wh);
          if (close < 0.16 && wall.r > wall.b * 2.1) {
            float fine = 1.0 - smoothstep(0.012, 0.04, close), rows = 1.0 - smoothstep(0.05, 0.16, close);
            float course = floor(h / 0.075);
            vec2 q = vec2(u / 0.25 + 0.5 * mod(course, 2.0), h / 0.075);
            vec2 c = abs(fract(q) - 0.5);
            col *= 1.0 + 0.30 * fine * (facHash(vec3(floor(q.x), course, seed)) - 0.5);
            col = mix(col, vec3(0.42, 0.39, 0.35) * 0.9, 0.55 * fine * max(facCover((c.x - 0.5) * 0.25, 0.006, wu), facCover((c.y - 0.5) * 0.075, 0.006, wh)));
            col *= 1.0 + 0.10 * rows * (facHash(vec3(floor(h / 0.6), floor(u / 1.4), seed)) - 0.5);
          } else if (h < G && based > 0.5 && close < 0.30) {
            float seen = 1.0 - smoothstep(0.06, 0.30, close), course = floor(h / 0.46);
            vec2 q = vec2(u / 0.95 + 0.5 * mod(course, 2.0), h / 0.46);
            vec2 c = abs(fract(q) - 0.5);
            col *= 1.0 + 0.09 * seen * (facHash(vec3(floor(q.x), course, seed + 4.0)) - 0.5);
            col *= 1.0 - 0.26 * seen * max(facCover((c.x - 0.5) * 0.95, 0.014, wu), facCover((c.y - 0.5) * 0.46, 0.014, wh));
          }
          if (tiled && close < 0.30) {
            // Tiles a finger high, twice as long, no two fired alike; laid in fields with a soft joint round each.
            float fine = 1.0 - smoothstep(0.006, 0.026, close), field = 1.0 - smoothstep(0.03, 0.22, close);
            float row = floor(h / 0.053), pu = u / 0.103 + 0.5 * mod(row, 2.0);
            vec2 t = vec2(fract(pu) - 0.5, fract(h / 0.053) - 0.5);
            col *= 1.0 + 0.20 * fine * (facHash(vec3(floor(pu), row, seed)) - 0.5);
            col = mix(col, mix(col * 0.72, vec3(0.42, 0.41, 0.39), 0.35), 0.6 * fine * max(facCover((abs(t.x) - 0.5) * 0.103, 0.004, wu), facCover((abs(t.y) - 0.5) * 0.053, 0.004, wh)));
            float fw = bw > 0.0 ? bw : 3.2, fv = h < G ? h : mod(h - G, S);
            col *= 1.0 + 0.05 * field * (facHash(vec3(floor(u / fw), floor(h / S), seed + 2.0)) - 0.5);
            col *= 1.0 - 0.26 * field * max(facCover((abs(fract(u / fw) - 0.5) - 0.5) * fw, 0.011, wu), facCover(fv - 0.02, 0.012, wh));
          }
          col *= 1.0 - 0.14 * facCover(h, 0.62, wh) + 0.07 * facCover(h - 0.62, 0.05, wh);
          // String course: the slab edge of every storey, faint.
          if (h > G - 0.2 && h < top - 1.4) {
            float fv = mod(h - G + 0.06, S);
            col *= 1.0 - 0.07 * facCover(fv - 0.06, 0.06, wh);
          }
          if (panels) {
            // Cast in moulds and hung by crane: each its own shade of the mix, sealed along the edges.
            float pw = bw > 0.0 ? bw : 3.0, row = h < G ? -1.0 : floor((h - G) / S), pv = h < G ? h - G : mod(h - G, S);
            float pu = (fract(u / pw + 0.5) - 0.5) * pw;
            col *= 1.0 + 0.055 * (facHash(vec3(floor(u / pw), row, seed + 5.0)) - 0.5);
            col *= 1.0 - 0.30 * max(facCover(pu, 0.016, wu), max(facCover(pv, 0.018, wh), facCover(pv - S, 0.018, wh)));
          }
          // Cornice: a pale lip that shades the wall under it, then the parapet
          // and its coping.
          float under = top - 0.98 - h;
          col *= 1.0 + 0.10 * facCover(under + 0.12, 0.10, wh) - 0.26 * step(0.0, under) * (1.0 - smoothstep(0.02, 0.34 + wh, under));
          col *= 1.0 + 0.08 * facCover(h - (top - 0.07), 0.09, wh) - 0.10 * facCover(h - (top - 0.20), 0.04, wh);

          if (bw > 0.0 && h > 0.0 && h < top - 1.1) {
            float bayId = floor(u / bw);
            float cu = (fract(u / bw) - 0.5) * bw;       // metres from the bay's axis
            // Some fronts carry their bays on pilasters.
            if (kind < 2.0 && !tiled && h > G && style < 2.0 && facHash(vec3(seed, 8.0, 2.0)) > 0.68)
              col *= 1.0 + 0.09 * facCover(abs(cu) - bw * 0.5, 0.17, wu) - 0.14 * facCover(abs(cu) - bw * 0.5 + 0.21, 0.05, wu);
            float ends = step(0.45, u) * step(u, L - 0.45);
            // 0 while a window has pixels to spend, 1 once a bay is about two
            // pixels: from there the wall carries the windows' average tone.
            float far = smoothstep(0.22, 0.6, max(wu / bw, wh / S));
            // Coated glass by day. What it shows is the sky or the street over
            // the way, by the angle it is seen at: added below, in facGlass.
            vec3 glassC = vec3(0.105, 0.125, 0.14);
            // One bay of the ground floor is the street door, shops or no shops.
            bool door = vFacB.w > 0.0 && kind < 2.0 && h < G && L > bw * 1.5 && bayId == floor(facHash(vec3(seed, 3.0, 5.0)) * floor(L / bw + 0.5));
            bool shopfront = door || (kind < 2.0 && !alpine && G > 3.3 && h < G);

            // DEPTH, WITHOUT GEOMETRY. How far the line of sight slides along the
            // wall per metre it goes in; panes, shutters, railings and slabs are
            // read where that line meets their own plane. It costs one ratio, and
            // it is what a window has that a sticker has not. Folds flat once a
            // pixel is wider than a reveal.
            float near = 1.0 - smoothstep(0.035, 0.11, max(wu, wh));
            vec3 Nw = normalize(vLookN), Tw = vec3(Nw.z, 0.0, -Nw.x);
            vec3 eye = normalize(cameraPosition - vLookPos);
            float facing = max(dot(eye, Nw), 0.0);
            vec2 slide = clamp(vec2(dot(eye, Tw), eye.y) / max(facing, 0.12), -4.0, 4.0) * near;
            // The same ratio for the sun; zero on a face it does not reach.
            float sunN = dot(uSunDir, Nw);
            float sunny = smoothstep(0.02, 0.14, sunN) * near;
            vec2 sunSlide = clamp(vec2(dot(uSunDir, Tw), uSunDir.y) / max(sunN, 0.12), -4.0, 4.0);

            float open = 0.0, avg = 0.0;
            vec3 fill = glassC, fillAvg = mix(glassC, wall, 0.25);
            float fillRough = uGlassRoughness;
            float r = facHash(vec3(bayId, (h < G ? -1.0 : floor((h - G) / S)) + 7.0, seed));
            float lit = 1.0;                            // how bright the room behind is, by place
            float shadeAll = 1.0;                       // shadow of what stands out of the wall

            if (shopfront) {
              // One wide opening per bay between stone piers, a fascia over it
              // and a stall riser under it. One in four has its shutter down.
              float halfW = door ? min(0.95, bw * 0.3) : max(0.6, min(bw * 0.5 - 0.42, 1.9));
              float foot = door ? -0.2 : 0.35;
              float halfH = ((door ? min(G - 0.55, 3.0) : min(G - 0.9, 4.2)) - foot) * 0.5;
              float y = h - (foot + halfH);
              open = facCover(cu, halfW, wu) * facCover(y, halfH, wh) * ends;
              avg = 0.55;
              float d = 0.32;
              float cp = cu - slide.x * d, yp = y - slide.y * d;
              float pane = facCover(cp, halfW, wu) * facCover(yp, halfH, wh);
              float shut = door ? 0.0 : step(r, 0.25);
              float bars; vec3 glass;
              if (door) {
                // Two leaves of dark wood under a fanlight.
                float leafIn = facCover(abs(cp) - halfW * 0.5, halfW * 0.5 - 0.10, wu) * max(facCover(yp + halfH - 0.62, 0.34, wh), facCover(yp + halfH - 1.75, 0.50, wh));
                glass = mix(vec3(0.115, 0.075, 0.05), vec3(0.20, 0.13, 0.085), leafIn * near);
                float fan = smoothstep(0.0, 0.05, yp + halfH - 2.55);
                glass = mix(glass, glassC, fan);
                bars = max(facCover(cp, 0.02, wu), facCover(yp + halfH - 2.52, 0.05, wh)) * near;
                fillRough = mix(0.6, uGlassRoughness, fan);
              } else {
                // THE ROOM BEHIND, met by the line of sight: floor, ceiling, side walls
                // and a back wall with goods on it. From afar, its average.
                float roomH = foot + 2.0 * halfH, room = 3.6;
                vec2 at = vec2(cp, h - slide.y * d);
                float tx = abs(slide.x) > 0.01 ? (halfW + 0.3 - at.x * -sign(slide.x)) / abs(slide.x) : 9.0;
                float ty = slide.y > 0.01 ? at.y / slide.y : slide.y < -0.01 ? (roomH - at.y) / -slide.y : 9.0;
                float hit = min(room, min(max(tx, 0.0), max(ty, 0.0)));
                vec2 in2 = at - slide * hit;
                float back = step(room - 0.01, hit), lid = (1.0 - back) * step(ty, tx) * step(slide.y, 0.0);
                float shelf = facHash(vec3(floor(in2.x * 2.6), floor(in2.y * 2.2), seed + bayId));
                float shelves = back * step(0.35, in2.y) * step(in2.y, 2.3);
                vec3 paint = mix(vec3(0.30, 0.27, 0.23), vec3(0.24, 0.27, 0.29), r);
                vec3 goods = mix(vec3(0.34, 0.20, 0.12), vec3(0.16, 0.24, 0.28), shelf) * (0.5 + shelf);
                vec3 inside = mix(paint * mix(0.55, 1.0, back), goods, shelves * 0.75) * mix(0.55, 1.1, clamp(in2.y / roomH, 0.0, 1.0)) + lid * 0.22;
                inside = mix(vec3(0.20, 0.185, 0.165), inside, near);
                // Squared: after dark the goods must stand out of the light, or the shop is a lamp.
                lit = mix(1.0, dot(inside * inside, vec3(4.2)), near);
                // By day the room is a stop or two darker than the street.
                glass = mix(inside * 0.38, vec3(0.36, 0.37, 0.37) * (0.84 + 0.16 * facStripes(h * 7.0, wh * 7.0, 0.5)), shut);
                // Glazing bars: a transom at door height and the door's edge.
                bars = max(max(facCover(h - slide.y * d - 2.35, 0.035, wh), facCover(abs(cp) - halfW * 0.38, 0.03, wu)),
                  1.0 - facCover(cp, halfW - 0.05, wu) * facCover(yp, halfH - 0.05, wh)) * (1.0 - shut);
                fillRough = mix(uGlassRoughness, 0.55, shut);
              }
              glass = mix(glass, iron, bars * 0.85);
              glass *= 1.0 - 0.42 * sunny * (1.0 - facCover(cp + sunSlide.x * d, halfW, 0.05) * facCover(yp + sunSlide.y * d, halfH, 0.05));
              fill = mix(wall * (yp > halfH ? 0.42 : 0.72), glass, pane);
              // AN AWNING over one shop in three, let down over the glass: cloth lit on
              // its slope, a scalloped front edge, and its shade on what is under it.
              float hang = min(G - 0.50, 3.65), drop = 1.0;
              float shady = door || shut > 0.5 ? 0.0 : step(facHash(vec3(bayId, seed, 11.0)), 0.34) * (1.0 - far);
              float awn = shady * facCover(cu, halfW + 0.20, wu) * facCover(h - hang + drop * 0.5, drop * 0.5, wh);
              if (shady > 0.0) {
                float t = clamp((hang - h) / drop, 0.0, 1.0);
                float dye = facHash(vec3(floor(bayId / 2.0), 5.0, seed));
                vec3 cloth = dye < 0.24 ? vec3(0.055, 0.115, 0.080) : dye < 0.46 ? vec3(0.240, 0.048, 0.040) : dye < 0.64 ? vec3(0.045, 0.080, 0.165) : dye < 0.82 ? vec3(0.44, 0.30, 0.115) : vec3(0.46, 0.43, 0.37);
                cloth = mix(cloth, vec3(0.55, 0.52, 0.46), step(0.55, facHash(vec3(seed, bayId, 21.0))) * facStripes(cu * 2.6, wu * 2.6, 0.5));
                cloth *= mix(1.18, 0.94, t) * (1.0 - 0.30 * smoothstep(0.80 - wh, 0.80 + wh, t));
                float under = shady * (1.0 - smoothstep(0.0, 1.5, hang - drop - h)) * step(h, hang) * facCover(cu, halfW + 0.35, 0.3);
                fill = mix(fill * (1.0 - 0.45 * under), cloth, awn);
                col = mix(col * (1.0 - 0.35 * under), cloth, awn);
                fillRough = mix(fillRough, 0.9, awn);
              }
              // Fascia: a flat board over the opening, with its own shadow line.
              float board = facCover(h - (min(G - 0.9, 4.2) + 0.38), 0.24, wh) * facCover(cu, bw * 0.5 - 0.22, wu) * ends * (door ? 0.0 : 1.0);
              col = mix(col, mix(wall * 0.62, vFacC.rgb * 0.9, step(0.5, facHash(vec3(bayId, seed, 2.0)))), board * (1.0 - far) * (1.0 - awn));
              // A lit shop is brighter under its ceiling and never one flat slab.
              facGlow = open * pane * (door ? 0.25 : 1.0) * (1.0 - shut) * (1.0 - 0.85 * bars) * (0.34 + 0.40 * r) * lit * (1.0 - awn);
              facGlow += board * (1.0 - far) * (1.0 - awn) * 0.30 * step(0.66, r);
              facLamp = mix(vec3(1.02, 1.05, 1.25), vec3(0.72, 1.18, 3.80), step(0.62, facHash(vec3(bayId, 13.0, seed))));
              facGlass = open * pane * (1.0 - shut) * (door ? 0.2 : 1.0) * (1.0 - bars) * (1.0 - awn);
            } else if (kind >= 2.0) {
              // CURTAIN WALLS, four ways: ribbons of glass between spandrels, glass from
              // floor to floor, upright piers, and a grid of deep square openings.
              float k = h < G ? 0.0 : floor((h - G) / S) + 1.0;
              float H = h < G ? G : S;
              float y = (h < G ? h : (h - G) - (k - 1.0) * S);
              bool ribbon = style < 0.5, sheer = style > 0.5 && style < 1.5, piers = style > 1.5 && style < 2.5;
              float sill = ribbon ? 0.85 : sheer ? 0.30 : piers ? 0.20 : 0.70;
              float lintel = ribbon ? 0.80 : sheer ? 0.12 : piers ? 0.20 : 0.55;
              float halfH = (H - sill - lintel) * 0.5;
              float yc = y - (sill + halfH);
              float halfW = ribbon || sheer ? bw : piers ? bw * 0.5 - 0.34 : bw * 0.5 - 0.42;
              float d = ribbon ? 0.16 : sheer ? 0.05 : 0.38;
              open = facCover(yc, halfH, wh) * facCover(cu, halfW, wu) * ends;
              avg = 2.0 * halfH / H * min(1.0, 2.0 * halfW / bw);
              // The glass sits back behind the slab edge and the pier: it takes their shadow.
              float cp = cu - slide.x * d, yp = yc - slide.y * d;
              float pane = facCover(yp, halfH, wh) * facCover(cp, halfW, wu);
              // Mullions: the bay's own, and on a sheer front one more between.
              float mull = ribbon || sheer ? 1.0 - facCover(cu, bw * 0.5 - (sheer ? 0.035 : 0.05), wu) : facCover(cp, 0.035, wu);
              if (sheer) mull = max(mull, 0.8 * facCover(cu, 0.03, wu));
              // A tower's glass has a tint of its own: neutral, blue, green or bronze.
              float dye = facHash(vec3(seed, 17.0, 3.0));
              vec3 tinted = glassC * (dye < 0.35 ? vec3(0.95, 1.0, 1.02) : dye < 0.65 ? vec3(0.62, 0.95, 1.30) : dye < 0.82 ? vec3(0.70, 1.10, 1.02) : vec3(1.35, 1.02, 0.72)) * (sheer ? 1.1 : 1.0);
              // Blinds: pane by pane the band is never one ink.
              float drawn = r > 0.62 ? (sheer ? 0.16 : 0.30) * step(halfH * (1.0 - 2.6 * (r - 0.62)), yp) : 0.04;
              fill = mix(mix(tinted * (0.9 + 0.35 * r), vec3(0.42, 0.41, 0.38), drawn), mix(wall * 0.8, iron, sheer ? 0.55 : 0.0), mull * 0.85);
              float reached = (ribbon || sheer ? 1.0 : facCover(cp + sunSlide.x * d, halfW, 0.06)) * smoothstep(0.03, -0.03, yp + sunSlide.y * d - halfH);
              fill *= 1.0 - 0.42 * sunny * (1.0 - reached);
              fill = mix(wall * (yp > halfH ? 0.45 : yp < -halfH ? 0.92 : 0.62), fill, pane);
              if (piers) col *= 1.0 + 0.10 * facCover(abs(cu) - bw * 0.5, 0.22, wu);
              fillAvg = mix(tinted * 1.35, wall, sheer ? 0.12 : 0.28);
              // Offices go dark a floor or a corner at a time.
              float busy = facHash(vec3(k, floor(bayId / 5.0), seed + 41.0));
              facGlow = open * pane * (1.0 - mull) * (h < G ? 0.8 : step(0.46, busy)) * (0.35 + 0.65 * step(0.22, r)) * (0.55 + 0.45 * smoothstep(-halfH, halfH, yp));
              facLamp = mix(vec3(0.60, 1.12, 4.10), vec3(0.92, 1.22, 2.60), step(0.50, facHash(vec3(k, seed, 23.0))));
              facGlass = open * pane * (1.0 - mull) * (sheer ? 1.15 : 1.0);
            } else {
              float k = h < G ? -1.0 : floor((h - G) / S);
              float H = h < G ? G : S;
              float y = h < G ? h : (h - G) - k * S;      // metres into the storey
              bool french = kind >= 1.0 && h >= G;
              bool shuttered = style < 0.5, sash = style > 0.5 && style < 1.5, band = style > 1.5 && style < 2.5, plain = style > 2.5;
              float halfW = band ? max(0.6, bw * 0.5 - 0.20) : min(plain ? ww * 1.12 : ww, bw * 0.66) * 0.5;
              // French doors behind a balcony; elsewhere a window on its sill.
              float sill = french ? 0.12 : band ? 0.95 : plain ? 0.45 : 0.88;
              float halfH = (french ? min(H - 0.62, 2.35) : band ? min(H - 1.6, 1.35) : plain ? min(H - 0.95, 2.05) : min(H - 1.45, 1.6)) * 0.5;
              float wy = y - (sill + halfH);
              open = facCover(cu, halfW, wu) * facCover(wy, halfH, wh) * ends;
              avg = 4.0 * halfW * halfH / (bw * H);
              float d = 0.20;
              float cp = cu - slide.x * d, yp = wy - slide.y * d;
              float pane = facCover(cp, halfW, wu) * facCover(yp, halfH, wh);
              // A pale surround, the stone or painted trim nearly every facade has.
              float trim = facCover(cu, halfW + 0.13, wu) * facCover(wy, halfH + 0.13, wh) * ends - open;
              col *= 1.0 + (shuttered ? 0.10 : sash ? 0.17 : 0.0) * max(0.0, trim) * (1.0 - far);
              if (!french) {
                // The sill: a ledge that catches the light and drips a shadow.
                float across = facCover(cu, halfW + 0.16, wu) * ends * (1.0 - far);
                col *= 1.0 + across * (0.16 * facCover(y - sill + 0.05, 0.05, wh) - 0.24 * (1.0 - smoothstep(0.10, 0.30, sill - y)) * step(y, sill - 0.10));
              }
              // A quarter closed, a quarter half open, some with a pale curtain.
              // The shutter leans to the wall's own tone: it is painted with it.
              vec3 shutter = mix(vFacC.rgb, wall, 0.45) * (0.82 + 0.18 * facStripes(h * 9.0, wh * 9.0, 0.55));
              float leaf = !shuttered ? 0.0 : r < 0.26 ? 1.0 : r < 0.5 ? step(halfW * 0.52, abs(cp)) : 0.0;
              // Without shutters, a roller blind let down some of the way.
              vec3 glass = r > 0.74 ? mix(glassC, wall, 0.30) : glassC * (0.85 + 0.5 * r);
              if (!shuttered && r < 0.42) glass = mix(glass, vec3(0.50, 0.48, 0.43), 0.75 * smoothstep(-wh, wh, yp - halfH + 4.0 * halfH * r));
              // The frame round the panes and what divides them.
              float split = band ? facCover(abs(cp) - halfW * 0.36, 0.03, wu) : sash ? max(facCover(cp, 0.03, wu), facCover(yp - halfH * 0.25, 0.04, wh)) : plain ? facCover(cp - halfW * 0.3, 0.03, wu) : facCover(cp, 0.035, wu);
              float bars = max(split, 1.0 - facCover(cp, halfW - 0.055, wu) * facCover(yp, halfH - 0.055, wh)) * (1.0 - leaf);
              vec3 frameC = sash ? vec3(0.64, 0.63, 0.60) : plain ? iron * 1.6 : band ? vec3(0.42, 0.43, 0.43) : mix(wall, vec3(0.50), 0.4);
              fill = mix(mix(glass, frameC, bars * mix(0.55, 0.9, near)), shutter, leaf);
              fillAvg = mix(glassC, wall, 0.36);
              fillRough = mix(uGlassRoughness, 0.7, max(leaf, bars));
              // Some homes are lit, most are not: a fully lit block reads as
              // an office tower, a random half as a neighbourhood at night.
              facGlow = open * pane * (1.0 - leaf) * (1.0 - bars * near) * step(0.58, facHash(vec3(k, bayId, seed + 31.0))) * (0.55 + 0.75 * r);
              facLamp = r < 0.12 ? vec3(0.55, 0.92, 2.60) : r < 0.55 ? vec3(1.10, 0.92, 0.70) : r < 0.85 ? vec3(1.0) : vec3(0.92, 1.18, 2.30);
              facGlass = open * pane * (1.0 - leaf) * (1.0 - bars);
              if (tiled && k > 0.5 && h < 31.0 && bayId == floor(facHash(vec3(seed, 21.0, 2.0)) * floor(L / bw + 0.5))) {
                // The red mark on the pane the fire brigade comes in by, on every floor from the third.
                float t = (yp + 0.32) / 0.2;
                float mark = near * pane * step(0.0, t) * step(t, 1.0) * facCover(cp - halfW * 0.5, 0.115 * t, wu);
                fill = mix(fill, vec3(0.42, 0.018, 0.016), mark); facGlow *= 1.0 - 0.8 * mark; facGlass *= 1.0 - 0.7 * mark;
              }
              // The lintel's shadow on the pane: what sets a window INTO a wall.
              // Real light once the reveal is resolved, a soft band before that.
              float reached = facCover(cp + sunSlide.x * d, halfW, 0.05) * facCover(yp + sunSlide.y * d, halfH, 0.05);
              fill *= 1.0 - mix(0.45 * (1.0 - smoothstep(0.0, 0.42, halfH - wy)), 0.5 * (1.0 - reached) * sunny + 0.25 * (1.0 - smoothstep(0.0, 0.5, halfH - yp)), near);
              fill = mix(wall * (yp > halfH ? 0.45 : yp < -halfH ? 0.98 : 0.70), fill, pane);

              if (kind >= 1.0 && !built && h > G - 2.6) {
                // A BALCONY: a slab and an iron railing half a metre out from the
                // wall, met by the line of sight where they really are.
                float P = 0.55 * near;
                float reach = halfW + 0.32;
                float ur = u + slide.x * P, hr = h + slide.y * P - G;
                float cr = (fract(ur / bw) - 0.5) * bw;
                float across = facCover(cr, reach, wu) * step(0.45, ur) * step(ur, L - 0.45) * (1.0 - far) * step(-0.1, hr) * step(hr, top - G - 2.0);
                float yr = mod(hr + 0.14, S) - 0.14;       // 0 at this storey's floor
                // Its shadow, on the wall and on whatever hangs below it.
                float below = H - y;
                float fall = mix(0.55, clamp(0.55 * sunSlide.y, 0.2, 1.7), sunny);
                float cs = cu + sunSlide.x * sunny * min(0.55, below / max(sunSlide.y, 0.3));
                shadeAll = 1.0 - 0.40 * mix(0.7, 1.0, sunny) * (1.0 - far) * ends * facCover(cs, reach, 0.06 + wu) * (1.0 - smoothstep(fall - 0.05 - (1.0 - sunny) * 0.45, fall + 0.05 + wh, below)) * step(h, top - 2.4);
                col = mix(col, fill, open); rough = mix(rough, fillRough, open);
                fill = col; fillRough = rough; open = 0.0;
                // Seen from below, the underside of the slab hides the wall above
                // it; seen from above, its top hides the wall below.
                float o1 = h > G && slide.y < -0.02 ? (y + 0.02) / -slide.y : 9.0;
                float o2 = slide.y > 0.02 && h + below < top - 2.0 ? (H - y - 0.06) / slide.y : 9.0;
                float hit = min(o1, o2);
                float ch = (fract((u + slide.x * hit) / bw) - 0.5) * bw;
                float lid = near * step(hit, P) * facCover(ch, reach, wu) * ends;
                col = mix(col, wall * (o1 < o2 ? 0.46 : 0.92), lid);
                float rail = across * facCover(yr - 0.56, 0.48, wh);
                float ironBars = max(alpine ? facStripes(ur * 5.0, wu * 5.0, 0.72) : facStripes(ur * 8.0, wu * 8.0, 0.24), max(facCover(yr - 1.02, 0.035, wh), facCover(yr - 0.13, 0.03, wh)));
                float slab = across * facCover(yr + 0.02, 0.08, wh);
                float over = max(rail * ironBars, slab);
                col = mix(mix(col, iron, rail * ironBars), wall * 1.05, slab);
                rough = mix(rough, 0.6, over);
                facGlow *= (1.0 - over) * (1.0 - lid); facGlass *= (1.0 - over) * (1.0 - lid);
                shadeAll = mix(shadeAll, 1.0, max(over, lid));
                fillAvg = mix(glassC, wall, 0.34);
              }
            }
            // The sky in the glass. Every pane hangs a little off true, so no two
            // in a row show the same piece of it.
            float up = -eye.y + 2.0 * facing * Nw.y + (facHash(vec3(r, bayId, seed + 9.0)) - 0.5) * 0.22;
            float sheen = 0.14 + 0.62 * pow(1.0 - facing, 5.0);
            facGlass *= (1.0 - far) * sheen;
            // What stands over the way, and the sky above it: the higher the pane, the
            // lower that skyline. Nobody knows its true shape, so it steps by the bay.
            float skyline = 0.62 - h * 0.022 + 0.16 * (facHash(vec3(floor((u + slide.x * 2.0) / 7.0), seed, 3.0)) - 0.5);
            vec3 over2 = mix(vec3(0.075, 0.07, 0.065), vec3(0.19, 0.175, 0.155), smoothstep(-0.2, skyline, up));
            vec3 sky = mix(over2, mix(vec3(0.56, 0.64, 0.74), vec3(0.28, 0.42, 0.62), smoothstep(0.1, 0.8, up)), smoothstep(skyline - 0.03, skyline + 0.03, up));
            col = mix(col, fill, open * (1.0 - far));
            rough = mix(rough, fillRough, open * (1.0 - far));
            col = mix(col, sky, facGlass) * shadeAll;
            // The far wall: the same ink, spread evenly.
            col = mix(col, mix(wall, fillAvg, avg), far * ends);
            facGlow = mix(facGlow, avg * 0.35, far);
          }
          // Occlusion at the foot of the wall, a storey high: light does not undo
          // it. Below grade it stays there, so a wall that shows on the low side
          // of a slope reads as a plinth.
          float foot = 1.0 - clamp(h / 3.2, 0.0, 1.0);
          col *= 1.0 - 0.30 * foot * foot;
          diffuseColor.rgb = col;
          facRough = rough;
${STORE_SKIN_GLSL}        } else if (vFacB.x > 0.0) {
          // A FLAT ROOF, in metres of its own (vFacA.xy): tiled terrace, gravel
          // or rolled membrane. Each pattern ends in its own mean from afar.
          vec2 p = vFacA.xy, w = max(fwidth(p), 1e-4);
          float wide = max(w.x, w.y);
          float t = 1.0 + 0.05 * sin(p.x * 0.55 + vFacA.z + 1.6 * sin(p.y * 0.31)) * sin(p.y * 0.62 + vFacA.z * 1.7);
          t += 0.03 * sin(p.x * 1.9 + p.y * 1.1 + vFacA.z) * (1.0 - smoothstep(0.4, 1.2, wide));
          if (vFacB.x < 1.5) {
            // Fired tiles, 30 cm, with an expansion joint every six.
            float fine = 1.0 - smoothstep(0.05, 0.12, wide), big = 1.0 - smoothstep(0.25, 0.8, wide);
            vec2 c = abs(fract(p / 0.3) - 0.5) * 0.3, j = abs(fract(p / 3.6) - 0.5) * 3.6;
            t *= 1.0 + 0.10 * (facHash(vec3(floor(p / 0.3), 3.0)) - 0.5) * fine;
            t *= 1.0 - 0.14 * fine * max(facCover(c.x - 0.15, 0.008, w.x), facCover(c.y - 0.15, 0.008, w.y));
            t *= 1.0 - 0.17 * big * max(facCover(j.x - 1.8, 0.035, w.x), facCover(j.y - 1.8, 0.035, w.y));
          } else if (vFacB.x < 2.5) {
            t *= 1.0 + 0.22 * (facHash(vec3(floor(p / 0.09), 5.0)) - 0.5) * (1.0 - smoothstep(0.03, 0.09, wide));
            t *= 1.0 + 0.09 * (facHash(vec3(floor(p / 0.45), 8.0)) - 0.5) * (1.0 - smoothstep(0.15, 0.45, wide));
          } else {
            float roll = p.x / 1.1, big = 1.0 - smoothstep(0.15, 0.5, wide);
            t *= 1.0 + 0.06 * (facHash(vec3(floor(roll), 2.0, 4.0)) - 0.5) * big;
            t *= 1.0 - 0.15 * big * facCover((abs(fract(roll) - 0.5) - 0.5) * 1.1, 0.03, w.x);
          }
          diffuseColor.rgb *= t;
          facRough = 0.93;
        } else if (vLookN.y > 0.16 && vLookN.y < 0.985) {
          // Pitched roofs: the courses, 30 cm of slope each.
          float steep = max(0.05, sqrt(1.0 - vLookN.y * vLookN.y));
          float course = vLookPos.y / steep * 3.3, wc = fwidth(course);
          float along = dot(vLookPos.xz, vec2(-vLookN.z, vLookN.x) / steep);
          float wa = fwidth(along);
          vec3 tile = diffuseColor.rgb;
          if (tile.r > tile.b * 1.7) {
            // Clay: rows of half-round tiles, each fired its own shade.
            float rib = 0.5 + 0.5 * cos(along * 6.2832 / 0.24);
            float few = 1.0 - smoothstep(0.05, 0.13, wa);
            tile *= mix(1.0, 0.72 + 0.46 * rib, few);
            tile *= 1.0 + 0.26 * (facHash(vec3(floor(along / 0.24), floor(course), 7.0)) - 0.5) * few * (1.0 - smoothstep(0.3, 0.8, wc));
            tile *= 1.0 + 0.10 * (facHash(vec3(floor(along / 2.1), floor(course / 5.0), 9.0)) - 0.5) * (1.0 - smoothstep(0.5, 1.6, wa));
            tile *= 0.93 + 0.13 * facStripes(course, wc, 0.55);
          } else {
            // Slate, zinc or sheet: joints up the slope.
            float seam = abs(fract(along / 0.55) - 0.5) * 0.55;
            tile *= 1.0 - 0.22 * (1.0 - smoothstep(0.08, 0.25, wa)) * facCover(seam - 0.275, 0.02, wa);
            tile *= 0.97 + 0.06 * facStripes(course, wc, 0.55);
          }
          diffuseColor.rgb = tile;
          facRough = 0.82;
        }
        // THE FINISH. Repaint in one material colour but keep the facade's own
        // light/dark relief (windows, floors, cornice) at uFinishRelief — a
        // white-card model still shows its openings, which is what makes it a
        // building rather than a block.
        {
          // Against the wall's own tone, not a fixed one: brick and plaster are the
          // same card in a white model, and only their openings are darker.
          float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          float own = max(0.02, dot(vColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
          float relief = mix(1.0, clamp(mix(sqrt(lum / 0.36), lum / own, step(0.001, vFacB.x + vFacB.y)), 0.3, 1.3), uFinishRelief);
          diffuseColor.rgb = mix(diffuseColor.rgb, uFinishTint * relief * 0.62, uFinishMix);
        }
      `)
      .replace(token, /* glsl */ `
        // The darker the band, the more likely it is glazing rather than wall.
        // Smoothstep rather than a threshold: a hard cut would draw a crisp line
        // along every spandrel, and the bands are a soft cosine to begin with.
        float facadeLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float glassiness = 1.0 - smoothstep(uGlassBelow * 0.6, uGlassBelow * 1.6, facadeLuma);
        float roughnessFactor = facRough >= 0.0 ? facRough : mix(uWallRoughness, uGlassRoughness, glassiness * step(abs(vLookN.y), 0.3));
      `)
      .replace('#include <aomap_fragment>', /* glsl */ `
        #include <aomap_fragment>
        {
          // Sky light only. A wall looks at the street in front of it, and sees more
          // of the sky the higher up; a roof has its own openness.
          float level = max(vLookN.y, 0.0);
          vec2 sky = cityOpen(vLookPos + vec3(vLookN.x, 0.0, vLookN.z) * 2.8);
          float up = clamp((vFacB.y > 0.0 ? vFacA.y : vLookPos.y - uGroundY) / max(vTopH, 9.0), 0.0, 1.0);
          float seen = mix(mix(sky.x, 1.0, up * up * (3.0 - 2.0 * up)), sky.y, smoothstep(0.3, 0.7, level));
          reflectedLight.indirectDiffuse *= seen;
          reflectedLight.indirectSpecular *= mix(1.0, seen, 0.7);
        }
      `)
      .replace(emissiveToken, /* glsl */ `
        #include <emissivemap_fragment>
        // Windows lit from inside. Emissive, not a light: it does not depend
        // on the sun, so at night the city is drawn by its own windows. The
        // storey-banded facades (no fabric) glow along their glazing bands.
        float bandGlow = 1.0 - smoothstep(${GLOW_LUMA_LOW.toFixed(3)}, ${GLOW_LUMA_HIGH.toFixed(3)}, facadeLuma);
        totalEmissiveRadiance += uGlowColor * uWindowGlow * ((facRough >= 0.0 ? facGlow * facLamp : vec3(bandGlow * 0.3)) + (1.0 - clamp(facGlass, 0.0, 1.0)) * lookNightWash(vFacB.y > 0.0 ? vFacA.y : vLookPos.y - uGroundY));
      `)
  }

  return material
}
