// ─── wall-material ────────────────────────────────────────────────────────────
// The faces of walls and fences, drawn by the shader on plain strips: what a wall is made
// of, joint by joint, in metres of the wall itself. Every joint fades out before it is a
// pixel wide, so nothing of it swims from afar, and nothing is downloaded.
//
// `aWall`: metres along, metres up from the foot, which pattern, height of the strip.
// `aLevel`: height in the scene. Courses lie level on a wall that climbs.

import * as THREE from 'three'

export const WALL = {
  plain: 0, render: 1, cast: 2, stone: 3, brick: 4, gabion: 5, acoustic: 6, boards: 7, leaves: 8,
  railing: 9, chain: 10, sheet: 11, rails: 12, precast: 13, band: 14,
} as const
export type WallPattern = keyof typeof WALL

export function createWallMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide, name: 'osm-wall' })
  m.customProgramCacheKey = () => 'osm-wall'
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWall;\nattribute float aLevel;\nvarying vec4 vWall;\nvarying float vLevel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall; vLevel = aLevel;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec4 vWall;
        varying float vLevel;
        float wHash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float wNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        // How much of a joint of half width w at distance d there is in a pixel of size p; gone when its spacing s is a few pixels.
        float wLine(float d, float w, float p, float s) { return (1.0 - smoothstep(w, w + max(p, 1e-4), d)) * min(1.0, 2.0 * w / max(p, 1e-4) + 0.25) * clamp((s / max(p, 1e-4) - 2.5) / 4.0, 0.0, 1.0); }
        float wEdge(float x, float s) { return abs(fract(x / s + 0.5) - 0.5) * s; }`)
      .replace('#include <clipping_planes_fragment>', /* glsl */`#include <clipping_planes_fragment>
        float wPat = floor(vWall.z + 0.5), wU = vWall.x, wV = vWall.y, wTop = vWall.w, wPu = fwidth(vWall.x), wPv = fwidth(vWall.y);
        if (wPat > 8.5 && wPat < 9.5) {
          // Bars 12 cm apart between two rails, a post every 2.5 m.
          float bar = abs(fract(wU / 0.12) - 0.5) * 0.12, post = abs(fract(wU / 2.5) - 0.5) * 2.5;
          bool rails = wV > wTop - max(0.05, wPv) || (wPv < 0.05 && abs(wV - 0.16) < 0.022);
          if (!((wPu < 0.04 && bar < max(0.010, 0.5 * wPu)) || post < max(0.028, 0.5 * wPu) || rails)) discard;
        } else if (wPat > 9.5 && wPat < 10.5) {
          float d1 = abs(fract((wU + wV) / 0.07) - 0.5), d2 = abs(fract((wU - wV) / 0.07) - 0.5);
          bool wires = max(wPu, wPv) < 0.02 && min(d1, d2) < 0.1;
          if (!wires && abs(fract(wU / 3.0) - 0.5) * 3.0 > max(0.03, 0.5 * wPu) && wV < wTop - max(0.04, wPv)) discard;
        } else if (wPat > 11.5 && wPat < 12.5) {
          // Rails between posts: split timber, a field fence.
          float n = max(2.0, floor(wTop / 0.42)), rail = abs(fract(wV / (wTop / n)) - 0.72) * (wTop / n), post = abs(fract(wU / 2.4) - 0.5) * 2.4;
          if (rail > max(0.05, 0.5 * wPv) && post > max(0.06, 0.5 * wPu)) discard;
        } else if (wPat > 13.5 && wPat < 14.5) {
          if ((wV < wTop - 0.36 || wV > wTop - 0.04) && abs(fract(wU / 2.0) - 0.5) * 2.0 > 0.06) discard;
        }`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        {
          vec3 wC = diffuseColor.rgb;
          float wPz = fwidth(vLevel), wP = max(wPu, wPz);
          // Weather: broad stains, streaks under the coping, damp at the foot.
          float wAge = wNoise(vec2(wU * 0.35, vLevel * 0.5)) * 0.6 + wNoise(vec2(wU * 1.7, vLevel * 1.1)) * 0.4;
          float wStreak = wNoise(vec2(wU * 2.6, vLevel * 0.12));
          float wFoot = smoothstep(0.55, 0.0, wV - 0.15), wUnder = smoothstep(1.6, 0.0, wTop - wV);
          float wDirt = (wAge - 0.5) * 0.16 - wFoot * 0.13 - wUnder * 0.14 * smoothstep(0.45, 0.8, wStreak);
          if (wPat > 0.5 && wPat < 1.5) {
            wC *= 1.0 + wDirt + (wNoise(vec2(wU, vLevel) * 26.0) - 0.5) * 0.10 * clamp(0.03 / wP, 0.0, 1.0);
          } else if (wPat > 1.5 && wPat < 2.5) {
            // Cast in place: shutters of 2.7 by 1.35 m, their ties, a real joint every fourth.
            float ju = wEdge(wU, 2.7), jv = wEdge(vLevel, 1.35), real = wEdge(wU, 10.8);
            vec2 cell = vec2(floor(wU / 2.7 + 0.5), floor(vLevel / 1.35 + 0.5));
            wC *= 1.0 + wDirt + (wHash(cell) - 0.5) * 0.10;
            wC *= 1.0 - 0.30 * max(wLine(ju, 0.008, wPu, 2.7), wLine(jv, 0.008, wPz, 1.35)) - 0.45 * wLine(real, 0.016, wPu, 10.8);
            vec2 tie = vec2(abs(abs(ju - 1.35) - 0.72), abs(jv - 0.675) - 0.32);
            wC *= 1.0 - 0.5 * wLine(length(vec2(tie.x, abs(tie.y))), 0.02, wP, 0.5);
          } else if (wPat > 2.5 && wPat < 3.5) {
            // Squared rubble: courses of uneven height, stones of uneven length.
            float r = floor(vLevel / 0.32), y = vLevel / 0.32 - r, len = 0.42 + 0.34 * wHash(vec2(r, 3.7)), x = wU / len + wHash(vec2(r, 9.1)) * 7.0;
            float c = floor(x); vec2 id = vec2(c, r);
            float dx = min(fract(x), 1.0 - fract(x)) * len, dy = min(y, 1.0 - y) * 0.32;
            float mortar = max(wLine(dx, 0.011, wPu, 0.45), wLine(dy, 0.011, wPz, 0.32));
            wC *= (1.0 + wDirt) * (0.84 + 0.32 * wHash(id)) * (1.0 + 0.10 * (wNoise(vec2(wU, vLevel) * 17.0) - 0.5) * clamp(0.04 / wP, 0.0, 1.0));
            wC = mix(wC, wC * vec3(1.06, 0.98, 0.88), wHash(id + 5.0) * 0.6);
            wC *= 1.0 - 0.48 * mortar;
          } else if (wPat > 3.5 && wPat < 4.5) {
            float r = floor(vLevel / 0.075), x = wU / 0.25 + 0.5 * mod(r, 2.0);
            float dx = min(fract(x), 1.0 - fract(x)) * 0.25, dy = min(fract(vLevel / 0.075), 1.0 - fract(vLevel / 0.075)) * 0.075;
            float near = clamp((0.075 / max(wPz, 1e-4) - 2.0) / 3.0, 0.0, 1.0);
            wC *= (1.0 + wDirt) * (1.0 + (wHash(vec2(floor(x), r)) - 0.5) * 0.30 * near);
            wC = mix(wC, vec3(0.55, 0.52, 0.47) * (0.9 + wDirt), 0.75 * max(wLine(dx, 0.005, wPu, 0.25), wLine(dy, 0.005, wPz, 0.075)));
          } else if (wPat > 4.5 && wPat < 5.5) {
            // Wire baskets a metre by two, filled with stones.
            vec2 q = vec2(wU, vLevel) / 0.17, i = floor(q); float d = 9.0, e = 9.0; vec2 who = i;
            for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
              vec2 k = i + vec2(float(a), float(b)), o = k + 0.2 + 0.6 * vec2(wHash(k), wHash(k + 17.0)); float l = distance(q, o);
              if (l < d) { e = d; d = l; who = k; } else if (l < e) e = l;
            }
            float near = clamp((0.17 / wP - 1.5) / 3.0, 0.0, 1.0);
            wC *= mix(0.86, (0.72 + 0.42 * wHash(who + 3.0)) * (0.35 + 0.65 * smoothstep(0.02, 0.22, e - d)), near);
            wC *= 1.0 - 0.45 * max(wLine(wEdge(wU, 2.0), 0.012, wPu, 2.0), wLine(wEdge(vLevel, 1.0), 0.012, wPz, 1.0));
          } else if (wPat > 5.5 && wPat < 6.5) {
            // Cassettes of folded sheet, half a metre each, between the posts.
            float k = fract(wV / 0.5), rib = 0.5 + 0.5 * sin(wV * 62.8);
            wC *= (1.0 + wDirt * 0.7) * mix(1.0, 0.86 + 0.24 * rib, clamp(0.10 / max(wPv, 1e-4) / 4.0 - 0.5, 0.0, 1.0));
            wC *= 1.0 - 0.42 * wLine(min(k, 1.0 - k) * 0.5, 0.012, wPv, 0.5);
            wC *= 0.96 + 0.08 * wHash(vec2(floor(wU / 4.0), floor(wV / 0.5)));
          } else if (wPat > 6.5 && wPat < 7.5) {
            float b = floor(wU / 0.12);
            wC *= (1.0 + wDirt) * (0.86 + 0.28 * wHash(vec2(b, 1.0))) * (1.0 - 0.55 * wLine(wEdge(wU, 0.12), 0.004, wPu, 0.12));
          } else if (wPat > 7.5 && wPat < 8.5) {
            float l = wNoise(vec2(wU + vWall.w, vLevel) * 9.0) * 0.5 + wNoise(vec2(wU, vLevel) * 23.0) * 0.5;
            wC *= mix(1.0, 0.45 + 1.1 * l, clamp(0.12 / wP, 0.0, 1.0)) * (0.82 + 0.25 * smoothstep(0.0, wTop, wV));
          } else if (wPat > 10.5 && wPat < 11.5) {
            wC *= (1.0 + wDirt * 0.8) * mix(1.0, 0.80 + 0.3 * abs(sin(wU * 20.9)), clamp(0.15 / max(wPu, 1e-4) / 4.0 - 0.5, 0.0, 1.0));
          } else if (wPat > 12.5 && wPat < 13.5) {
            // Precast units 2.4 m wide, a groove between them and a chamfer under the coping.
            wC *= (1.0 + wDirt) * (0.95 + 0.10 * wHash(vec2(floor(wU / 2.4), 4.0)));
            wC *= 1.0 - 0.5 * wLine(min(fract(wU / 2.4), 1.0 - fract(wU / 2.4)) * 2.4, 0.015, wPu, 2.4) - 0.2 * wLine(abs(wV - wTop * 0.5), 0.03, wPv, 1.2);
          }
          diffuseColor.rgb = max(wC, vec3(0.0));
        }`)
  }
  return m
}
