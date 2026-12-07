// ─── leaf-cards ──────────────────────────────────────────────────────────────
// Presentation crowns built from alpha-tested leaf cards (T-367).
//
// A smooth blob or cone reads as a toy however well it is lit: the silhouette
// is the tell. Real-time foliage breaks the silhouette with many small
// alpha-tested cards carrying a leaf texture, lit as ONE volume (normals point
// out of the crown, not out of each card), with occlusion toward the crown's
// heart, light leaking through from behind, and haze with distance.
//
// Everything here is procedural and original: the leaf atlas is painted on a
// canvas at runtime, the crowns are generated from a seeded RNG. One geometry
// per species, instanced; ~110 triangles a tree, fewer than the authored GLBs.

import * as THREE from 'three'
import type { SurfaceSun } from './surface-shaders'

export type CardSpecies = 'broadleaf' | 'conifer'

/** Deterministic RNG so every build and screenshot grows the same crown. */
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let atlas: THREE.Texture | null = null

/**
 * The leaf atlas: left half a broadleaf spray (overlapping ovate leaves with a
 * midrib), right half a conifer spray (a twig with needle tufts). Greyscale
 * value with a little warmth so the per-instance tint carries the hue; alpha
 * is the leaf shape. 512×256, mipmapped; drawn once per page.
 */
export function leafAtlas(): THREE.Texture | null {
  if (atlas) return atlas
  if (typeof document === 'undefined') return null
  const W = 512, H = 256
  const cv = document.createElement('canvas')
  cv.width = W; cv.height = H
  const g = cv.getContext('2d')
  if (!g) return null
  const r = rng(7)
  // Broadleaf spray.
  for (let i = 0; i < 46; i++) {
    const cx = 20 + r() * 216, cy = 20 + r() * 216
    const d = Math.hypot(cx - 128, cy - 128)
    if (d > 112) continue
    const ang = Math.atan2(cy - 128, cx - 128) + (r() - 0.5) * 1.2
    const len = 26 + r() * 18, wid = len * (0.42 + r() * 0.12)
    g.save(); g.translate(cx, cy); g.rotate(ang)
    const v = 150 + r() * 90
    g.fillStyle = `rgb(${v * 0.98 | 0},${v | 0},${v * 0.86 | 0})`
    g.beginPath()
    g.moveTo(-len / 2, 0)
    g.quadraticCurveTo(0, -wid, len / 2, 0)
    g.quadraticCurveTo(0, wid, -len / 2, 0)
    g.fill()
    // Midrib and a darker edge: the detail that says "leaf" at close range.
    g.strokeStyle = `rgba(255,255,230,0.35)`; g.lineWidth = 1.2
    g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke()
    g.strokeStyle = `rgba(40,50,30,0.35)`; g.lineWidth = 1
    g.beginPath(); g.moveTo(-len / 2, 0); g.quadraticCurveTo(0, -wid, len / 2, 0); g.stroke()
    g.restore()
  }
  // Conifer spray: a twig with needle tufts fanning both ways.
  g.save(); g.translate(384, 128)
  for (let b = 0; b < 7; b++) {
    const by = -100 + b * 32
    const reach = 90 - Math.abs(by) * 0.35
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k < 26; k++) {
        const t = k / 26
        const x0 = side * t * reach, y0 = by + t * 14
        const v = 95 + r() * 70
        g.strokeStyle = `rgb(${v * 0.82 | 0},${v | 0},${v * 0.86 | 0})`
        g.lineWidth = 3
        g.beginPath(); g.moveTo(x0, y0)
        g.lineTo(x0 + side * (6 + r() * 6), y0 - 10 - r() * 8); g.stroke()
        g.beginPath(); g.moveTo(x0, y0)
        g.lineTo(x0 + side * (6 + r() * 6), y0 + 10 + r() * 8); g.stroke()
      }
      g.strokeStyle = 'rgb(70,84,62)'; g.lineWidth = 2.5
      g.beginPath(); g.moveTo(0, by); g.lineTo(side * reach, by + 14); g.stroke()
    }
  }
  g.restore()
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  atlas = tex
  return tex
}

/**
 * One instanced crown, unit-sized like `unitTree`: base on z=0, one unit tall,
 * one unit in radius. Attributes: `aLeaf` (1 leaf card, 0 bark), `aAO` (0 at
 * the crown's heart → 1 on the sunlit shell), `normal` from the crown volume.
 */
export function leafCardGeometry(species: CardSpecies, seed = 1): THREE.BufferGeometry {
  const r = rng(seed * 101 + (species === 'conifer' ? 13 : 3))
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], leaf: number[] = [], ao: number[] = [], card: number[] = []
  const quad = (c: THREE.Vector3, size: number, n: THREE.Vector3, rot: THREE.Quaternion, u0: number, aoV: number) => {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    const uvs = [[u0, 0], [u0 + 0.5, 0], [u0 + 0.5, 1], [u0, 1]]
    const v = new THREE.Vector3()
    // LOD rank (T-367): random per card, so the cards a far tree drops are
    // scattered through the crown, never one side of it.
    const rank = r()
    const pts = corners.map(([x, y]) => v.set(x * size, 0, y * size).applyQuaternion(rot).clone().add(c))
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(pts[i].x, pts[i].y, pts[i].z)
      nrm.push(n.x, n.y, n.z)
      uv.push(uvs[i][0], uvs[i][1])
      leaf.push(1); ao.push(aoV); card.push(c.x, c.y, c.z, rank)
    }
  }
  // Trunk: a tapered hexagonal prism, bark-dark at the foot.
  const trunkTop = species === 'conifer' ? 0.55 : 0.5
  const tr0 = species === 'conifer' ? 0.07 : 0.08, tr1 = 0.035
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2
    const p = [
      [Math.cos(a0) * tr0, Math.sin(a0) * tr0, 0], [Math.cos(a1) * tr0, Math.sin(a1) * tr0, 0],
      [Math.cos(a1) * tr1, Math.sin(a1) * tr1, trunkTop], [Math.cos(a0) * tr1, Math.sin(a0) * tr1, trunkTop],
    ]
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(p[k][0], p[k][1], p[k][2])
      const am = (a0 + a1) / 2
      nrm.push(Math.cos(am), Math.sin(am), 0)
      uv.push(0, 0); card.push(0, 0, 0, -1); leaf.push(0); ao.push(p[k][2] / trunkTop * 0.6 + 0.25)
    }
  }
  const q = new THREE.Quaternion(), e = new THREE.Euler()
  if (species === 'broadleaf') {
    // Clustered cards in an ellipsoid crown, several "branch clumps" so the
    // silhouette has lobes and holes rather than one even sphere.
    const centre = new THREE.Vector3(0, 0, 0.6)
    const rad = new THREE.Vector3(0.95, 0.95, 0.4)
    const lobes = Array.from({ length: 7 }, () => {
      const a = r() * Math.PI * 2, el = (r() - 0.25) * 1.2
      return new THREE.Vector3(Math.cos(a) * Math.cos(el) * 0.55, Math.sin(a) * Math.cos(el) * 0.55, Math.sin(el) * 0.5)
    })
    for (let i = 0; i < 90; i++) {
      const lobe = lobes[i % lobes.length]
      const off = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.7).add(lobe)
      const c = off.clone().multiply(rad).add(centre)
      const shell = Math.min(1, off.length() / 0.75)
      const n = off.clone().divide(rad).normalize()
      n.z += 0.25; n.normalize()
      q.setFromEuler(e.set(r() * Math.PI, r() * Math.PI, r() * Math.PI))
      quad(c, 0.22 + r() * 0.12, n, q, 0, 0.3 + 0.7 * shell)
    }
  } else {
    // Tiered sprays drooping off the stem: a spire that is a stack of
    // branches, not a cone.
    const tiers = 8
    for (let t = 0; t < tiers; t++) {
      const z = 0.16 + (t / tiers) * 0.8
      const reach = 0.95 * (1 - t / tiers) + 0.12
      const n = 11 - Math.floor(t / 2)
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + t * 0.7 + r() * 0.4
        const c = new THREE.Vector3(Math.cos(a) * reach * 0.5, Math.sin(a) * reach * 0.5, z)
        const nn = new THREE.Vector3(Math.cos(a), Math.sin(a), 0.7).normalize()
        // Lay the spray along the branch, tipped down a little.
        const shell = Math.min(1, 0.4 + 0.5 * (t / tiers) + 0.25 * r())
        // A spray along the branch tipped down, crossed by a second one rolled
        // about it, so no conifer reads as a stack of flat boards.
        q.setFromEuler(e.set(-0.4 - r() * 0.25, (r() - 0.5) * 0.6, a - Math.PI / 2, 'ZXY'))
        quad(c, reach * 0.36, nn, q, 0.5, shell)
        q.setFromEuler(e.set(-0.4 - r() * 0.25, Math.PI / 2 + (r() - 0.5) * 0.6, a - Math.PI / 2, 'ZXY'))
        quad(c, reach * 0.3, nn, q, 0.5, shell)
      }
    }
    // Leader tuft at the top.
    q.setFromEuler(e.set(Math.PI / 2, 0, 0))
    quad(new THREE.Vector3(0, 0, 0.95), 0.1, new THREE.Vector3(0, 0, 1), q, 0.5, 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaf, 1))
  geo.setAttribute('aAO', new THREE.Float32BufferAttribute(ao, 1))
  geo.setAttribute('aCard', new THREE.Float32BufferAttribute(card, 4))
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

function sunDir(sun: SurfaceSun): THREE.Vector3 {
  const az = (sun.azimuthDeg * Math.PI) / 180, al = (sun.altitudeDeg * Math.PI) / 180
  // Azimuth clockwise from north (+y), z up — the map's frame.
  return new THREE.Vector3(Math.sin(az) * Math.cos(al), Math.cos(az) * Math.cos(al), Math.sin(al)).normalize()
}

/**
 * Leaf-card material: alpha-tested atlas, per-instance tint (`aTint`), volume
 * AO, hemisphere sky fill, back-light translucency, a soft sheen, wind, and
 * aerial perspective toward a blue-grey haze with distance. `metresPerUnit`
 * converts view-space length (normalized map units) into metres.
 */
export function createLeafCardMaterial(opts: { sun: SurfaceSun; mToN: number }): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: leafAtlas(), alphaTest: 0.42, side: THREE.DoubleSide, metalness: 0, roughness: 0.75,
  })
  mat.name = 'leaf-cards'
  mat.customProgramCacheKey = () => 'leaf-cards'
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDir(opts.sun) },
    uMToN: { value: opts.mToN },
  }
  mat.userData.uniforms = uniforms
  mat.userData.animated = true
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        attribute float aLeaf;
        attribute float aAO;
        attribute vec4 aCard;
        attribute vec3 aTint;
        uniform float uTime;
        uniform float uMToN;
        varying float vLeaf;
        varying float vAO;
        varying vec3 vTint;
        varying vec3 vWorldN;
        varying float vDistM;
      `)
      .replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        vLeaf = aLeaf; vAO = aAO; vTint = aTint;
        #ifdef USE_INSTANCING
          vec2 seat = instanceMatrix[3].xy * 4.0e5;
          float ph = (fract(seat.x) + fract(seat.y * 1.31)) * 6.2832;
          float hh = clamp(position.z, 0.0, 1.0);
          float gust = sin(uTime * 1.2 + ph) * 0.6 + sin(uTime * 2.7 + ph * 1.7) * 0.25;
          // Leaves flutter on their own, faster, on top of the crown's sway.
          float flutter = sin(uTime * 7.0 + position.x * 23.0 + position.y * 17.0 + ph) * 0.012 * aLeaf;
          transformed.xy += vec2(0.8, 0.45) * gust * 0.035 * hh * hh + flutter;
          transformed.z += flutter;
          // Distance LOD (T-367): beyond ~120 m a crown keeps a shrinking,
          // random share of its cards (down to 30 % past ~700 m) and the
          // survivors grow to cover the same silhouette. The cut is per card
          // and continuous with distance, so the change fades in as a dither
          // rather than popping, and far woods cost a third of the fill.
          vec4 wp = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.6, 1.0);
          float dM = length((viewMatrix * wp).xyz); // scene units are metres
          float keep = mix(1.0, 0.3, smoothstep(120.0, 700.0, dM));
          if (aCard.w >= 0.0) {
            vec3 local = transformed - aCard.xyz;
            float grow = aCard.w < keep ? inversesqrt(keep) * (1.0 + 0.25 * smoothstep(300.0, 1200.0, dM)) : 0.0;
            transformed = aCard.xyz * (1.0 + 0.15 * smoothstep(300.0, 1200.0, dM)) + local * grow;
          }
        #endif
      `)
      .replace('#include <defaultnormal_vertex>', /* glsl */ `
        #include <defaultnormal_vertex>
        #ifdef USE_INSTANCING
          vWorldN = normalize((modelMatrix * instanceMatrix * vec4(objectNormal, 0.0)).xyz);
        #else
          vWorldN = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);
        #endif
      `)
      .replace('#include <fog_vertex>', /* glsl */ `
        #include <fog_vertex>
        vDistM = length(mvPosition.xyz);
      `)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        uniform vec3 uSunDir;
        varying float vLeaf;
        varying float vAO;
        varying vec3 vTint;
        varying vec3 vWorldN;
        varying float vDistM;
      `)
      .replace('#include <map_fragment>', /* glsl */ `
        #ifdef USE_MAP
          vec4 texel = texture2D(map, vMapUv);
          if (vLeaf > 0.5) {
            diffuseColor.a *= texel.a;
            // The atlas carries value only; the instance tint carries hue.
            float lum = dot(texel.rgb, vec3(0.3, 0.59, 0.11));
            // Needles (right half of the atlas) are darker and bluer than leaves.
            float needle = step(0.5, vMapUv.x);
            // Fir needles hold a deep blue-green under any sun: pull the tint there
            // so a low golden light does not turn the spruce woods tan.
            vec3 fir = mix(vTint, vec3(0.10, 0.30, 0.17), 0.7);
            diffuseColor.rgb *= mix(vTint * (0.45 + 0.75 * lum), fir * (0.8 + 0.6 * lum), needle);
          } else {
            diffuseColor.rgb *= vec3(0.30, 0.22, 0.15);
          }
        #endif
      `)
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        // Volume AO: the crown's heart and the trunk's foot sit in shade.
        diffuseColor.rgb *= mix(0.32, 1.0, vAO * vAO);
        // Rich, saturated foliage (T-367): the atlas mixes toward grey, and a
        // canopy that reads grey reads dead. Push chroma back past the tint.
        float fl = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = max(mix(vec3(fl), diffuseColor.rgb, 1.0 + 0.45 * vLeaf), 0.0);
      `)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        #include <emissivemap_fragment>
        vec3 Nw = normalize(vWorldN);
        // Hemisphere fill: cool sky from above, warm bounce from the ground.
        vec3 hemi = mix(vec3(0.16, 0.20, 0.12), vec3(0.36, 0.46, 0.60), Nw.z * 0.5 + 0.5);
        totalEmissiveRadiance += diffuseColor.rgb * hemi * 0.3 * mix(0.4, 1.0, vAO);
        // Translucency: sun leaking through the leaves on the far side.
        float back = clamp(dot(-normalize(vViewPosition), (viewMatrix * vec4(uSunDir, 0.0)).xyz), 0.0, 1.0);
        float thin = clamp(1.0 - dot(Nw, uSunDir) * 0.5, 0.0, 1.0);
        // Thin broad leaves glow when backlit; needles hardly transmit at all.
        float needleT = step(0.5, vMapUv.x);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.6, 1.4, 0.7) * pow(back, 3.0) * thin * 0.6 * vLeaf * vAO * (1.0 - 0.85 * needleT);
      `)
      .replace('#include <opaque_fragment>', /* glsl */ `
        // Aerial perspective: woods fade to blue-grey haze with distance.
        float haze = 1.0 - exp(-max(vDistM - 300.0, 0.0) / 3200.0);
        outgoingLight = mix(outgoingLight, vec3(0.50, 0.58, 0.67), clamp(haze, 0.0, 0.45));
        #include <opaque_fragment>
      `)
  }
  return mat
}

let shadowTex: THREE.Texture | null = null

/** Radial alpha for the contact shadow under each tree. */
function contactShadowTexture(): THREE.Texture | null {
  if (shadowTex) return shadowTex
  if (typeof document === 'undefined') return null
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const g = cv.getContext('2d')
  if (!g) return null
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(0,0,0,0.55)')
  grad.addColorStop(0.45, 'rgba(0,0,0,0.3)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  shadowTex = new THREE.CanvasTexture(cv)
  return shadowTex
}

/** A soft, darkening disc for trunk bases: one transparent instanced draw. */
export function contactShadowMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({
    map: contactShadowTexture(), transparent: true, depthWrite: false, color: 0x1a2410,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
  m.name = 'contact-shadow'
  return m
}

/** Unit disc quad on z=0, radius 1. */
export function contactShadowGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(2, 2)
  return g
}
