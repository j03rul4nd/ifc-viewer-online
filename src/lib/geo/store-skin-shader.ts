// ─── store-skin-shader ────────────────────────────────────────────────────────
// What a shop building is clad in and what is hung on it, drawn per pixel inside
// the facades' one material (facade-shader): display windows, panels, fins,
// louvres, bands of light, blank signs and screens. mall-block lays the quads.
//
// A quad says which one it is with a NEGATIVE aFacB.x, which no window wall and
// no roof has. aFacA is (along, up, width, height) in metres of the quad itself,
// aFacB.zw two sizes, aFacC a colour and a seed.
//
// Signs and screens carry shapes and colours only. No letters, no marks of a
// firm: what a real one says is not ours to make up.

export const SKIN = { screen: -1, sign: -2, display: -3, panels: -4, band: -5, fins: -6, louvres: -7, roof: -8 } as const
export type SkinKind = keyof typeof SKIN

/** Between the wall's and the roof's branches of the facade fragment. */
export const STORE_SKIN_GLSL = /* glsl */ `
        } else if (vFacB.x < -0.5) {
          float mode = floor(0.5 - vFacB.x), seed = floor(vFacC.w * 8.0 + 0.5);
          float u = vFacA.x, h = vFacA.y, W = max(vFacA.z, 0.1), H = max(vFacA.w, 0.1);
          float wu = max(fwidth(u), 1e-4), wh = max(fwidth(h), 1e-4), wide = max(wu, wh);
          vec3 base = diffuseColor.rgb, tint = vFacC.rgb;
          facRough = 0.6;
          if (mode < 1.5) {
            // A SCREEN: slow fields of colour, never a picture of anything.
            vec2 q = vec2(u / W, h / H);
            float a = facHash(vec3(seed, 1.0, 2.0)) * 6.283, s = dot(q - 0.5, vec2(cos(a), sin(a)));
            vec3 c0 = 0.5 + 0.5 * cos(6.283 * (facHash(vec3(seed, 3.0, 1.0)) + vec3(0.0, 0.33, 0.67)));
            vec3 c1 = 0.5 + 0.5 * cos(6.283 * (facHash(vec3(seed, 3.0, 1.0)) + 0.32 + vec3(0.0, 0.33, 0.67)));
            vec3 c = mix(c0, c1, smoothstep(-0.35, 0.35, s + 0.10 * sin(q.x * 7.0 + a) ));
            float ring = length((q - vec2(0.32 + 0.36 * facHash(vec3(seed, 5.0, 4.0)), 0.5)) * vec2(W / H, 1.0));
            c = mix(c, vec3(0.92), 0.75 * smoothstep(0.30 + wh / H, 0.30 - wh / H, ring) * step(0.4, facHash(vec3(seed, 6.0, 4.0))));
            c = mix(c, c1 * 0.35, 0.8 * smoothstep(0.02, -0.02, abs(q.y - 0.16) - 0.05));
            float rim = min(min(u, W - u), min(h, H - h));
            float on = smoothstep(0.10 - wide, 0.10 + wide, rim);
            c *= c;
            diffuseColor.rgb = mix(vec3(0.03), c * 0.62 + 0.03, on);
            facGlow = on * 1.15; facLamp = (c * 1.3 + 0.05) / max(uGlowColor, vec3(0.08));
            facRough = 0.35;
          } else if (mode < 2.5) {
            // A SIGN: a lit box in its frame, an emblem and a stroke or two on it.
            float rim = min(min(u, W - u), min(h, H - h)), r1 = facHash(vec3(seed, 7.0, 1.0)), r2 = facHash(vec3(seed, 7.0, 2.0));
            vec3 ink = dot(tint, vec3(0.33)) > 0.34 ? (r1 < 0.4 ? vec3(0.42, 0.03, 0.03) : r1 < 0.7 ? vec3(0.03, 0.06, 0.24) : vec3(0.05)) : vec3(0.88, 0.86, 0.80);
            bool tall = H > W;
            float s = min(W, H);
            vec2 e = tall ? vec2(u - W * 0.5, h - H + s * 0.55) : vec2(u - s * 0.6, h - H * 0.5);
            float d = r2 < 0.35 ? length(e) - s * 0.27 : r2 < 0.6 ? abs(length(e) - s * 0.22) - s * 0.06 : r2 < 0.8 ? max(abs(e.x), abs(e.y)) - s * 0.23 : (abs(e.x) + abs(e.y)) - s * 0.31;
            float mark = clamp(0.5 - d / wide, 0.0, 1.0);
            // Strokes: one long, one short, along the free part.
            vec2 o = tall ? vec2(u - W * 0.5, H - s * 1.15 - h) : vec2(h - H * 0.5, u - s * 1.25);
            float room = (tall ? H : W) - s * 1.45;
            float stroke = step(s * 0.6, room) * step(0.0, o.y) * step(o.y, room) * max(facCover(o.x - s * 0.13, s * 0.055, wide), facCover(o.x + s * 0.13, s * 0.055, wide) * step(o.y, room * (0.4 + 0.4 * r1)));
            float shape = max(mark, stroke) * (1.0 - smoothstep(0.10, 0.45, wide / s));
            float on = smoothstep(0.05 - wide, 0.05 + wide, rim);
            vec3 c = mix(tint, ink, shape * 0.9);
            diffuseColor.rgb = mix(vec3(0.10), c, on);
            facGlow = on * 0.80; facLamp = (c * 1.05 + 0.015) / max(uGlowColor, vec3(0.08));
            facRough = 0.45;
          } else if (mode < 3.5) {
            // DISPLAY WINDOWS: panes a few metres wide, a shallow lit room, shapes on stands.
            float bay = W / max(1.0, floor(W / max(vFacB.z, 1.0) + 0.5)), id = floor(u / bay), cu = (fract(u / bay) - 0.5) * bay;
            float r = facHash(vec3(id, seed, 1.0)), far = smoothstep(0.15, 0.6, wu / bay);
            vec3 Nw = normalize(vLookN), Tw = vec3(Nw.z, 0.0, -Nw.x), eye = normalize(cameraPosition - vLookPos);
            vec2 slide = clamp(vec2(dot(eye, Tw), eye.y) / max(dot(eye, Nw), 0.15), -3.0, 3.0) * (1.0 - far);
            vec2 in2 = vec2(cu, h) - slide * 0.9;
            vec3 paint = r < 0.35 ? vec3(0.42, 0.38, 0.33) : r < 0.6 ? vec3(0.30, 0.34, 0.38) : r < 0.8 ? vec3(0.44, 0.24, 0.20) : vec3(0.24, 0.23, 0.22);
            vec3 room = paint * mix(0.55, 1.15, clamp(in2.y / H, 0.0, 1.0));
            float person = 0.0;
            for (int i = 0; i < 3; i++) {
              float x = (float(i) - 1.0) * bay * 0.27 + (facHash(vec3(id, float(i), seed)) - 0.5) * 0.5, y = in2.y - 0.45;
              float w = y < 0.8 ? 0.11 : y < 1.35 ? 0.19 : 0.09;
              person = max(person, facCover(in2.x - x, w, wu) * step(0.0, y) * step(y, 1.68) * step(0.3, facHash(vec3(id, float(i), seed + 3.0))));
            }
            room = mix(room, mix(vec3(0.10, 0.09, 0.09), vec3(0.45, 0.40, 0.34), facHash(vec3(id, seed, 9.0))), person * 0.85 * (1.0 - far));
            float frame = max(1.0 - facCover(cu, bay * 0.5 - 0.05, wu), max(facCover(h - H, 0.12, wh), facCover(h, 0.14, wh)));
            frame = max(frame, facCover(h - 2.7, 0.03, wh) * step(0.55, r));
            float sheen = 0.16 + 0.6 * pow(1.0 - max(dot(eye, Nw), 0.0), 5.0);
            vec3 glass = mix(room * 0.42, vec3(0.34, 0.36, 0.38), sheen);
            diffuseColor.rgb = mix(glass, base, frame * (1.0 - 0.7 * far));
            facGlow = (1.0 - frame) * (0.55 + 0.45 * r) * dot(room, vec3(1.35)) ;
            facLamp = mix(vec3(0.85, 1.10, 2.4), vec3(1.0, 1.02, 1.3), step(0.5, facHash(vec3(seed, id, 4.0))));
            facRough = mix(uGlassRoughness, 0.6, frame);
          } else if (mode < 4.5) {
            // PANELS of metal, stone or concrete, each a shade of its own, with their joints.
            vec2 cell = max(vFacB.zw, vec2(0.3)), q = vec2(u, h) / cell, j = abs(fract(q) - 0.5);
            float seen = 1.0 - smoothstep(0.05, 0.4, wide / min(cell.x, cell.y)), near = 1.0 - smoothstep(0.02, 0.10, wide);
            float shade = 1.0 + 0.10 * seen * (facHash(vec3(floor(q), seed)) - 0.5);
            shade *= 1.0 - 0.34 * seen * max(facCover((j.x - 0.5) * cell.x, 0.018, wu), facCover((j.y - 0.5) * cell.y, 0.018, wh));
            shade *= 1.0 + 0.05 * near * facCover((j.y - 0.46) * cell.y, 0.03, wh);
            shade *= mix(0.92, 1.03, clamp(h / 25.0, 0.0, 1.0)) * (1.0 + 0.03 * sin(u * 0.23 + seed) * sin(h * 0.31 + seed));
            diffuseColor.rgb = base * shade;
            facRough = 0.58;
          } else if (mode < 5.5) {
            // A BAND OF LIGHT: an opal strip by day.
            diffuseColor.rgb = base;
            facGlow = 1.0; facLamp = (tint * 1.25) / max(uGlowColor, vec3(0.08));
          } else if (mode > 7.5) {
            // A ROOF of a temple, in metres along the eave and up the slope: rows of round
            // tiles over flat ones, sheets of copper gone green, or bark laid a finger thick.
            float turn = vFacB.z, near = 1.0 - smoothstep(0.05, 0.17, wu), rows = 1.0 - smoothstep(0.08, 0.26, wh);
            float shade = 1.0 + 0.07 * sin(u * 0.41 + seed) * sin(h * 0.57 + seed * 1.7);
            if (turn < 1.5) {
              float r = abs(fract(u / 0.34) - 0.5) * 0.34, row = floor(h / 0.36);
              shade *= mix(1.0, mix(0.66, 1.26, smoothstep(0.105, 0.045, r)), near);
              shade *= 1.0 - 0.30 * near * facCover(r - 0.10, 0.014, wu);
              shade *= 1.0 - 0.26 * rows * facCover((fract(h / 0.36) - 0.5) * 0.36, 0.022, wh);
              shade *= 1.0 + 0.16 * near * (facHash(vec3(floor(u / 0.34), row, seed)) - 0.5);
              // The eave ends in a line of round tile heads.
              shade *= 1.0 + 0.35 * near * step(h, 0.12) * smoothstep(0.09, 0.05, r);
            } else if (turn < 2.5) {
              float row = floor(h / 0.62), s = (fract(u / 1.1 + 0.5 * mod(row, 2.0)) - 0.5) * 1.1;
              shade *= 1.0 - 0.24 * rows * facCover((fract(h / 0.62) - 0.5) * 0.62, 0.016, wh);
              shade *= 1.0 - 0.16 * near * facCover(abs(s) - 0.55, 0.014, wu);
              float worn = facHash(vec3(floor(u / 1.1 + 0.5 * mod(row, 2.0)), row, seed));
              shade *= 1.0 + 0.13 * rows * (worn - 0.5);
              base = mix(base, vec3(0.150, 0.118, 0.080), 0.20 * rows * step(0.88, worn) + 0.10 * smoothstep(0.2, 1.0, sin(u * 0.9 + seed) * sin(h * 0.35)));
            } else {
              shade *= 1.0 - 0.22 * (1.0 - smoothstep(0.03, 0.09, wh)) * facStripes(h / 0.11, wh / 0.11, 0.35);
              shade *= 1.0 + 0.12 * near * (facHash(vec3(floor(u / 0.2), floor(h / 0.11), seed)) - 0.5);
            }
            diffuseColor.rgb = base * shade;
            facRough = turn < 1.5 ? 0.62 : 0.78;
          } else {
            // FINS upright, or LOUVRES across: slats a hand deep before a dark wall of glass.
            bool up = mode < 6.5;
            float x = up ? u : h, w = up ? wu : wh, period = max(vFacB.z, 0.15), duty = clamp(vFacB.w, 0.1, 0.9);
            vec3 Nw = normalize(vLookN), Tw = vec3(Nw.z, 0.0, -Nw.x), eye = normalize(cameraPosition - vLookPos);
            float facing = max(dot(eye, Nw), 0.12), lean = clamp((up ? dot(eye, Tw) : eye.y) / facing, -4.0, 4.0);
            float sunN = max(dot(uSunDir, Nw), 0.12), sl = clamp((up ? dot(uSunDir, Tw) : uSunDir.y) / sunN, -4.0, 4.0) * step(0.02, dot(uSunDir, Nw));
            float deep = period * 0.7, f = fract(x / period), slat = step(f, duty);
            float fine = clamp(w / period * 1.6 - 0.15, 0.0, 1.0);
            // Going in at a slant one meets the cheek of the next slat before the wall.
            float gap = (f - duty) * period, room = (1.0 - duty) * period;
            float reach = lean > 0.0 ? gap / max(lean, 1e-3) : (room - gap) / max(-lean, 1e-3);
            float cheek = step(reach, deep);
            float lit = 0.55 + 0.45 * step(abs(sl) * deep, room);
            float k = floor(h / 4.6);
            vec3 behind = mix(vec3(0.075, 0.088, 0.098), vec3(0.16, 0.18, 0.20), 0.5 + 0.5 * facHash(vec3(k, floor(u / 6.0), seed)));
            vec3 inGap = mix(behind * lit, base * (sign(lean) * sl > 0.0 ? 0.85 : 0.5), cheek);
            float cover = clamp(duty + (1.0 - duty) * min(1.0, abs(lean) * deep / room), 0.0, 1.0);
            vec3 mean = mix(behind * lit, base * mix(0.72, 1.0, duty / max(cover, 0.1)), cover);
            diffuseColor.rgb = mix(mix(inGap, base, slat), mean, fine);
            float open = mix((1.0 - slat) * (1.0 - cheek), 1.0 - cover, fine);
            facGlow = open * step(0.42, facHash(vec3(k, floor(u / 9.0), seed + 5.0))) * 0.8;
            facLamp = mix(vec3(0.75, 1.12, 3.2), vec3(1.0, 1.0, 1.1), step(0.6, facHash(vec3(seed, 2.0, 8.0))));
            facRough = 0.5;
          }
          float foot = mode > 3.5 ? 1.0 - clamp((vLookPos.y - uGroundY) / 3.2, 0.0, 1.0) : 0.0;
          diffuseColor.rgb *= 1.0 - 0.25 * foot * foot;
`
