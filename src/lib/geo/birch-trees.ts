// ─── birch-trees ──────────────────────────────────────────────────────────────
// The pale-trunked wood of the northern snow countries (dakekanba in Hokkaido, mountain
// birch in Lapland, aspen in the Rockies): bare in winter, light green in summer.
//
// A bare tree is mostly air: no blob and no cone reads as one. The far ones are three
// cards of drawn branches; the few nearest have a trunk and boughs that turn with the
// view. In leaf they are lobed crowns on the same trunks. Colours and light are those of
// the wood the ground paints further off (forest-shader). Kind and place are ESTIMATES.

import * as THREE from 'three'
import { FOREST, FOREST_PARS } from './forest-shader'
import { MOUNTAIN, MOUNTAIN_PARS } from './mountain-relief'
import { canopyGeometry } from './tree-geometry'

export interface Birch { x: number; y: number; z: number; heightM: number; u: number }

export interface Birches {
  group: THREE.Group
  /** `near`: the ones given boughs of their own. */
  update(near: readonly Birch[], far: readonly Birch[]): void
  setWinter(on: boolean): void
  dispose(): void
}

function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SHEET = 1024
/** Cells of the sheet: four trees, two bunches of twigs alone, one crown from above. */
const TREE_W = 0.25, TREE_H = 0.5

/** One bough and all that grows from it, drawn from thick to thin. */
function bough(g: CanvasRenderingContext2D, rnd: () => number, x: number, y: number, angle: number, len: number, wide: number, depth: number): void {
  const bend = (rnd() - 0.5) * 0.5, steps = 4
  let px = x, py = y, a = angle
  for (let i = 0; i < steps; i++) {
    a += bend / steps + (rnd() - 0.5) * 0.16
    const nx = px + Math.cos(a) * len / steps, ny = py + Math.sin(a) * len / steps, w = wide * (1 - (i / steps) * 0.55)
    // Pale where it is thick, dark where it is a twig.
    const t = Math.min(1, w / 7)
    g.strokeStyle = `rgb(${Math.round(112 + 112 * t)},${Math.round(101 + 115 * t)},${Math.round(97 + 105 * t)})` // theme-allow-color: 3D scene material
    g.lineWidth = Math.max(0.9, w)
    g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke()
    // Snow along the top of what lies flat enough to hold it.
    if (w > 1.6 && Math.abs(Math.cos(a)) > 0.45) {
      g.strokeStyle = 'rgba(244,247,252,0.95)' // theme-allow-color: 3D scene material
      g.lineWidth = Math.max(0.9, w * 0.5)
      g.beginPath(); g.moveTo(px, py - w * 0.4); g.lineTo(nx, ny - w * 0.4); g.stroke()
    }
    if (depth > 0 && i > 0) {
      const side = rnd() < 0.5 ? -1 : 1
      bough(g, rnd, nx, ny, a + side * (0.45 + rnd() * 0.5), len * (0.52 + rnd() * 0.2), w * 0.55, depth - 1)
      if (rnd() < 0.55) bough(g, rnd, nx, ny, a - side * (0.4 + rnd() * 0.5), len * (0.42 + rnd() * 0.2), w * 0.45, depth - 1)
    }
    px = nx; py = ny
  }
}

let sheet: THREE.Texture | null = null

function birchSheet(): THREE.Texture {
  if (sheet) return sheet
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  const g = canvas?.getContext('2d', { willReadFrequently: true })
  if (!canvas || !g) return (sheet = new THREE.DataTexture(new Uint8Array([140, 130, 120, 255]), 1, 1))
  canvas.width = canvas.height = SHEET
  g.lineCap = 'round'
  const rnd = random(90210), w = SHEET * TREE_W, h = SHEET * TREE_H
  const inside = (x: number, y: number, cw: number, ch: number, draw: () => void): void => { g.save(); g.beginPath(); g.rect(x + 1, y + 1, cw - 2, ch - 2); g.clip(); draw(); g.restore() }
  for (let i = 0; i < 4; i++) inside(i * w, 0, w, h, () => {
    // One stem, or two or three from one foot, as the wind and the snow leave them.
    const stems = i === 1 ? 2 : i === 3 ? 3 : 1
    for (let s = 0; s < stems; s++) {
      const lean = (s - (stems - 1) / 2) * 0.26 + (rnd() - 0.5) * 0.1
      let x = (i + 0.5) * w + (s - (stems - 1) / 2) * 7, y = h
      const wide = stems === 1 ? 13 : 9.5, tall = h * (0.80 + 0.12 * rnd()), n = 13
      for (let k = 0; k < n; k++) {
        const t = k / n, a = -Math.PI / 2 + lean * (0.5 + t) + (rnd() - 0.5) * 0.14
        const nx = x + Math.cos(a) * tall / n, ny = y + Math.sin(a) * tall / n, ww = wide * (1 - 0.82 * t)
        g.strokeStyle = t < 0.75 ? '#dcd6cb' : '#9d9088' // theme-allow-color: 3D scene material
        g.lineWidth = ww
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke()
        // The shaded side, and the dark marks across the bark.
        g.strokeStyle = 'rgba(96,84,80,0.45)' // theme-allow-color: 3D scene material
        g.lineWidth = ww * 0.32
        g.beginPath(); g.moveTo(x + ww * 0.33, y); g.lineTo(nx + ww * 0.33, ny); g.stroke()
        if (t < 0.7) for (let q = 0; q < 2; q++) {
          g.fillStyle = 'rgba(58,48,46,0.75)' // theme-allow-color: 3D scene material
          g.fillRect(x + (rnd() - 0.6) * ww * 0.8, y + (ny - y) * rnd(), ww * (0.25 + 0.3 * rnd()), 1.6)
        }
        if (t > 0.24) for (const side of [-1, 1]) if (rnd() < 0.86) {
          bough(g, rnd, nx, ny, -Math.PI / 2 + side * (0.55 + 0.5 * rnd()), w * (0.46 - 0.22 * t) * (0.75 + 0.45 * rnd()), ww * 0.5, 2)
        }
        x = nx; y = ny
      }
    }
  })
  // Twigs with no trunk, for the trees that have a real one.
  for (let i = 0; i < 2; i++) inside(i * w, h, w, h, () => {
    for (let k = 0; k < 15; k++) {
      const t = 0.12 + 0.8 * rnd(), side = rnd() < 0.5 ? -1 : 1
      bough(g, rnd, (i + 0.5) * w + side * w * 0.06 * rnd(), h + h * (1 - t), -Math.PI / 2 + side * (0.35 + 0.75 * rnd()), w * (0.40 - 0.16 * t), 4.2 - 2 * t, 2)
    }
  })
  inside(2 * w, h, 2 * w, h, () => {
    for (let k = 0; k < 13; k++) bough(g, rnd, 3 * w, h * 1.5, (k / 13) * 6.283 + rnd() * 0.3, w * 0.66, 5, 2)
  })
  // Bark colour under the clear pixels too, or every twig gets a black rim in the mips.
  const px = g.getImageData(0, 0, SHEET, SHEET), d = px.data
  const out = new Uint8Array(d.length)
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]
    if (a > 8) { out[i] = d[i]; out[i + 1] = d[i + 1]; out[i + 2] = d[i + 2] } else { out[i] = 134; out[i + 1] = 122; out[i + 2] = 117 }
    out[i + 3] = a
  }
  const t = new THREE.DataTexture(out, SHEET, SHEET, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.colorSpace = THREE.SRGBColorSpace
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter
  t.generateMipmaps = true; t.anisotropy = 4
  t.needsUpdate = true
  return (sheet = t)
}

/** Two crossed uprights and one crown from above, 1 tall and 1 in radius. `twigs`: the cells without a trunk. */
function cards(twigs: boolean): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], kind: number[] = []
  const quad = (p: number[][], c: [number, number, number, number], k: number): void => {
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); uv.push(i === 0 || i === 3 ? c[0] : c[2], i < 2 ? c[1] : c[3]); kind.push(k) }
  }
  // Row 0 of the sheet is its top: v runs down, the foot of a tree is at v = 0.5.
  const v0 = twigs ? 1 : TREE_H, v1 = twigs ? TREE_H : 0
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI / 2 + 0.3, c = Math.cos(a), s = Math.sin(a)
    quad([[-c, 0, -s], [c, 0, s], [c, 1, s], [-c, 1, -s]], [0, v0, TREE_W, v1], twigs ? 1 : 0)
  }
  quad([[-0.95, 0.66, 0.95], [0.95, 0.66, 0.95], [0.95, 0.70, -0.95], [-0.95, 0.70, -0.95]], [0.5, 1, 1, 0.5], 2)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1))
  return g
}

/** A trunk and its boughs, 1 tall and 1 in radius, about 230 triangles. */
export function birchBoughs(seed = 7): THREE.BufferGeometry {
  const rnd = random(seed), pos: number[] = [], nor: number[] = []
  const up = new THREE.Vector3(0, 1, 0), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), d = new THREE.Vector3()
  // Drawn as tall as wide and then squeezed: a real birch is some two and a half times taller.
  const limb = (path: THREE.Vector3[], r0: number, r1: number, sides: number): void => {
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], b = path[k], t0 = (k - 1) / (path.length - 1), t1 = k / (path.length - 1)
      d.copy(b).sub(a).normalize(); e1.crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up).normalize(); e2.crossVectors(d, e1)
      for (let i = 0; i < sides; i++) {
        const q = [i / sides, (i + 1) / sides].map((v) => v * Math.PI * 2)
        const n0 = e1.clone().multiplyScalar(Math.cos(q[0])).addScaledVector(e2, Math.sin(q[0])), n1 = e1.clone().multiplyScalar(Math.cos(q[1])).addScaledVector(e2, Math.sin(q[1]))
        const ra = r0 + (r1 - r0) * t0, rb = r0 + (r1 - r0) * t1
        const A = a.clone().addScaledVector(n0, ra), B = a.clone().addScaledVector(n1, ra), C = b.clone().addScaledVector(n1, rb), D = b.clone().addScaledVector(n0, rb)
        for (const [v, n] of [[A, n0], [B, n1], [C, n1], [A, n0], [C, n1], [D, n0]] as const) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z) }
      }
    }
  }
  const H = 2.5, trunk: THREE.Vector3[] = []
  for (let k = 0; k <= 5; k++) trunk.push(new THREE.Vector3((rnd() - 0.5) * 0.10 * k * 0.5, (k / 5) * H * 0.94, (rnd() - 0.5) * 0.10 * k * 0.5))
  limb(trunk, 0.055, 0.012, 5)
  for (let k = 0; k < 11; k++) {
    const t = 0.28 + 0.6 * (k / 11), a = k * 2.4 + rnd(), seg = Math.min(4, Math.floor(t * 5)), base = trunk[seg].clone().lerp(trunk[seg + 1], t * 5 - seg)
    const len = (1 - t * 0.62) * (0.75 + 0.3 * rnd()), mid = base.clone().add(new THREE.Vector3(Math.cos(a) * len * 0.5, len * 0.42, Math.sin(a) * len * 0.5))
    limb([base, mid, base.clone().add(new THREE.Vector3(Math.cos(a) * len * 0.86, len * 1.05, Math.sin(a) * len * 0.86))], 0.026 * (1.15 - t), 0.006, 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.scale(1, 1 / H, 1)
  return g
}

const MAIN = '#include <common>'
const LIT = /* glsl */ `
varying vec3 vBirW;
uniform vec3 uFirSun;
uniform vec3 uFirTint;
uniform float uFirSnow;
${MOUNTAIN_PARS}
${FOREST_PARS}`

function wire(m: THREE.MeshBasicMaterial, vertex: string, paint: string): THREE.MeshBasicMaterial {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, FOREST, MOUNTAIN)
    s.vertexShader = s.vertexShader.replace(MAIN, `${MAIN}\nvarying vec3 vBirW;\nvarying vec3 vBirN;\nvarying vec3 vBirO;\nvarying vec2 vBirUv;\nattribute float aKind;`)
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
	mat4 at = modelMatrix;
	#ifdef USE_INSTANCING
	at = modelMatrix * instanceMatrix;
	#endif
	vBirW = ( at * vec4( transformed, 1.0 ) ).xyz;
	vBirO = vec3( fract( sin( dot( floor( at[ 3 ].xz * 4.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), position.y, length( at[ 1 ].xyz ) );
	${vertex}`)
    s.fragmentShader = s.fragmentShader.replace(MAIN, `${MAIN}\nvarying vec3 vBirN;\nvarying vec3 vBirO;\nvarying vec2 vBirUv;${LIT}`)
      .replace('#include <opaque_fragment>', `{\n${paint}\n\toutgoingLight = c * uFirTint;\n}\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => m.name
  if (m.alphaToCoverage) {
    // Coverage comes from alpha, and alpha must not reach the page behind the canvas (tree-crowns).
    m.blending = THREE.CustomBlending
    m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor
  }
  return m
}

const NORMAL = 'vec3 s2 = vec3( dot( at[ 0 ].xyz, at[ 0 ].xyz ), dot( at[ 1 ].xyz, at[ 1 ].xyz ), dot( at[ 2 ].xyz, at[ 2 ].xyz ) );\n\tvBirN = mat3( at ) * ( normal / s2 );'

function cardMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ name: 'birch-cards', side: THREE.DoubleSide, map: birchSheet(), alphaToCoverage: true })
  return wire(m, /* glsl */ `
	// Each tree one of the drawn ones, and half of them turned round.
	float pick = floor( vBirO.x * 4.0 );
	vBirUv = aKind < 0.5 ? uv + vec2( pick * ${TREE_W}, 0.0 ) : aKind < 1.5 ? uv + vec2( mod( pick, 2.0 ) * ${TREE_W}, 0.0 ) : uv;
	vBirN = vec3( 0.0, 1.0, 0.0 );`, /* glsl */ `
	vec4 t = texture2D( map, vBirUv );
	// Coverage falls with every mip of something this thin: given back, a wood does not thin out with distance.
	vec2 px = fwidth( vBirUv ) * ${SHEET.toFixed(1)};
	float mip = max( 0.0, log2( max( px.x, px.y ) ) );
	float a = clamp( t.a * ( 1.0 + mip * 0.55 ), 0.0, 1.0 );
	if ( a < 0.16 ) discard;
	float sunny = mix( 0.45, 1.0, mtnSun( vBirW ) );
	float lam = clamp( 0.35 + 0.65 * uFirSun.y + 0.12, 0.0, 1.0 ) * sunny;
	vec3 c = t.rgb * mix( vec3( 0.42, 0.50, 0.66 ), vec3( 1.02, 0.99, 0.95 ), lam );
	diffuseColor.a = clamp( ( a - 0.16 ) / max( fwidth( a ), 0.02 ) + 0.35, 0.0, 1.0 );`)
}

function stemMaterial(): THREE.MeshBasicMaterial {
  return wire(new THREE.MeshBasicMaterial({ name: 'birch-stems' }), NORMAL, /* glsl */ `
	vec3 n = normalize( vBirN );
	float lam = clamp( dot( n, uFirSun ) * 0.8 + 0.35, 0.0, 1.0 ) * mix( 0.45, 1.0, mtnSun( vBirW ) );
	float up = vBirO.y * vBirO.z;
	// Dark marks across the bark, and the grey foot of an old tree.
	float mark = smoothstep( 0.62, 0.74, firNoise( vec2( atan( n.x, n.z ) * 1.6 + vBirO.x * 9.0, up * 7.0 ) ) );
	vec3 bark = mix( vec3( 0.74, 0.70, 0.63 ), vec3( 0.10, 0.08, 0.075 ), mark * 0.8 ) * mix( 0.62, 1.0, smoothstep( 0.0, 1.2, up ) );
	bark = mix( bark, vec3( 0.23, 0.18, 0.16 ), smoothstep( 0.55, 0.95, vBirO.y ) );
	vec3 c = bark * mix( vec3( 0.40, 0.47, 0.60 ), vec3( 1.0, 0.98, 0.94 ), lam );
	c = mix( c, FIR_WHITE * ( 0.55 + 0.8 * lam ), uFirSnow * smoothstep( 0.45, 0.8, n.y ) );`)
}

function leafMaterial(): THREE.MeshBasicMaterial {
  return wire(new THREE.MeshBasicMaterial({ name: 'birch-leaves', alphaToCoverage: true, side: THREE.DoubleSide }), NORMAL, /* glsl */ `
	vec3 n = normalize( vBirN );
	float near = 1.0 - smoothstep( 60.0, 220.0, distance( vBirW, cameraPosition ) );
	vec2 q = vec2( atan( n.x, n.z ) * 3.4, vBirW.y * 1.1 ) + vBirO.x * 30.0;
	float g = firNoise( q * 2.1 ) * 0.5 + firNoise( q * 6.3 ) * 0.5;
	// Light falls through: gaps between the sprays, more of them at the rim.
	float rim = abs( dot( n, normalize( cameraPosition - vBirW ) ) );
	float gap = smoothstep( 0.30, 0.36, g + 0.55 * rim + 0.4 * ( 1.0 - near ) );
	if ( gap < 0.05 ) discard;
	float lam = clamp( dot( n, uFirSun ) * 0.95 + 0.22 + 0.5 * ( g - 0.5 ) * near, 0.0, 1.0 ) * mix( 0.35, 1.0, mtnSun( vBirW ) );
	vec3 c = mix( vec3( 0.022, 0.040, 0.012 ), vec3( 0.165, 0.235, 0.066 ) * ( 0.80 + 0.45 * vBirO.x ), lam * mix( 0.45, 1.0, smoothstep( 0.0, 0.7, vBirO.y ) ) + 0.05 );
	diffuseColor.a = gap;`)
}

/** `nearCap`, `farCap`: how many it can hold. Five draws at most, three of them seen in either season. */
export function createBirches(nearCap: number, farCap: number): Birches {
  const group = new THREE.Group()
  group.name = 'birches'
  const crown = canopyGeometry('broadleaf').rotateX(-Math.PI / 2)
  const plain = new THREE.CylinderGeometry(0.4, 1, 1, 5, 1, true).translate(0, 0.5, 0)
  const cardMat = cardMaterial(), stemMat = stemMaterial(), leafMat = leafMaterial()
  const make = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, cap: number): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, cap))
    m.name = name; m.count = 0; m.frustumCulled = false
    group.add(m)
    return m
  }
  const farCards = make('birch-far', cards(false), cardMat, farCap)
  const nearTwigs = make('birch-near-twigs', cards(true), cardMat, nearCap), nearStems = make('birch-near-stems', birchBoughs(), stemMat, nearCap)
  // Lighter crowns further off: the full one has 320 triangles.
  const light = new THREE.IcosahedronGeometry(1, 1).scale(1, 0.5, 1).translate(0, 0.5, 0)
  const nearLeaves = make('birch-near-leaves', crown, leafMat, nearCap), farLeaves = make('birch-far-leaves', light, leafMat, farCap), farStems = make('birch-far-stems', plain, stemMat, farCap)
  let winter = true
  const show = (): void => {
    farCards.visible = nearTwigs.visible = winter
    nearLeaves.visible = farLeaves.visible = farStems.visible = !winter
  }
  show()
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3()
  const lay = (list: readonly Birch[], cap: number, whole: THREE.InstancedMesh, leaves: THREE.InstancedMesh, stems: THREE.InstancedMesh, other: THREE.InstancedMesh | null): void => {
    const n = Math.min(cap, list.length)
    for (let i = 0; i < n; i++) {
      const t = list[i], r = t.heightM * (0.24 + 0.08 * ((t.u * 5.3) % 1))
      q.setFromAxisAngle(up, t.u * Math.PI * 2)
      whole.setMatrixAt(i, m4.compose(p.set(t.x, t.y - 0.15, t.z), q, s.set(r, t.heightM, r)))
      other?.setMatrixAt(i, m4)
      leaves.setMatrixAt(i, m4.compose(p.set(t.x, t.y + t.heightM * 0.24, t.z), q, s.set(r, t.heightM * 0.78, r)))
      if (!other) stems.setMatrixAt(i, m4.compose(p.set(t.x, t.y - 0.3, t.z), q, s.set(t.heightM * 0.016, t.heightM * 0.7, t.heightM * 0.016)))
    }
    for (const m of [whole, leaves, stems]) { m.count = n; m.instanceMatrix.needsUpdate = true }
    if (other) other.count = n
  }
  return {
    group,
    update(near, far) { lay(near, nearCap, nearStems, nearLeaves, nearTwigs, nearTwigs); lay(far, farCap, farCards, farLeaves, farStems, null) },
    setWinter(on) { winter = on; show() },
    dispose() {
      group.removeFromParent()
      for (const m of group.children as THREE.InstancedMesh[]) { m.dispose(); m.geometry.dispose() }
      cardMat.dispose(); stemMat.dispose(); leafMat.dispose()
      group.clear()
    },
  }
}
