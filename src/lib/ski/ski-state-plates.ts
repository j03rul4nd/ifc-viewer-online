// ─── ski-state-plates ─────────────────────────────────────────────────────────
// A small sign over the foot of every lift and the middle of every named piste, with what
// it is doing: a white SHAPE on the state's colour, and the mapped number or name.
//
//   lift    ▶ running   ‖ held   ■ closed   ◷ opens later   ? nobody said
//   piste   ✓ open                ✕ closed                   ? nobody said
//
// The shape says it alone, so nothing rests on telling red from green. Signs turn to the
// eye, keep a size that can be read from the air, and when two would lie on each other the
// farther one steps back (every quarter of a second, a hundred boxes on the processor).
//
// Exists only while states are shown: nothing here is loaded, built or drawn before.

import * as THREE from 'three'
import type { SkiState } from './ski-states'

export interface PlateSpot { id: string; kind: 'lift' | 'run'; text: string; color: string | null; x: number; y: number; z: number }
export interface StatePlates { mesh: THREE.Mesh; set(states: { lifts: ReadonlyMap<string, SkiState>; runs: ReadonlyMap<string, SkiState> }): void; dispose(): void }

const W = 256, H = 48, COLS = 8
/** Same greens and reds as the twin's status colours, darker so that white reads on them. */
const FILL: Record<SkiState, string> = { open: '#1f7a3b', closed: '#b3261e', hold: '#9a6200', scheduled: '#4d5b66', unknown: '#6d747a' } // theme-allow-color: 3D scene material

function icon(g: CanvasRenderingContext2D, s: SkiState, kind: PlateSpot['kind'], cx: number, cy: number, r: number): void {
  g.save()
  g.fillStyle = FILL[s]
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill()
  g.fillStyle = g.strokeStyle = '#ffffff' // theme-allow-color: 3D scene material
  g.lineWidth = r * 0.24; g.lineCap = 'round'; g.lineJoin = 'round'
  const k = r * 0.44
  g.beginPath()
  if (s === 'unknown') {
    g.setLineDash([r * 0.3, r * 0.34]); g.lineWidth = r * 0.14
    g.arc(cx, cy, r * 0.84, 0, Math.PI * 2); g.stroke()
    g.font = `700 ${r * 1.35}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText('?', cx, cy + r * 0.08)
  } else if (kind === 'run') {
    if (s === 'open') { g.moveTo(cx - k, cy + k * 0.1); g.lineTo(cx - k * 0.25, cy + k * 0.8); g.lineTo(cx + k, cy - k * 0.75) }
    else { g.moveTo(cx - k * 0.8, cy - k * 0.8); g.lineTo(cx + k * 0.8, cy + k * 0.8); g.moveTo(cx + k * 0.8, cy - k * 0.8); g.lineTo(cx - k * 0.8, cy + k * 0.8) }
    g.stroke()
  } else if (s === 'open') { g.moveTo(cx - k * 0.7, cy - k * 1.05); g.lineTo(cx + k * 1.15, cy); g.lineTo(cx - k * 0.7, cy + k * 1.05); g.closePath(); g.fill() }
  else if (s === 'hold') { g.rect(cx - k * 0.95, cy - k, k * 0.65, k * 2); g.rect(cx + k * 0.3, cy - k, k * 0.65, k * 2); g.fill() }
  else if (s === 'scheduled') { g.lineWidth = r * 0.16; g.arc(cx, cy, k * 1.15, 0, Math.PI * 2); g.moveTo(cx, cy - k * 0.7); g.lineTo(cx, cy); g.lineTo(cx + k * 0.55, cy + k * 0.3); g.stroke() }
  else { g.rect(cx - k * 0.85, cy - k * 0.85, k * 1.7, k * 1.7); g.fill() }
  g.restore()
}

export function createStatePlates(spots: readonly PlateSpot[]): StatePlates | null {
  if (spots.length === 0 || typeof document === 'undefined') return null
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')
  if (!g) return null
  const rows = Math.ceil(spots.length / COLS)
  canvas.width = W * COLS; canvas.height = THREE.MathUtils.ceilPowerOfTwo(rows * H)
  const n = spots.length, widths = new Float32Array(n), shown: Array<SkiState | null> = spots.map(() => null)
  const at = new Float32Array(n * 3), cell = new Float32Array(n * 4), show = new Float32Array(n), kind = new Float32Array(n)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4

  const paint = (i: number, s: SkiState): void => {
    const { text, kind: k, color } = spots[i], x = (i % COLS) * W, y = Math.floor(i / COLS) * H, r = H / 2 - 4
    g.clearRect(x, y, W, H)
    g.save()
    g.beginPath(); g.rect(x, y, W, H); g.clip()
    g.font = '600 25px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'
    let said = text
    while (said.length > 3 && g.measureText(said).width > W - H - 22) said = `${said.slice(0, -2).trimEnd()}…`
    const w = text ? Math.ceil(H + 14 + g.measureText(said).width) : H
    widths[i] = w
    g.fillStyle = s === 'unknown' ? '#d9dde0' : '#ffffff' // theme-allow-color: 3D scene material
    g.strokeStyle = k === 'run' && color ? color : '#1d2a36' // theme-allow-color: 3D scene material
    g.lineWidth = k === 'run' ? 4 : 2.5
    g.beginPath(); g.roundRect(x + 2.5, y + 2.5, w - 5, H - 5, (H - 5) / 2); g.fill()
    if (s === 'unknown') g.setLineDash([9, 6])
    g.stroke(); g.setLineDash([])
    icon(g, s, k, x + H / 2, y + H / 2, r - 2)
    g.fillStyle = '#14202b' // theme-allow-color: 3D scene material
    g.fillText(said, x + H + 1, y + H / 2 + 1)
    g.restore()
    cell.set([x / canvas.width, 1 - (y + H) / canvas.height, w / canvas.width, H / canvas.height], i * 4)
  }
  spots.forEach((p, i) => { at.set([p.x, p.y, p.z], i * 3); kind[i] = p.kind === 'lift' ? 1 : 0; paint(i, 'unknown'); shown[i] = 'unknown' })

  const geo = new THREE.InstancedBufferGeometry()
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3))
  const aAt = new THREE.InstancedBufferAttribute(at, 3), aCell = new THREE.InstancedBufferAttribute(cell, 4), aShow = new THREE.InstancedBufferAttribute(show, 1)
  geo.setAttribute('aAt', aAt); geo.setAttribute('aCell', aCell); geo.setAttribute('aShow', aShow)
  geo.setAttribute('aLift', new THREE.InstancedBufferAttribute(kind, 1))
  geo.instanceCount = n
  const uniforms = { uMap: { value: map }, uView: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 } }
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec3 aAt; attribute vec4 aCell; attribute float aShow, aLift;
      uniform vec2 uView; uniform float uPx;
      varying vec2 vUv; varying float vShow;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vec4 c = projectionMatrix * modelViewMatrix * vec4( aAt, 1.0 );
        // Metres high at its place, never smaller than can be read nor bigger than a sign on a map.
        float px = clamp( ( aLift > 0.5 ? 2.2 : 1.7 ) * length( modelMatrix[ 0 ].xyz ) * projectionMatrix[ 1 ][ 1 ] * uView.y * 0.5 / c.w, ( aLift > 0.5 ? 23.0 : 18.0 ) * uPx, 40.0 * uPx );
        float wide = aCell.z / aCell.w * ${((W * COLS) / 1).toFixed(1)} / ${canvas.height.toFixed(1)};
        c.xy += vec2( position.x * wide, position.y + 0.12 ) * px * 2.0 / uView * c.w;
        gl_Position = c;
        vUv = aCell.xy + vec2( position.x + 0.5, position.y ) * aCell.zw;
        vShow = aShow;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying vec2 vUv; varying float vShow;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        vec4 t = texture2D( uMap, vUv );
        gl_FragColor = vec4( t.rgb / max( t.a, 0.001 ) * t.a, t.a * vShow );
        if ( gl_FragColor.a < 0.02 ) discard;
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'ski-state-plates'
  mesh.frustumCulled = false
  mesh.renderOrder = 40
  mesh.raycast = () => {}
  mesh.userData.noShadow = true

  // Who gives way to whom: lifts first, then the nearer.
  let sorted = 0
  const v = new THREE.Vector3(), size = new THREE.Vector2(), want = new Float32Array(n)
  const sort = (camera: THREE.Camera, m: THREE.Matrix4): void => {
    const seen: Array<{ i: number; x: number; y: number; w: number; h: number; d: number }> = []
    const px = uniforms.uPx.value, scale = v.setFromMatrixScale(m).x, p5 = camera.projectionMatrix.elements[5]
    want.fill(0)
    for (let i = 0; i < n; i++) {
      v.set(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]).applyMatrix4(m).applyMatrix4(camera.matrixWorldInverse)
      const d = -v.z
      if (d <= 0) continue
      v.applyMatrix4(camera.projectionMatrix)
      if (Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) continue
      const lift = kind[i] > 0
      if (d / scale > (lift ? 9000 : 4500)) continue
      const h = Math.min(40 * px, Math.max((lift ? 23 : 18) * px, ((lift ? 2.2 : 1.7) * scale * p5 * size.y * 0.5) / d))
      seen.push({ i, x: (v.x * size.x) / 2, y: (v.y * size.y) / 2, w: (h * widths[i]) / H, h, d: d * (lift ? 0.2 : 1) })
    }
    seen.sort((a, b) => a.d - b.d)
    const kept: typeof seen = []
    for (const s of seen) {
      if (kept.some((k) => Math.abs(k.x - s.x) < (k.w + s.w) / 2 + 4 * px && Math.abs(k.y - s.y) < (k.h + s.h) / 2 + 3 * px)) continue
      kept.push(s); want[s.i] = 1
    }
  }
  mesh.onBeforeRender = (renderer, _s, camera) => {
    renderer.getDrawingBufferSize(size)
    uniforms.uView.value.copy(size); uniforms.uPx.value = renderer.getPixelRatio()
    const now = performance.now()
    if (now - sorted > 250 || now < sorted) { sorted = now; sort(camera, mesh.matrixWorld) }
    let moved = false
    for (let i = 0; i < n; i++) if (show[i] !== want[i]) { show[i] = Math.abs(want[i] - show[i]) < 0.13 ? want[i] : show[i] + Math.sign(want[i] - show[i]) * 0.12; moved = true }
    if (moved) aShow.needsUpdate = true
  }
  return {
    mesh,
    set(states) {
      let any = false
      spots.forEach((p, i) => {
        const s = (p.kind === 'lift' ? states.lifts : states.runs).get(p.id) ?? 'unknown'
        if (shown[i] === s) return
        shown[i] = s; paint(i, s); any = true
      })
      if (any) { map.needsUpdate = true; aCell.needsUpdate = true }
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); map.dispose() },
  }
}
