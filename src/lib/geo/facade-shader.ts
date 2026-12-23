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

import * as THREE from 'three'
import type { SurfaceSun } from './surface-shaders'
import type { BuildingFinish, LightPreset } from './map-look'

// ── The look (map-look.ts) ────────────────────────────────────────────────────
// Module-level uniforms, shared by every facade material: there is one city on
// screen, and a look change must reach it in the next frame without a rebuild
// or a recompile — only these values move.
const LOOK_UNIFORMS = {
  uFinishTint: { value: new THREE.Color(1, 1, 1) },
  uFinishMix: { value: 0 },
  uFinishRelief: { value: 1 },
  uWindowGlow: { value: 0 },
  uGlowColor: { value: new THREE.Color('#ffd9a0') },
  /** What the light preset does to an UNLIT surface (simple detail). */
  uLightTint: { value: new THREE.Color(1, 1, 1) },
  /** The same for an unlit FACADE: that light with most of its colour out. */
  uFacadeTint: { value: new THREE.Color(1, 1, 1) },
  /** World Y of the map's ground — where the street-level wash starts. */
  uGroundY: { value: 0 },
  /** Towards the sun, world axes: what shades the UNLIT facades (simple, far cells). */
  uSunDir: { value: new THREE.Vector3(-0.38, 0.74, 0.55) },
  /** That light's colour on a face that meets it, and on one that does not. */
  uKeyShade: { value: new THREE.Color(1, 1, 1) },
  uSkyShade: { value: new THREE.Color(1, 1, 1) },
}

/**
 * Aim the unlit facades at the scene's sun. The lit ones follow the key light by
 * themselves; without this the far city kept a fixed north-west light and its
 * bright side was the near city's dark one.
 */
export function setFacadeSun(x: number, y: number, z: number): void {
  LOOK_UNIFORMS.uSunDir.value.set(x, y, z).normalize()
}

/** Tell the facades where the street is (the map ground moves with placement). */
export function setFacadeGround(y: number): void {
  LOOK_UNIFORMS.uGroundY.value = y
}

/**
 * The night light that falls ON the facades, shared by the lit and the unlit
 * material so both detail levels read the same after dark:
 *   • street level — shopfronts and street lights wash the first ~6 m warm;
 *   • landmarks — from ~40 m of REAL building height (aTopH), an uplight
 *     sheen over the facade and a lit crown over its top quarter. Without the
 *     attribute it falls back to the fragment's own height.
 * Needs: uWindowGlow, uGroundY, vLookPos, vLookN, vTopH. Zero by day.
 */
const NIGHT_WASH_GLSL = /* glsl */ `
  float lookNightWash() {
    if (uWindowGlow <= 0.0 || abs(vLookN.y) >= 0.5) return 0.0;
    float hy = vLookPos.y - uGroundY;
    float wash = (1.0 - smoothstep(0.0, 6.0, hy)) * step(-0.5, hy) * 0.32;
    if (vTopH > 0.0) {
      float landmark = smoothstep(40.0, 80.0, vTopH);
      float rel = clamp(hy / vTopH, 0.0, 1.0);
      wash += landmark * (0.10 + 0.28 * smoothstep(0.72, 0.98, rel));
    } else {
      wash += smoothstep(35.0, 90.0, hy) * 0.22;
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
export function setFacadeLook(finish: BuildingFinish, light: LightPreset): void {
  LOOK_UNIFORMS.uFinishTint.value.set(finish.tint)
  LOOK_UNIFORMS.uFinishMix.value = finish.tintMix
  LOOK_UNIFORMS.uFinishRelief.value = finish.relief
  LOOK_UNIFORMS.uWindowGlow.value = light.windowGlow
  LOOK_UNIFORMS.uGlowColor.value.set(light.glowColor)
  LOOK_UNIFORMS.uLightTint.value.set(light.groundTint)
  // Lit walls under a moon are grey, not blue: the ground's tint is meant for a
  // painted map, and whole it turned the far city into a sea behind the near one.
  const t = LOOK_UNIFORMS.uLightTint.value
  const grey = 0.2126 * t.r + 0.7152 * t.g + 0.0722 * t.b
  LOOK_UNIFORMS.uFacadeTint.value.copy(t).lerp(new THREE.Color(grey, grey, grey), 0.6)
  // Only the HUE of the key and of the sky, a quarter of it: enough for a warm
  // side and a cool side, never a second tint. The key also carries how strong
  // this light is, so a moon does not model the city like a noon sun.
  LOOK_UNIFORMS.uKeyShade.value.copy(hueOnly(light.keyColor, 0.25)).multiplyScalar(Math.min(1, light.keyIntensity / 3))
  LOOK_UNIFORMS.uSkyShade.value.copy(hueOnly(light.sky.horizon, 0.22))
}

/** A colour's hue at luminance 1, mixed towards white by `amount`. */
function hueOnly(hex: string, amount: number): THREE.Color {
  const c = new THREE.Color(hex)
  const lum = Math.max(1e-3, 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b)
  return c.multiplyScalar(1 / lum).lerp(new THREE.Color(1, 1, 1), 1 - amount)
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
  material.customProgramCacheKey = () => 'facade-unlit-look-3'
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, LOOK_UNIFORMS)
    const token = '#include <color_fragment>'
    if (!shader.fragmentShader.includes(token)) {
      throw new Error('facade-shader: three no longer emits <color_fragment> (unlit)')
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        ${NIGHT_WASH_VERTEX_DECL}
        uniform vec3 uSunDir;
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
          // A roof sees the whole sky; a wall half of it.
          float skyFill = 0.46 + 0.30 * max(0.0, vLookN.y);
          vSunShade = (uSkyShade * skyFill + uKeyShade * key * 0.5) / baked;
        }
      `)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vSunShade;
        uniform vec3 uFinishTint;
        uniform float uFinishMix;
        uniform float uFinishRelief;
        uniform float uWindowGlow;
        uniform vec3 uGlowColor;
        uniform vec3 uFacadeTint;
        ${NIGHT_WASH_FRAG_DECL}
        ${NIGHT_WASH_GLSL}
        float lookHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      `)
      .replace(token, /* glsl */ `
        #include <color_fragment>
        {
          diffuseColor.rgb *= vSunShade;
          float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          float relief = mix(1.0, clamp(lum / 0.42, 0.3, 1.5), uFinishRelief);
          vec3 c = mix(diffuseColor.rgb, uFinishTint * relief, uFinishMix) * uFacadeTint;

          // Lit windows at night. Simple detail has no fabric to tell where
          // the openings are, so a window grid is laid on every WALL (never a
          // roof) in world metres: storeys of 3.1 m, bays of 3.2 m, about half
          // the panes lit at random. Free by day: uWindowGlow is 0.
          float win = 0.0;
          if (uWindowGlow > 0.0 && abs(vLookN.y) < 0.5) {
            vec2 along = normalize(vec2(-vLookN.z, vLookN.x));
            vec2 g = vec2(dot(vLookPos.xz, along) / 3.2, vLookPos.y / 3.1);
            vec2 cell = floor(g);
            vec2 f = fract(g);
            float pane = step(0.28, f.x) * step(f.x, 0.72) * step(0.3, f.y) * step(f.y, 0.78);
            float lit = step(0.5, lookHash(cell + floor(vLookPos.xz * 0.05)));
            // When a cell is smaller than a couple of pixels the pattern
            // would shimmer: fade to its average density instead.
            float fine = clamp(max(fwidth(g.x), fwidth(g.y)) * 1.5 - 0.6, 0.0, 1.0);
            win = mix(pane * lit, 0.05, fine);
          }
          // No luminance glow here: simple-detail buildings are flat colours,
          // so a dark-painted block would read as one huge lit window.
          // Street level after dark: shopfronts and street lights wash the
          // first storeys warm, fading out by ~6 m. It is what puts the city's
          // light ON THE GROUND rather than only in its windows.
          float wash = lookNightWash();
          diffuseColor.rgb = c + uGlowColor * uWindowGlow * (win * 0.9 + wash);
        }
      `)
  }
  return material
}

/** The current light tint, for plain unlit layers (roads, parks, water…). */
export function currentLightTint(): THREE.Color {
  return LOOK_UNIFORMS.uLightTint.value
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
const GLASS_BELOW = 0.34
/**
 * Luminance band that counts as a WINDOW for night glow. Much darker than
 * GLASS_BELOW: that one only steers roughness, where a wall read as slightly
 * glossy costs nothing; for glow the same mistake lit whole Barcelona facades
 * orange (their render sits ~0.25 linear, under GLASS_BELOW). Glazing bands
 * are baked at about half the wall — 0.05–0.12 — so the window is below 0.13.
 */
const GLOW_LUMA_LOW = 0.05
const GLOW_LUMA_HIGH = 0.13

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
  material.customProgramCacheKey = () => 'facade-lit-look-3'

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlassRoughness = { value: GLASS_ROUGHNESS }
    shader.uniforms.uWallRoughness = { value: WALL_ROUGHNESS }
    shader.uniforms.uGlassBelow = { value: GLASS_BELOW }
    Object.assign(shader.uniforms, LOOK_UNIFORMS)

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
        varying vec4 vFacA;
        varying vec4 vFacB;
        varying vec4 vFacC;
        ${NIGHT_WASH_VERTEX_DECL}
      `)
      .replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        vFacA = aFacA; vFacB = aFacB; vFacC = aFacC;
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
        ${NIGHT_WASH_FRAG_DECL}
        ${NIGHT_WASH_GLSL}
        varying vec4 vFacA;
        varying vec4 vFacB;
        varying vec4 vFacC;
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
        if (vFacB.y > 0.0) {
          float u = vFacA.x, h = vFacA.y, L = vFacA.z, top = vFacA.w;
          float G = vFacB.x, S = vFacB.y, bw = vFacB.z, ww = vFacB.w;
          float wu = max(fwidth(u), 1e-4), wh = max(fwidth(h), 1e-4);
          vec3 wall = diffuseColor.rgb;
          vec3 col = wall;
          float rough = uWallRoughness;
          vec3 iron = vec3(0.10, 0.11, 0.115);
          // The kind and the seed ride one float as kind + (n + 0.5) / 256.
          // BOTH ARE READ BACK AS INTEGERS: an interpolated constant is only
          // constant to the last few bits, and the hash below multiplies those
          // bits by 43758 — that was the speckle on every pane.
          float kind = floor(vFacC.w);                  // 0 windows, 1 balconies, 2 curtain wall
          float seed = floor(fract(vFacC.w) * 256.0);

          // Render weathers darker towards the street and catches the sky at the top.
          col *= mix(0.94, 1.03, clamp(h / max(top, 1.0), 0.0, 1.0));
          // Plinth: the ground floor is stone or a darker render.
          if (h < G) col *= 0.93;
          // String course: the slab edge of every storey, faint.
          if (h > G - 0.2 && h < top - 1.4) {
            float fv = mod(h - G + 0.06, S);
            col *= 1.0 - 0.07 * facCover(fv - 0.06, 0.06, wh);
          }
          // Cornice: a pale lip with its own shadow under it, then the parapet.
          col *= 1.0 + 0.07 * facCover(h - (top - 0.86), 0.10, wh) - 0.16 * facCover(h - (top - 1.05), 0.09, wh);
          col *= 1.0 + 0.06 * facCover(h - (top - 0.06), 0.08, wh);

          if (bw > 0.0 && h > 0.0 && h < top - 1.1) {
            float bayId = floor(u / bw);
            float cu = (fract(u / bw) - 0.5) * bw;       // metres from the bay's axis
            float ends = step(0.45, u) * step(u, L - 0.45);
            // 0 while a window has pixels to spend, 1 once a bay is about two
            // pixels: from there the wall carries the windows' average tone.
            float far = smoothstep(0.22, 0.6, max(wu / bw, wh / S));
            // Coated glass by day: a cool mid grey, never a black hole. The sky
            // reflection comes from its low roughness, not from its paint.
            vec3 glassC = vec3(0.15, 0.175, 0.19);
            bool shopfront = kind < 2.0 && G > 3.3 && h < G;

            float open = 0.0, avg = 0.0;
            vec3 fill = glassC, fillAvg = mix(glassC, wall, 0.25);
            float fillRough = uGlassRoughness;
            float r = facHash(vec3(bayId, floor((h - G) / S) + 7.0, seed));

            if (shopfront) {
              // One wide opening per bay between stone piers, a fascia over it
              // and a stall riser under it. One in four has its shutter down.
              float halfW = max(0.6, min(bw * 0.5 - 0.42, 1.9));
              float halfH = (G - 1.25) * 0.5;
              float y = h - (0.35 + halfH);
              open = facCover(cu, halfW, wu) * facCover(y, halfH, wh) * ends;
              avg = 0.55;
              float shut = step(r, 0.25);
              fill = mix(glassC * (0.9 + 0.5 * r), vec3(0.40, 0.41, 0.41) * (0.86 + 0.14 * facStripes(h * 7.0, wh * 7.0, 0.5)), shut);
              // Glazing bars: a transom at door height and the door's edge.
              float bars = max(facCover(h - 2.35, 0.035, wh), facCover(abs(cu) - halfW * 0.38, 0.03, wu));
              fill = mix(fill, iron, bars * (1.0 - shut) * 0.8);
              fillRough = mix(uGlassRoughness, 0.55, shut);
              col *= 1.0 - 0.09 * facCover(h - (G - 0.5), 0.26, wh) * facCover(cu, halfW + 0.2, wu);
              // A lit shop is brighter under its ceiling and never one flat slab.
              facGlow = open * (1.0 - shut) * (1.0 - 0.85 * bars) * (0.30 + 0.35 * r) * mix(0.55, 1.1, clamp(h / G, 0.0, 1.0));
            } else if (kind >= 2.0) {
              // Curtain wall and ribbon glazing: a glass band per storey between
              // spandrels, cut by mullions. No shutters and no single windows.
              float k = h < G ? 0.0 : floor((h - G) / S) + 1.0;
              float H = h < G ? G : S;
              float y = (h < G ? h : (h - G) - (k - 1.0) * S);
              float halfH = (H - 1.65) * 0.5;
              open = facCover(y - (0.85 + halfH), halfH, wh) * ends;
              avg = 2.0 * halfH / H;
              float mull = 1.0 - facCover(cu, bw * 0.5 - 0.06, wu);
              // Blinds: pane by pane the band is never one ink.
              fill = mix(mix(glassC * (0.95 + 0.3 * r), wall, r > 0.6 ? 0.34 : 0.12), wall * 0.85, mull * 0.8);
              fillAvg = mix(glassC * 1.1, wall, 0.30);
              facGlow = open * (1.0 - mull) * step(0.5, r);
            } else {
              float k = h < G ? -1.0 : floor((h - G) / S);
              float H = h < G ? G : S;
              float y = h < G ? h : (h - G) - k * S;      // metres into the storey
              bool french = kind >= 1.0 && h >= G;
              float halfW = min(ww, bw * 0.66) * 0.5;
              // French doors behind a balcony; elsewhere a window on its sill.
              float sill = french ? 0.12 : 0.88;
              float halfH = (french ? min(H - 0.62, 2.35) : min(H - 1.45, 1.5)) * 0.5;
              float wy = y - (sill + halfH);
              open = facCover(cu, halfW, wu) * facCover(wy, halfH, wh) * ends;
              avg = 4.0 * halfW * halfH / (bw * H);
              // A pale surround, the stone or painted trim nearly every facade has.
              float trim = facCover(cu, halfW + 0.13, wu) * facCover(wy, halfH + 0.13, wh) * ends - open;
              col *= 1.0 + 0.08 * max(0.0, trim) * (1.0 - far);
              // A quarter closed, a quarter half open, some with a pale curtain.
              // The shutter leans to the wall's own tone: it is painted with it.
              vec3 shutter = mix(vFacC.rgb, wall, 0.45) * (0.86 + 0.14 * facStripes(h * 9.0, wh * 9.0, 0.55));
              float leaf = r < 0.26 ? 1.0 : r < 0.5 ? step(halfW * 0.52, abs(cu)) : 0.0;
              vec3 pane = r > 0.74 ? mix(glassC, wall, 0.30) : glassC * (0.85 + 0.5 * r);
              float bars = facCover(cu, 0.035, wu) * (1.0 - leaf);
              fill = mix(mix(pane, wall * 0.75, bars * 0.7), shutter, leaf);
              fillAvg = mix(glassC, wall, 0.36);
              fillRough = mix(uGlassRoughness, 0.7, leaf);
              // Some homes are lit, most are not: a fully lit block reads as
              // an office tower, a random half as a neighbourhood at night.
              facGlow = open * (1.0 - leaf) * step(0.55, facHash(vec3(k, bayId, seed + 31.0)));
              // The lintel's shadow on the pane: what sets a window INTO a wall.
              fill *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.42, halfH - wy));

              if (french) {
                // An iron railing across the foot of the opening, a little
                // wider than it, on a thin slab that shades the wall below.
                float across = facCover(cu, halfW + 0.3, wu) * ends * (1.0 - far);
                float rail = across * facCover(y - 0.56, 0.48, wh);
                float ironBars = max(facStripes(u * 8.0, wu * 8.0, 0.24), max(facCover(y - 1.02, 0.035, wh), facCover(y - 0.13, 0.03, wh)));
                col = mix(col, fill, open);
                rough = mix(rough, fillRough, open);
                open = rail * ironBars; fill = iron; fillRough = 0.6; avg = 0.0;
                float slab = across * facCover(y - 0.04, 0.07, wh);
                col = mix(col, wall * 1.02, slab); open *= 1.0 - slab;
                col *= 1.0 - 0.20 * across * smoothstep(S - 0.75, S - 0.02, y);
                facGlow *= 1.0 - open;
                fillAvg = mix(glassC, wall, 0.34);
                avg = 4.0 * halfW * halfH / (bw * H);
              }
            }
            col = mix(col, fill, open * (1.0 - far));
            rough = mix(rough, fillRough, open * (1.0 - far));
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
        } else if (vLookN.y > 0.5 && vLookN.y < 0.985) {
          // Pitched roofs: the courses, 30 cm of slope each.
          float course = vLookPos.y / max(0.05, sqrt(1.0 - vLookN.y * vLookN.y)) * 3.3;
          diffuseColor.rgb *= 0.95 + 0.09 * facStripes(course, fwidth(course), 0.55);
        }
        // THE FINISH. Repaint in one material colour but keep the facade's own
        // light/dark relief (windows, floors, cornice) at uFinishRelief — a
        // white-card model still shows its openings, which is what makes it a
        // building rather than a block.
        {
          float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          float relief = mix(1.0, clamp(lum / 0.42, 0.3, 1.5), uFinishRelief);
          diffuseColor.rgb = mix(diffuseColor.rgb, uFinishTint * relief, uFinishMix);
        }
      `)
      .replace(token, /* glsl */ `
        // The darker the band, the more likely it is glazing rather than wall.
        // Smoothstep rather than a threshold: a hard cut would draw a crisp line
        // along every spandrel, and the bands are a soft cosine to begin with.
        float facadeLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float glassiness = 1.0 - smoothstep(uGlassBelow * 0.6, uGlassBelow * 1.6, facadeLuma);
        float roughnessFactor = facRough >= 0.0 ? facRough : mix(uWallRoughness, uGlassRoughness, glassiness);
      `)
      .replace(emissiveToken, /* glsl */ `
        #include <emissivemap_fragment>
        // Windows lit from inside. Emissive, not a light: it does not depend
        // on the sun, so at night the city is drawn by its own windows. The
        // storey-banded facades (no fabric) glow along their glazing bands.
        float bandGlow = 1.0 - smoothstep(${GLOW_LUMA_LOW.toFixed(3)}, ${GLOW_LUMA_HIGH.toFixed(3)}, facadeLuma);
        totalEmissiveRadiance += uGlowColor * uWindowGlow * ((facRough >= 0.0 ? facGlow : bandGlow * 0.3) + lookNightWash());
      `)
  }

  return material
}
