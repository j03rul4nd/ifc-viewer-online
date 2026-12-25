// The trains by themselves on a stretch of track, to look at while modelling
// them: train-studio.mjs bundles this, opens it and takes the pictures.
import * as THREE from 'three'
import { createTrainMeshes } from '#mesh'
import { appendRailDetail } from '#rail'
import { mastForm, mastSignal } from '../../src/lib/geo/mast-form'
import { createTrackDetail, stonyBed, type SleeperAt } from '../../src/lib/geo/track-detail'

const PITCH: Record<string, number> = { commuter: 20, private: 20, metro: 20, smallMetro: 16.6, highSpeed: 25, tram: 13.4 }
const COLOUR: Record<string, string> = { commuter: '#7ab51d', private: '#c4342d', metro: '#e6a015', smallMetro: '#b6007a', highSpeed: '#1f4f9a', tram: '#d8557f' }
const GAUGE: Record<string, number> = { smallMetro: 1.435, highSpeed: 1.435, tram: 1.372 }

export interface Shot { kind: string; light: 'day' | 'night' | 'tunnel'; cam: number[]; look: number[]; fov?: number; platform?: boolean; size?: number }

declare const OLD: boolean
const W = 1280, H = 720
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(W, H); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
document.body.appendChild(renderer.domElement)

function sky(night: boolean): { env: THREE.Texture; scene: THREE.Scene } {
  const s = new THREE.Scene()
  s.add(new THREE.Mesh(new THREE.SphereGeometry(500, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { n: { value: night ? 1 : 0 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform float n; void main(){ float u = normalize(p).y; vec3 d = mix(mix(vec3(.72,.82,.93), vec3(.18,.36,.72), smoothstep(0.,.8,u)), vec3(.25,.23,.2), smoothstep(0.,-.05,u)); vec3 k = mix(mix(vec3(.02,.025,.05), vec3(.004,.006,.014), smoothstep(0.,.8,u)), vec3(.01), smoothstep(0.,-.05,u)); gl_FragColor = vec4(mix(d,k,n),1.); }' })))
  const pm = new THREE.PMREMGenerator(renderer)
  return { env: pm.fromScene(s, 0, 1, 1000).texture, scene: s }
}
const skies = { day: sky(false), night: sky(true) }

function track(gauge: number, platform: boolean, tunnel: boolean, kind: string): THREE.Group {
  const g = new THREE.Group(), pos: number[] = [], col: number[] = [], push = { push: (...v: number[]) => pos.push(...v) }, pushC = { push: (...v: number[]) => col.push(...v) }
  const line = [new THREE.Vector2(-160, 0), new THREE.Vector2(160, 0)]
  const other = [new THREE.Vector2(-160, 4.2), new THREE.Vector2(160, 4.2)]
  const lay: SleeperAt[] = [], bed = [0.27, 0.235, 0.19]
  for (const l of [line, other]) appendRailDetail(push as never, pushC as never, l, 1, () => -0.33, gauge, true, new THREE.Vector2(0, 0), !tunnel, false, (x, y, z, yaw) => lay.push({ x, y, z, yaw, gauge, stone: !tunnel }))
  if (!OLD) { const d = createTrackDetail(lay, 1); if (d) g.add(d) }
  if (!OLD && !tunnel) for (let x = -130; x < 160; x += 45) for (const f of [mastForm(3.4), ...(x > 40 && x < 60 ? [] : x > 0 && x < 40 ? [mastSignal()] : [])]) { const q = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 })); q.position.set(x, 4.2 + 3.4, -0.33); q.rotation.z = -Math.PI / 2; g.add(q) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15 })); m.receiveShadow = true; m.castShadow = true; g.add(m)
  const box = (w: number, d: number, h: number, x: number, y: number, z: number, c: string): void => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })); b.position.set(x, y, z); b.receiveShadow = true; g.add(b) }
  if (tunnel) box(320, 11, 0.3, 0, 2, -0.48, '#55534f')
  else { const b = new THREE.BoxGeometry(320, 11, 0.3), n = b.getAttribute('position').count, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }); b.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => bed).flat(), 3)); if (!OLD) stonyBed(mat, [bed]); const q = new THREE.Mesh(b, mat); q.position.set(0, 2, -0.48); q.receiveShadow = true; g.add(q) }
  if (platform) { const h = kind === 'highSpeed' ? 1.25 : kind === 'smallMetro' ? 0.93 : kind === 'tram' ? 0.28 : 1.1, e = { commuter: 1.55, private: 1.46, metro: 1.48, smallMetro: 1.32, highSpeed: 1.76, tram: 1.18 }[kind]!; box(320, 5, h + 0.33, 0, -e - 2.5, h / 2 - 0.165, '#8d8a84'); box(320, 0.3, 0.02, 0, -e - 0.15, h + 0.005, '#c9c5ba'); box(320, 0.3, 0.012, 0, -e - 1, h + 0.005, '#c79a1e') }
  if (tunnel) for (let x = -150; x < 60; x += 13) for (const y of platform ? [6.8] : [6.8, -2.4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.12), new THREE.MeshBasicMaterial({ color: '#ffe9c8' })); b.position.set(x, y, 3.1); g.add(b); const l = new THREE.PointLight(0xffdcae, 14, 14); l.position.set(x, y * 0.86, 3.0); if (Math.abs(x) < 45) g.add(l) }
  if (tunnel) { box(320, 0.3, 6, 0, 7, 2.6, '#6b6862'); box(320, platform ? 14 : 11, 0.3, 0, 1, 5.6, '#5a5853'); if (!platform) box(320, 0.3, 6, 0, -2.6, 2.6, '#6b6862') }
  return g
}

declare global { interface Window { shoot(s: Shot): string; cost(s: Shot): Record<string, number>; build(kind: string): Record<string, number> } }

function set(s: Shot): { scene: THREE.Scene; camera: THREE.PerspectiveCamera; drop(): void; trains: ReturnType<typeof createTrainMeshes>; ms: number } {
  const scene = new THREE.Scene(), night = s.light !== 'day', root = new THREE.Group(), k = night ? skies.night : skies.day
  root.rotation.x = -Math.PI / 2; scene.add(root)
  scene.environment = k.env; scene.environmentIntensity = s.light === 'day' ? 0.75 : 0.6
  scene.background = new THREE.Color(s.light === 'day' ? '#b9cfe4' : s.light === 'night' ? '#0b0f1c' : '#020202')
  const sun = new THREE.DirectionalLight(s.light === 'day' ? 0xfff3dc : 0xa9bcff, s.light === 'day' ? 3 : s.light === 'night' ? 0.35 : 0)
  sun.position.set(40, 62, 55); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 40, bottom: -40, near: 1, far: 200 }); sun.shadow.bias = -0.0006
  scene.add(sun, new THREE.HemisphereLight(0xcfe0ff, 0x6b6358, s.light === 'day' ? 0.55 : s.light === 'night' ? 0.22 : 0.08))
  root.add(track(GAUGE[s.kind] ?? 1.067, s.platform ?? false, s.light === 'tunnel', s.kind))
  const t0 = performance.now(), trains = createTrainMeshes()
  trains.setNight(s.light === 'day' ? 0 : 1); root.add(trains.group)
  const L = PITCH[s.kind], n = s.kind === 'tram' ? 1 : 3, eye = { x: s.cam[0], y: s.cam[1], z: s.cam[2] }
  const cars = Array.from({ length: n }, (_, i) => ({ x: -i * L, y: 0, z: 0, yaw: 0, pitch: 0, first: i === 0, last: i === n - 1, under: s.light === 'tunnel', platforms: s.platform ? [{ side: -1, up: ({ highSpeed: 1.25, smallMetro: 0.93, tram: 0.28 } as Record<string, number>)[s.kind] ?? 1.1 }] : [] }))
  trains.draw([{ colour: new THREE.Color(COLOUR[s.kind]), kind: s.kind, gauge: GAUGE[s.kind] ?? 1.067, cars } as never], eye)
  const ms = performance.now() - t0
  trains.group.traverse((o) => { if ((o as THREE.Mesh).receiveShadow) (o as THREE.Mesh).castShadow = true })
  const camera = new THREE.PerspectiveCamera(s.fov ?? 40, W / H, 0.05, 1500), w = (p: number[]): THREE.Vector3 => new THREE.Vector3(p[0], p[2], -p[1])
  camera.position.copy(w(s.cam)); camera.lookAt(w(s.look))
  return { scene, camera, trains, ms, drop: () => trains.dispose() }
}
window.shoot = (s) => { const v = set(s); renderer.render(v.scene, v.camera); renderer.render(v.scene, v.camera); const url = renderer.domElement.toDataURL('image/png'); v.drop(); return url }
window.cost = (s) => {
  const v = set(s); renderer.shadowMap.enabled = false; for (let i = 0; i < 3; i++) renderer.render(v.scene, v.camera)
  const gl = renderer.getContext(), px = new Uint8Array(4), frame = (): number => { const t = performance.now(); for (let i = 0; i < 20; i++) renderer.render(v.scene, v.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t) / 20 }
  const full = frame(); renderer.info.reset(); renderer.render(v.scene, v.camera); const all = { ...renderer.info.render }
  v.trains.group.visible = false; renderer.info.reset(); renderer.render(v.scene, v.camera); const none = { ...renderer.info.render }
  const bare = frame(); renderer.shadowMap.enabled = true; v.drop()
  const dbg = gl.getExtension('WEBGL_debug_renderer_info')
  return { gpu: dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '', frameMs: +(full - bare).toFixed(2), sceneTriangles: none.triangles, sceneCalls: none.calls, triangles: all.triangles - none.triangles, calls: all.calls - none.calls, ms: Math.round(v.ms) }
}
