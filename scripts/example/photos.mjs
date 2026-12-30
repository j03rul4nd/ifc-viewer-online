// The photos of the site of the example: made up, and drawn from its own model
// while it is being built. Runs in the page of the dev server (make-pack.mjs):
// nothing here is in the product. The light is added up from many directions, each
// with its shadow, so that corners are dark and shadows are soft as in a photo.

import * as THREE from 'three'
import { IfcAPI } from 'web-ifc'
import { readModel } from '/src/lib/covers/read.ts'

const W = 1120, H = 840
const rgb = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace)

/** Same numbers each time: a photo made twice is the same photo. */
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

// ── Materials ─────────────────────────────────────────────────────────────────
// What each thing is made of is in one number of each corner: 0 plain, 1 brick,
// 2 concrete, 3 earth, 4 asphalt, 5 a house of the street, 6 boards, 7 blocks.
const NOISE = /* glsl */`
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return n3(p)*.5+n3(p*2.1)*.25+n3(p*4.3)*.125+n3(p*8.7)*.0625;}
vec2 flat2(vec3 p,vec3 n){vec3 a=abs(n);return a.y>.6?p.xz:a.x>a.z?p.zy:p.xy;}
vec3 dress(vec3 c,float k,vec3 p,vec3 n){
  float f=fbm(p*1.7),g=fbm(p*23.);vec2 q=flat2(p,n);
  if(k>.5&&k<1.5||k>6.5){vec2 s=k>6.5?vec2(.5,.25):vec2(.25,.075);float row=floor(q.y/s.y);vec2 b=vec2(q.x/s.x+mod(row,2.)*.5,q.y/s.y);vec2 e=abs(fract(b)-.5);
    float j=smoothstep(.5-.012/s.x,.5-.004/s.x,e.x)+smoothstep(.5-.011/s.y,.5-.004/s.y,e.y);float one=h3(vec3(floor(b),k));c*=.8+.36*one+.12*(g-.45);c=mix(c,vec3(.52,.5,.46),clamp(j,0.,1.)*.75);return c*(.88+.25*f);}
  if(k>1.5&&k<2.5){float seam=abs(n.y)<.5?1.-.16*smoothstep(.985,1.,max(fract(q.y/1.25),fract(q.x/2.5))):1.;float drip=abs(n.y)<.5?fbm(vec3(q.x*3.,q.y*.35,3.)):.5;return c*(.72+.42*f+.2*(g-.45))*seam*(.86+.28*drip);}
  if(k>2.5&&k<3.5)return c*(.5+.75*f+.5*(g-.4));
  if(k>3.5&&k<4.5)return c*(.8+.25*f+.55*(g-.45));
  if(k>4.5&&k<5.5&&abs(n.y)<.5){vec2 s=vec2(2.9,3.1);vec2 b=q/s,e=fract(b);bool w=e.x>.3&&e.x<.7&&e.y>.25&&e.y<.8&&q.y>.4;float one=h3(vec3(floor(b),7.));if(w)return mix(vec3(.05,.06,.07),vec3(.2,.24,.28),one);bool r=e.x>.27&&e.x<.73&&e.y>.21&&e.y<.83;return (r?c*1.12:c)*(.86+.24*f);}
  if(k>5.5&&k<6.5){float s=fract(q.y/.2);return c*(.7+.3*h3(vec3(floor(q.y/.2),2.,floor(q.x/2.4))))*(.85+.3*fbm(vec3(q.x*2.,q.y*30.,1.)))*(s<.04?.5:1.);}
  return c*(.93+.14*f);
}`
function material(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, ...o })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind;varying float vK;varying vec3 vP;varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=kind;vP=position;vN2=normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vK;varying vec3 vP;varying vec3 vN2;${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=dress(diffuseColor.rgb,vK,vP,normalize(vN2));')
  }
  return m
}

// ── Things of a site that are in no model ─────────────────────────────────────
class Heap {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.i = [] }
  geometry(g, color, kind) {
    const at = this.p.length / 3, p = g.attributes.position, n = g.attributes.normal
    for (let v = 0; v < p.count; v++) { this.p.push(p.getX(v), p.getY(v), p.getZ(v)); this.n.push(n.getX(v), n.getY(v), n.getZ(v)); this.c.push(color.r, color.g, color.b); this.k.push(kind) }
    for (const i of g.index ? g.index.array : Array.from({ length: p.count }, (_, x) => x)) this.i.push(at + i)
  }
  /** In the plan: x, y and z of its lowest corner, and its size. */
  box([x, y, z], [w, d, h], color, kind = 0, turn = 0) { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(turn); g.translate(x + w / 2, z + h / 2, -(y + d / 2)); this.geometry(g, color, kind) }
  rod(a, b, r, color) { const A = new THREE.Vector3(a[0], a[2], -a[1]), B = new THREE.Vector3(b[0], b[2], -b[1]), l = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, l, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); const m = A.add(B).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); this.geometry(g, color, 0) }
  mesh(mat) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(this.k, 1)); g.setIndex(this.i)
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m
  }
}
const STEEL = rgb(0.62, 0.64, 0.66), WOOD = rgb(0.68, 0.52, 0.34), EARTH = rgb(0.47, 0.38, 0.29), ROAD = rgb(0.3, 0.3, 0.31), KERB = rgb(0.66, 0.65, 0.62), YELLOW = rgb(0.86, 0.62, 0.12), RED = rgb(0.6, 0.2, 0.14)

/** Of a front: tubes every 2.2 m, a floor every 2 m and rails. `a`, `b` in the plan, `out` away from the wall. */
function scaffold(h, a, b, out, z0, z1) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 2.2), at = (k, o) => [a[0] + ((b[0] - a[0]) * k) / n + out[0] * o, a[1] + ((b[1] - a[1]) * k) / n + out[1] * o]
  for (let k = 0; k <= n; k++) for (const o of [0.35, 1.15]) h.rod([...at(k, o), z0], [...at(k, o), z1], 0.024, STEEL)
  for (let z = z0 + 2; z < z1; z += 2) {
    const [x0, y0] = at(0, 0.35), [x1, y1] = at(n, 1.15), x = Math.min(x0, x1), y = Math.min(y0, y1)
    h.box([x, y, z - 0.05], [Math.abs(x1 - x0), Math.abs(y1 - y0), 0.05], WOOD, 6)
    for (const u of [0.5, 1]) h.rod([...at(0, 1.15), z + u], [...at(n, 1.15), z + u], 0.02, STEEL)
    for (let k = 0; k <= n; k++) h.rod([...at(k, 0.35), z - 0.06], [...at(k, 1.15), z - 0.06], 0.02, STEEL)
  }
  for (let k = 0; k < n; k += 2) h.rod([...at(k, 1.17), z0], [...at(k + 1, 1.17), Math.min(z1, z0 + 4)], 0.02, STEEL)
}
function street(h, r) {
  h.box([-60, -60, -0.35], [150, 150, 0.2], ROAD, 4)
  h.box([-2.2, -2.4, -0.15], [40, 40, 0.13], KERB, 2)
  for (const [x, y, w, d, t, c] of [[-26, 2, 13, 16, 12.5, [0.78, 0.7, 0.58]], [-26, 18.5, 13, 14, 15.6, [0.7, 0.6, 0.53]], [-27, -24, 14, 15, 13, [0.8, 0.77, 0.7]], [15.3, 0.2, 12, 12, 9.4, [0.74, 0.65, 0.55]], [28, 0, 13, 12, 12.5, [0.8, 0.75, 0.66]], [-1, 14, 20, 11, 12.6, [0.72, 0.63, 0.55]], [0, -30, 17, 14, 12.4, [0.76, 0.7, 0.62]], [18, -31, 16, 14, 15.6, [0.7, 0.62, 0.56]]]) h.box([x, y, -0.2], [w, d, t], rgb(...c), 5)
  // The fence of the site, with a gap to go in.
  for (let x = -1.9; x < 14.5; x += 2.1) if (x < 1.6 || x > 5) { h.rod([x, -2.2, 0], [x, -2.2, 1.9], 0.02, STEEL); for (const z of [0.15, 1.85]) h.rod([x, -2.2, z], [x + 2.05, -2.2, z], 0.015, STEEL); for (let i = 1; i < 14; i++) h.rod([x + i * 0.147, -2.2, 0.15], [x + i * 0.147, -2.2, 1.85], 0.004, STEEL); h.box([x - 0.3, -2.35, 0], [0.6, 0.25, 0.12], KERB, 2) }
  void r
}
const pallet = (h, [x, y, z], n, color, kind = 1) => { h.box([x, y, z], [1.1, 0.9, 0.12], WOOD, 6); h.box([x + 0.05, y + 0.05, z + 0.12], [1, 0.8, n * 0.075], color, kind) }
const prop = (h, x, y, z0, z1, tilt = 0) => { h.rod([x, y, z0], [x + tilt, y, z1], 0.028, RED); h.box([x - 0.07, y - 0.07, z0], [0.14, 0.14, 0.01], STEEL); h.box([x + tilt - 0.09, y - 0.09, z1 - 0.012], [0.18, 0.18, 0.012], STEEL) }

// ── The model, as far as it was built that day ────────────────────────────────
const BRICK = rgb(0.86, 0.8, 0.71)
function kindOf(cls, r, g, b) {
  if (Math.hypot(r - 219, g - 204, b - 181) < 8) return 1
  if (/COLUMN|BEAM|SLAB|FOOTING|STAIR|MEMBER/.test(cls) && Math.abs(r - b) < 25) return 2
  if (Math.hypot(r - 168, g - 166, b - 158) < 8) return 2
  if (/WALL/.test(cls)) return 7
  return 0
}
function built(model, tags, has, heap, glass) {
  const cls = model.classes.split('\n'), ids = model.guids.split('\n'), keep = ids.map((id, e) => has(tags[id] ?? '', cls[e], model.storeys[model.storey[e]]?.name ?? ''))
  const map = new Map(), { positions: P, normals: N, part, partElement: E, partColor: C, origin: O } = model
  for (let t = 0; t < model.index.length; t += 3) {
    const p = part[model.index[t]], e = E[p]; if (!keep[e] || cls[e] === 'IFCSPACE' || cls[e] === 'IFCOPENINGELEMENT') continue
    const to = C[p * 4 + 3] < 250 ? glass : heap
    for (let c = 0; c < 3; c++) {
      const v = model.index[t + c], key = to === glass ? -v - 1 : v; let at = map.get(key)
      if (at === undefined) {
        at = to.p.length / 3; map.set(key, at)
        const plain = /WALL/.test(cls[e]) && kindOf(cls[e], C[p * 4], C[p * 4 + 1], C[p * 4 + 2]) === 7, col = plain ? rgb(0.72, 0.47, 0.35) : rgb(C[p * 4] / 255, C[p * 4 + 1] / 255, C[p * 4 + 2] / 255)
        to.p.push(P[v * 3] + O[0], P[v * 3 + 1] + O[1], P[v * 3 + 2] + O[2]); to.n.push(N[v * 4] / 127, N[v * 4 + 1] / 127, N[v * 4 + 2] / 127); to.c.push(col.r, col.g, col.b); to.k.push(kindOf(cls[e], C[p * 4], C[p * 4 + 1], C[p * 4 + 2]))
      }
      to.i.push(at)
    }
  }
}

// ── The photo ─────────────────────────────────────────────────────────────────
const FINAL = /* glsl */`uniform sampler2D t;uniform float e;uniform float s;varying vec2 u;
float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+s)*43758.5453);}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 d=u-.5;vec3 c=texture2D(t,u).rgb*e*(1.-.55*dot(d,d));c=film(c);c=pow(c,vec3(1./2.2));c+=(r(gl_FragCoord.xy)-.5)*.014*(1.2-c.g);gl_FragColor=vec4(c,1.);}`
let gl = null
const canvasOf = () => (gl ??= (() => { const c = document.createElement('canvas'); const r = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true, antialias: false }); r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; return r })())

/** `pose` as the program says it (evidence/camera): eye in the plan, degrees from the y, up, across. */
async function shoot({ scene, glass, pose, sun, sky, seed, samples = 160, quality = 0.72 }) {
  const r = canvasOf(), cam = new THREE.PerspectiveCamera(1, W / H, 0.08, 300), L = (pose.look * Math.PI) / 180, T = (pose.tilt * Math.PI) / 180
  cam.fov = (2 * Math.atan(Math.tan((pose.field * Math.PI) / 360) / (W / H)) * 180) / Math.PI; cam.position.set(pose.eye[0], pose.eye[2], -pose.eye[1]); cam.up.set(0, 1, 0)
  cam.lookAt(cam.position.x + Math.sin(L) * Math.cos(T), cam.position.y + Math.sin(T), cam.position.z - Math.cos(L) * Math.cos(T)); cam.updateProjectionMatrix()
  const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }), sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: false })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene().add(quad), one = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), vert = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const add = new THREE.ShaderMaterial({ uniforms: { t: { value: target.texture }, k: { value: 1 / samples } }, vertexShader: vert, fragmentShader: 'uniform sampler2D t;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(20.))*k,1.);}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false })
  const light = new THREE.DirectionalLight(0xffffff, 1); light.castShadow = true; light.shadow.mapSize.set(2048, 2048); light.shadow.bias = -0.0006; light.shadow.normalBias = 0.03
  Object.assign(light.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 }); scene.add(light, light.target); light.target.position.set(7, 3, -5)
  // What comes back from the ground and the walls, that no shadow has.
  const back = new THREE.HemisphereLight(0xdfe6ee, 0xb4aea4, 0.34); scene.add(back)
  const next = dice(seed), S = new THREE.Vector3(sun.at[0], sun.at[2], -sun.at[1]).normalize(), dir = new THREE.Vector3()
  r.setRenderTarget(sum); r.setClearColor(0, 0); r.clear(); r.autoClear = true
  for (let i = 0; i < samples; i++) {
    const isSun = i % 4 === 0, a = next() * Math.PI * 2, b = next()
    if (isSun) { dir.copy(S).add(new THREE.Vector3(next() - 0.5, next() - 0.5, next() - 0.5).multiplyScalar(sun.soft)).normalize(); light.color.copy(sun.color); light.intensity = sun.power * 4 }
    else { const up = Math.sqrt(1 - b * 0.96), f = Math.sqrt(1 - up * up); dir.set(Math.cos(a) * f, up, Math.sin(a) * f); light.color.copy(sky.color); light.intensity = (sky.power * 4) / 3 }
    light.position.copy(light.target.position).addScaledVector(dir, 80)
    cam.setViewOffset(W, H, next() - 0.5, next() - 0.5, W, H)
    glass.visible = true; r.setRenderTarget(target); r.setClearColor(sky.behind, 1); r.render(scene, cam)
    quad.material = add; r.setRenderTarget(sum); r.autoClear = false; r.render(flat, one); r.autoClear = true
    if (i % 16 === 15) await new Promise((x) => setTimeout(x, 0))
  }
  const px = new Float32Array(W * H * 4); r.readRenderTargetPixels(sum, 0, 0, W, H, px)
  const lum = []; for (let i = 0; i < px.length; i += 4 * 97) lum.push(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]); lum.sort((x, y) => x - y)
  const e = 0.36 / Math.max(1e-4, lum[Math.floor(lum.length * 0.45)])
  quad.material = new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture }, e: { value: Math.min(sun.most ?? 9, Math.max(0.3, e)) }, s: { value: seed % 97 } }, vertexShader: vert, fragmentShader: FINAL, depthTest: false })
  r.setRenderTarget(null); r.render(flat, one); scene.remove(light, light.target, back); target.dispose(); sum.dispose()
  return new Promise((ok) => { r.domElement.toBlob(ok, 'image/jpeg', quality) })
}

const SUN = { morning: { at: [-0.7, -0.75, 0.75], color: rgb(1, 0.93, 0.82), power: 3.3, soft: 0.03 }, grey: { at: [-0.5, -0.8, 1], color: rgb(0.95, 0.97, 1), power: 0.9, soft: 0.5 } }
const SKY = { morning: { color: rgb(0.72, 0.84, 1), power: 1.9, behind: rgb(0.8, 0.88, 0.97) }, grey: { color: rgb(0.93, 0.96, 1), power: 2.6, behind: rgb(0.9, 0.92, 0.94) } }

/** `files`: { A, S, M } as text; `tags`: GlobalId → Tag; `shots`: [{ name, visit, pose, light }]. Gives JPEG in base 64. */
export async function photos({ files, tags, shots, samples }) {
  const api = new IfcAPI(); api.SetWasmPath('/node_modules/web-ifc/'); await api.Init(undefined, true)
  const models = Object.fromEntries(Object.entries(files).map(([k, t]) => { const m = api.OpenModel(new TextEncoder().encode(t)); const out = readModel(api, m); api.CloseModel(m); return [k, out] }))
  const front = /^W-([012])\.0\d$/, out = []
  const stages = {
    1: { A: (t) => (front.test(t) ? t[2] === '0' : false), S: (t, c, s) => s !== 'Roof', M: () => false },
    2: { A: (t, c) => (front.test(t) ? t[2] !== '2' : /^W-0\.1\d$/.test(t) ? true : /^V-0\./.test(t) || /^F-0/.test(t) || /^W-0\.2/.test(t) || (/^W-1\.1[01]$/.test(t) && c === 'IFCWALL')), S: (t, c, s) => s !== 'Roof', M: (t) => /^(K|G)-[B01]\./.test(t) },
    // Finished, for whoever has to look at it whole: no photo of the example is of this.
    3: { A: (t, c) => c !== 'IFCSPACE', S: () => true, M: () => true },
  }
  const scenes = {}
  const stage = (visit) => (scenes[visit] ??= (() => {
    const r = dice(41 + visit), h = new Heap(), g = new Heap(), s = stages[visit]
    for (const k of ['A', 'S', 'M']) built(models[k], tags, s[k], h, g)
    street(h, r)
    h.box([0.2, 0.2, -0.12], [4.6, 4.6, 0.1], EARTH, 3)
    if (visit === 1) {
      scaffold(h, [4.8, 0], [15, 0], [0, -1], 0, 9.2); scaffold(h, [0, 12], [0, 4.8], [-1, 0], 0, 9.2)
      for (let x = 1.4; x < 15; x += 2.1) for (let y = 6; y < 11.6; y += 2) prop(h, x + (r() - 0.5) * 0.2, y + (r() - 0.5) * 0.2, 3.9, 7.12)
      for (const [x, y] of [[0.8, 1], [2.3, 0.9], [0.9, 2.3]]) pallet(h, [x, y, -0.02], 11, BRICK)
      pallet(h, [8.2, 5.2, 0], 9, BRICK); pallet(h, [11.6, 2.2, 0], 12, BRICK); pallet(h, [9.6, 2.4, 0], 5, BRICK)
      for (let i = 0; i < 9; i++) h.rod([2.6 + i * 0.09, 3.4, 0.05 + (i % 2) * 0.05], [4.4 + i * 0.05, 4.5, 0.05], 0.02, STEEL)
      h.box([6.4, 1.2, 0], [2.4, 0.3, 0.06], WOOD, 6, 0.2); h.box([6.5, 1.5, 0.06], [2.4, 0.3, 0.05], WOOD, 6, 0.3)
    } else if (visit === 2) {
      scaffold(h, [4.8, 0], [15, 0], [0, -1], 0, 11.2); scaffold(h, [0, 12], [0, 4.8], [-1, 0], 0, 11.2)
      pallet(h, [1.2, 3.2, 0.04], 6, BRICK); pallet(h, [6.6, 2, 0], 4, rgb(0.72, 0.47, 0.35), 7); pallet(h, [12.1, 1.3, 3.9], 9, rgb(0.72, 0.47, 0.35), 7); pallet(h, [6, 10.2, 3.9], 6, BRICK)
      h.box([11.3, 3.2, 3.9], [1.6, 0.6, 0.9], STEEL); h.box([7.9, 1.6, 3.9], [0.5, 0.5, 0.35], YELLOW)
      for (const x of [8.5, 10.6]) for (const y of [9.4, 10]) h.rod([x, y, 3.9], [x, 9.7, 5.1], 0.022, STEEL)
      h.box([8.2, 9.45, 5.1], [2.7, 0.5, 0.05], WOOD, 6)
    }
    const scene = new THREE.Scene(), glass = g.mesh(material({ transparent: true, opacity: 0.17, roughness: 0.1, depthWrite: false })); glass.castShadow = false; scene.add(h.mesh(material()), glass)
    return { scene, glass }
  })())
  for (const [i, x] of shots.entries()) {
    const b = await shoot({ ...stage(x.visit), pose: x.pose, sun: { ...SUN[x.light], most: x.most }, sky: SKY[x.light], seed: 1000 + i * 77, samples, quality: x.quality }), u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768))
    out.push({ name: x.name, data: btoa(s) })
  }
  gl?.dispose(); gl = null
  return out
}
