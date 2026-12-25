// ─── water-shaders ────────────────────────────────────────────────────────────
// The two sides of a shore, per pixel, from one picture of it (water-field): the
// water going from shallow to deep with its surf, and the sand it wets.
//
// Depth, waves and the reach of the surf are ESTIMATES from the distance to the
// shore, what the shore is made of and how sheltered it is. OSM has none of them.
//
// The breakers and the run-up share one clock and one bend along the shore, so the
// wave that reaches the line is the one that climbs the sand.

import { FIELD_FRAGMENT_PARS } from './water-field'

const SHARED = /* glsl */ `
${FIELD_FRAGMENT_PARS}
/** Where along its nine seconds a wave is here: 0 far out, 1 on the shore. */
float waveClock(vec2 p, float t) { return t / 9.0 + fbm(p * 0.017, 2) * 2.6; }
/** Room for waves: none in a canal or a harbour, some on a lake, all on open coast. */
float seaway(float fetch) { return smoothstep(0.12, 0.62, fetch); }
`

export const WATER_GLSL = /* glsl */ `
${SHARED}
struct Water {
  vec3 albedo;
  vec2 grad;
  float roughness;
  float foam;
  /** What of the shore is left when the rest settles into the map's water. */
  vec3 shade;
};

Water waterSurface(
  sampler2D waves, vec2 p, float t, float byVertex,
  vec3 deep, vec3 shallow, float foamM, float shallowM, float shelter
) {
  Shore sh = fieldAt();
  float field = step(0.5, uFieldOn);
  float px = max(fwidth(p.x), fwidth(p.y));
  // Where the fetched sea is cut the picture jumps from water to "land" in a texel.
  // No shore is that steep: it is open water on both sides, not a line of foam.
  if (fwidth(sh.d) > 5.0 * px) sh.d = 120.0;
  float d = max(0.0, mix(byVertex, sh.d, field));
  float near = mix(1.0, sh.near, field);
  float sand = sh.sand * field, natural = mix(1.0, sh.natural, field);
  // Without the field every body is what it was: open unless it said it was still.
  float sea = mix(1.0 - shelter, min(seaway(sh.fetch), 1.0 - 0.9 * shelter), field);
  t *= mix(0.30, 1.0, sea);

  // Swell, waves and chop: the SAME baked wave field at three scales that share no
  // multiple, each drifting its own way. One scrolling layer reads as a sliding
  // texture and two still beat against each other seen from a roof.
  vec4 s0 = texture2D(waves, mat2(0.82, 0.57, -0.57, 0.82) * p / 41.0 + vec2(t * 0.021, -t * 0.012));
  vec4 s1 = texture2D(waves, p / 13.7 + vec2(t * 0.040, t * 0.016));
  vec4 s2 = texture2D(waves, mat2(0.94, -0.34, 0.34, 0.94) * p / 3.3 - vec2(t * 0.075, t * 0.130));
  // Gusts: patches where the wind is on the water and patches where it is not.
  float gust = fbm(p * 0.011 + vec2(t * 0.012, t * 0.007), 3);
  float wind = mix(0.55, 1.35, smoothstep(0.30, 0.62, gust));
  vec2 grad = (s0.rg - 0.5) * (0.16 * sea)
            + (s1.rg - 0.5) * (mix(0.030, 0.16, sea) * wind)
            + (s2.rg - 0.5) * (mix(0.085, 0.26, sea) * wind);

  // SHALLOWS. A beach runs out slowly over pale sand; a natural bank drops within
  // metres over mud and weed; at a quay the water is deep from the wall.
  float shelf = mix(mix(4.0, 15.0, natural), 42.0, sand);
  float weight = mix(mix(0.30, 0.75, natural), 1.0, sand);
  float shallowness = exp(-d / shelf) * weight * near;
  vec3 bottom = mix(mix(deep * 1.25, vec3(0.27, 0.36, 0.27), natural), mix(shallow * vec3(0.80, 1.02, 1.0), vec3(0.60, 0.63, 0.49), exp(-d / 6.0)), sand);
  vec3 albedo = mix(deep, bottom, shallowness) * (0.93 + 0.14 * gust);

  // SURF, on a beach with room for waves: lines that come in, steepen and leave
  // lace behind. Filtered over the pixel: from the air a line is thinner than one.
  float reach = max(fwidth(d), 1.0e-3);
  float rag = fbm(p * 0.55, 3), lace = fbm(p * 1.9 + vec2(t * 0.05, -t * 0.03), 3);
  float foam = 0.0;
  float clock = waveClock(p, t);
  for (int k = 0; k < 2; k++) {
    float f = fract(clock + float(k) * 0.5);
    float front = (1.0 - f) * (17.0 + 6.0 * rag) - 0.5;
    float w = mix(0.35, 0.9, f) * (0.4 + 1.2 * rag);
    float up = smoothstep(0.12, 0.5, f);
    float crest = exp(-pow((d - front) / max(w, reach * 0.7), 2.0)) * min(1.0, w / reach) * smoothstep(0.30, 0.52, rag + 0.25 * f);
    float behind = smoothstep(0.0, 1.0, d - front) * (1.0 - smoothstep(1.0, 8.0, d - front)) * smoothstep(0.46, 0.66, lace);
    foam = max(foam, up * max(crest, behind * 0.55));
  }
  foam *= sand * sea * (1.0 - smoothstep(16.0, 24.0, d));
  // The line where it touches: a hand of froth, wider where waves reach it.
  float touch = mix(0.10, mix(0.9, 0.45, sand), sea) * (0.35 + 1.3 * lace) * (0.75 + 0.25 * sin(t * 1.1 + rag * 9.0));
  foam = max(foam, (1.0 - smoothstep(0.0, max(touch, reach), d)) * min(1.0, touch / reach) * mix(0.25, 0.85, sea));
  foam *= near;
  // Crests that break by themselves, only where there is a sea.
  float steep = smoothstep(0.62, 1.0, s1.a * 0.55 + s2.a * 0.45) * smoothstep(0.55, 0.75, gust);
  foam = clamp(max(foam, steep * 0.30 * smoothstep(0.7, 1.0, sea)), 0.0, 1.0);

  albedo = mix(albedo, vec3(0.90, 0.93, 0.93) * (0.82 + 0.30 * s2.a), foam * 0.92);
  // Open water is a near-mirror; foam is not. Chop breaks the glitter path up, and
  // fades out with distance by itself, because the mip pyramid flattens the normal.
  float roughness = mix(mix(0.05, 0.03, sea), 0.62, foam) + length(grad) * 0.10;
  // From a roof up, one pixel holds many waves: a mirror there is a field of sparks
  // that crawls. What the waves no longer show as shape they show as roughness.
  roughness = max(roughness, 0.42 * smoothstep(0.06, 0.9, px));
  grad *= 1.0 - 0.55 * smoothstep(0.15, 1.2, px);

  vec3 shade = mix(vec3(1.0), mix(mix(vec3(0.96, 0.98, 0.98), vec3(0.88, 0.95, 0.86), natural), mix(vec3(0.93, 1.08, 1.02), vec3(1.10, 1.08, 0.88), exp(-d / 9.0)), sand), shallowness);
  // And deeper again well out, inside the field: its rim has to be the map's own blue.
  float inner = sh.inner * field;
  shade *= mix(vec3(1.0), vec3(0.74, 0.87, 0.95), smoothstep(12.0, 115.0, d) * inner * mix(0.55, 1.0, sea));
  // Wind on it, and the swell while a pixel is smaller than one: what tells water
  // from paint when it is seen from above.
  // Gone while a crest is still several pixels: further off the eye joins the crests of
  // one tile to the next, and the river was a sheet of corrugated iron.
  float swell = (s0.a - 0.5) * (1.0 - smoothstep(0.22, 1.0, px)) * mix(0.08, 0.20, sea) * wind + (s1.a - 0.5) * (1.0 - smoothstep(0.25, 1.1, px)) * mix(0.17, 0.20, sea);
  shade *= mix(1.0, 0.86 + 0.28 * gust, 0.4 + 0.6 * inner) * (1.0 + swell * near);
  // Under a quay or a bank the water shows the wall and not the sky: a dark line that
  // says where the land ends, and is soft because the wall is not a mirror's edge.
  shade *= mix(vec3(1.0), vec3(0.62, 0.68, 0.70), (1.0 - smoothstep(0.0, mix(4.5, 2.2, natural) + reach, d)) * (1.0 - sand) * near * 0.85);
  // Nothing of it at the rim, where the map's own water takes over in one line.
  shade = mix(vec3(1.0), shade, mix(1.0, smoothstep(0.0, 0.35, sh.inner), field));
  return Water(albedo, grad, clamp(roughness, 0.02, 1.0), foam, shade);
}
`

/**
 * What the sea does to a beach, over the sand it already is: the run-up of each
 * wave, the strip it keeps wet, the weed it leaves, and further in the marks of
 * the people who walk there. `s` comes in as dry sand.
 */
export const BEACH_GLSL = /* glsl */ `
${SHARED}
/** Stones of one size: distance to the nearest two centres, and a tone of its own. */
vec3 stones(vec2 p) {
  vec2 c = floor(p), f = p - c;
  float a = 9.0, b = 9.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)), h = o + 0.5 + 0.72 * (vec2(hash21(c + o), hash21(c + o + 17.3)) - 0.5) - f;
    float d = dot(h, h);
    if (d < a) { b = a; a = d; id = hash21(c + o + 5.1); } else b = min(b, d);
  }
  return vec3(sqrt(a), sqrt(b), id);
}

/** Shingle in place of ripples, two sizes of it, and gone into its mean before it can shimmer. */
void shingle(inout Surface s, vec2 p, float px) {
  float keep = 1.0 - smoothstep(0.025, 0.10, px), big = 1.0 - smoothstep(0.08, 0.35, px);
  if (big <= 0.0) return;
  vec3 a = stones(p / 0.085), b = stones(p / 0.31);
  float ra = smoothstep(0.0, 0.35, a.y - a.x), rb = smoothstep(0.0, 0.35, b.y - b.x), some = step(0.62, b.z);
  float gap = mix(1.0, 0.45 + 0.55 * ra, keep);
  s.albedo *= mix(1.0, gap * (1.0 + (a.z - 0.5) * 0.62), keep) * mix(1.0, (0.7 + 0.3 * rb) * (0.75 + 0.6 * b.z), some * big * 0.7);
  s.albedo = mix(s.albedo, s.albedo * mix(vec3(1.06, 0.98, 0.90), vec3(0.93, 0.98, 1.06), a.z), keep);
  s.grad *= 1.0 - keep;
  s.roughness = 0.85;
}

void beach(inout Surface s, vec2 p, float rough, float t) {
  if (rough > 0.9) shingle(s, p, max(fwidth(p.x), fwidth(p.y)));
  Shore sh = fieldAt();
  float on = sh.near * smoothstep(0.35, 0.65, sh.sand);
  if (on <= 0.0) return;
  float land = max(0.0, -sh.d), reach = max(fwidth(land), 1.0e-3), px = max(fwidth(p.x), fwidth(p.y));
  float sea = seaway(sh.fetch);
  float bend = fbm(p * 0.09, 2) - 0.45, rag = fbm(p * 0.7, 3);

  // Dry sand: trodden into pits, with lighter tracks where everybody walks. Gone
  // before a pit is smaller than a pixel.
  float dry = smoothstep(7.0, 14.0, land) * on * step(rough, 0.9);
  float seen = 1.0 - smoothstep(0.10, 0.45, px);
  if (seen > 0.0) {
    // Two sizes of pit, a foot and a heel; the wind's ripples do not last between them.
    float fine = 1.0 - smoothstep(0.03, 0.14, px);
    // Turned and bent, or a low sun shows the lattice the noise is made on.
    vec2 q = mat2(0.80, 0.60, -0.60, 0.80) * p / 0.62, r = mat2(0.92, -0.39, 0.39, 0.92) * p / 0.19;
    q += 0.9 * vec2(vnoise(q * 0.7 + 3.1), vnoise(q * 0.7 + 11.7));
    float c = smoothstep(0.18, 0.72, vnoise(q)), e = vnoise(r);
    float gx = smoothstep(0.18, 0.72, vnoise(q + vec2(0.22, 0.0))) - c + 0.35 * fine * (vnoise(r + vec2(0.3, 0.0)) - e);
    float gy = smoothstep(0.18, 0.72, vnoise(q + vec2(0.0, 0.22))) - c + 0.35 * fine * (vnoise(r + vec2(0.0, 0.3)) - e);
    s.grad = s.grad * (1.0 - 0.55 * dry * seen) + vec2(gx, gy) * mat2(0.80, 0.60, -0.60, 0.80) * 0.55 * dry * seen;
    s.albedo *= 1.0 + ((c - 0.55) * 0.13 + (e - 0.5) * 0.10 * fine) * dry * seen;
  }
  float ridge = abs(fbm(p * 0.021 + 7.3, 3) - 0.45);
  float track = (1.0 - smoothstep(0.006, 0.030, ridge)) * dry;
  s.albedo *= mix(vec3(1.0), vec3(0.93, 0.92, 0.90), track * 0.8);
  // Paler and warmer the further from the water: what the wind sorted and bleached.
  s.albedo *= mix(vec3(1.0), vec3(1.05, 1.04, 1.00), smoothstep(18.0, 45.0, land) * on);

  // The strip the waves keep wet: darker, smooth, and the sky in it.
  float wetTo = mix(1.1, 6.2, sea) + bend * mix(0.8, 4.5, sea);
  float wet = (1.0 - smoothstep(wetTo * 0.45, wetTo, land)) * on;
  s.albedo *= mix(vec3(1.0), vec3(0.60, 0.60, 0.63), wet);
  s.grad *= 1.0 - 0.85 * wet;
  s.roughness = mix(s.roughness, 0.34, wet);

  // Weed and shells, in two broken lines: today's high water and an older one.
  for (int k = 0; k < 2; k++) {
    float at = wetTo + 1.6 + float(k) * 3.4 + bend * 2.0;
    float w = 0.28 + 0.5 * rag;
    float line = exp(-pow((land - at) / max(w, reach * 0.7), 2.0)) * min(1.0, w / reach) * smoothstep(0.42, 0.62, rag);
    s.albedo *= 1.0 - line * (k == 0 ? 0.42 : 0.24) * on * mix(0.4, 1.0, sea);
  }

  // The run-up: a film that climbs fast, drains slowly, with froth at its edge.
  float f = fract(waveClock(p, t) * 2.0);
  float climb = smoothstep(0.0, 0.20, f) * (1.0 - smoothstep(0.20, 0.92, f));
  float run = (0.25 + 4.0 * climb * (0.55 + 0.9 * rag)) * sea * on;
  float film = (1.0 - smoothstep(run - max(0.25, reach), run, land)) * step(0.02, run);
  s.albedo = mix(s.albedo, s.albedo * vec3(0.80, 0.90, 0.95) + vec3(0.010, 0.022, 0.026), film * 0.8);
  s.roughness = mix(s.roughness, 0.07, film);
  float w = 0.16 + 0.35 * rag;
  float froth = exp(-pow((land - run + w) / max(w, reach * 0.7), 2.0)) * min(1.0, w / reach) * smoothstep(0.05, 0.3, run);
  froth = max(froth, film * smoothstep(0.55, 0.72, fbm(p * 2.1, 3)) * climb);
  s.albedo = mix(s.albedo, vec3(0.88, 0.91, 0.91), froth * 0.9);
  s.roughness = mix(s.roughness, 0.7, froth);
}
`
