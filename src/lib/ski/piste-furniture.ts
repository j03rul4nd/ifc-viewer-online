// ─── piste-furniture ──────────────────────────────────────────────────────────
// What stands beside a piste: marker poles with a disc in the colour of its grade
// (its number on it when OpenStreetMap has one), nets on the outside of the sharp
// bends of the harder runs, and thin wands along routes nobody grooms.
//
// Where they stand is INVENTED from the shape of the piste; what they say is mapped.

import * as THREE from 'three'
import { insidePisteM, type FieldPiste, type PisteField, type PistePole } from './piste-field'
import type { SkiDifficulty } from './ski-data'

export interface FurnitureInput {
  poles: readonly PistePole[]
  field: PisteField
  pistes: ReadonlyArray<{ ref: string | null; color: string | null; difficulty: SkiDifficulty }>
  /** The laid shapes, same order as `pistes`. */
  plans: readonly FieldPiste[]
  /** Routes marked with wands only. */
  wands: ReadonlyArray<ReadonlyArray<{ x: number; z: number }>>
  groundAt(x: number, z: number): number | null
}

export interface BuiltFurniture { group: THREE.Group | null; triangles: number; dispose(): void }

const POLE_M = 2.3
const DISC_M = 0.34
/** Cells per side of the sheet of numbers; cell 0 is a plain disc. */
const SHEET = 8

function numberSheet(refs: readonly string[]): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = c.height = SHEET * 64
  const g = c.getContext('2d')
  if (!g) return null
  g.fillStyle = '#ffffff' // theme-allow-color: 3D scene material, tinted per disc
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#000000' // theme-allow-color: 3D scene material
  g.textAlign = 'center'; g.textBaseline = 'middle'
  refs.forEach((r, i) => {
    const k = i + 1
    g.font = `700 ${r.length > 2 ? 24 : 36}px system-ui, sans-serif`
    g.fillText(r, (k % SHEET) * 64 + 32, Math.floor(k / SHEET) * 64 + 35)
  })
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  return t
}

export interface NetRun { pts: Array<{ x: number; z: number }> }

/** Outside of the bends that turn more than 40° in 50 m, on red and black runs. */
export function netRuns(field: PisteField, plans: readonly FieldPiste[], hard: (i: number) => boolean, cap = 40): NetRun[] {
  const out: NetRun[] = []
  plans.forEach((p, i) => {
    if (p.area || !hard(i) || out.length >= cap) return
    // Evenly spaced, so an angle means the same everywhere.
    const pts: Array<{ x: number; z: number }> = [p.pts[0]]
    let left = 10
    for (let k = 1; k < p.pts.length; k++) {
      const a = p.pts[k - 1], b = p.pts[k], len = Math.hypot(b.x - a.x, b.z - a.z)
      let at = left
      while (at <= len) { pts.push({ x: a.x + ((b.x - a.x) * at) / len, z: a.z + ((b.z - a.z) * at) / len }); at += 10 }
      left = at - len
    }
    for (let k = 3; k + 3 < pts.length; k++) {
      const a = pts[k - 3], b = pts[k], c = pts[k + 3]
      const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), dot = (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)
      const turn = Math.atan2(cross, dot)
      if (Math.abs(turn) < 0.7) continue
      const side = turn > 0 ? 1 : -1 // outside of the bend: away from where it turns
      const run: Array<{ x: number; z: number }> = []
      for (let q = k - 2; q <= k + 3; q++) {
        const u = pts[q - 1], v = pts[q + 1] ?? pts[q], len = Math.hypot(v.x - u.x, v.z - u.z) || 1
        const sx = ((v.z - u.z) / len) * side, sz = (-(v.x - u.x) / len) * side
        for (let d = 4; d < 45; d += 1.5) {
          if (insidePisteM(field, pts[q].x + sx * d, pts[q].z + sz * d) < -1.5) { run.push({ x: pts[q].x + sx * d, z: pts[q].z + sz * d }); break }
        }
      }
      if (run.length === 6 && run.every((r, j) => j === 0 || Math.hypot(r.x - run[j - 1].x, r.z - run[j - 1].z) < 25)) { out.push({ pts: run }); k += 12 }
      if (out.length >= cap) return
    }
  })
  return out
}

export function buildPisteFurniture(o: FurnitureInput): BuiltFurniture {
  const group = new THREE.Group()
  group.name = 'ski-piste-furniture'
  const keep: Array<{ dispose(): void }> = []
  let triangles = 0
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3()

  const poles = o.poles.filter((p) => o.pistes[p.piste]?.color)
  if (poles.length > 0) {
    const refs = [...new Set(poles.map((p) => o.pistes[p.piste].ref).filter((r): r is string => !!r && r.length <= 4))].slice(0, SHEET * SHEET - 1)
    const poleGeo = new THREE.CylinderGeometry(0.035, 0.045, POLE_M + 0.6, 5, 1, true).translate(0, (POLE_M - 0.6) / 2, 0)
    const discGeo = new THREE.CircleGeometry(DISC_M, 14).translate(0, POLE_M - 0.1, 0.05)
    const back = new THREE.CircleGeometry(DISC_M, 14).rotateY(Math.PI).translate(0, POLE_M - 0.1, 0.045)
    const cells = new Float32Array(poles.length * 2)
    const discMat = new THREE.MeshLambertMaterial({ color: '#ffffff' }) // theme-allow-color: tinted per disc
    const sheet = refs.length > 0 ? numberSheet(refs) : null
    if (sheet) {
      discMat.onBeforeCompile = (s) => {
        s.uniforms.uSheet = { value: sheet }
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell; varying vec2 vCell;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCell = ( aCell + vec2( uv.x, 1.0 - uv.y ) ) / ${SHEET}.0;`)
        // White figures on the colour of the grade.
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSheet; varying vec2 vCell;')
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix( vec3( 0.95 ), diffuseColor.rgb, texture2D( uSheet, vec2( vCell.x, 1.0 - vCell.y ) ).r );')
      }
      discMat.customProgramCacheKey = () => 'piste-disc-number'
      discMat.defines = { USE_UV: '' }
      keep.push(sheet)
    }
    const poleMat = new THREE.MeshLambertMaterial({ color: '#ffffff' }) // theme-allow-color: tinted per pole
    const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, poles.length)
    const discs = new THREE.InstancedMesh(discGeo, discMat, poles.length)
    const backs = new THREE.InstancedMesh(back, poleMat, poles.length)
    const c = new THREE.Color()
    poles.forEach((p, i) => {
      const y = o.groundAt(p.x, p.z) ?? 0
      // The disc faces whoever comes down, a little towards the middle of the run.
      q.setFromAxisAngle(up, p.heading + Math.PI + p.side * 0.25)
      m4.compose(at.set(p.x, y, p.z), q, one)
      poleMesh.setMatrixAt(i, m4); discs.setMatrixAt(i, m4); backs.setMatrixAt(i, m4)
      const s = o.pistes[p.piste]
      c.set(s.color!)
      poleMesh.setColorAt(i, c); discs.setColorAt(i, c); backs.setColorAt(i, c)
      const cell = s.ref ? refs.indexOf(s.ref) + 1 : 0
      cells[i * 2] = cell % SHEET; cells[i * 2 + 1] = Math.floor(cell / SHEET)
    })
    discGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2))
    poleMesh.name = 'ski-poles'; discs.name = 'ski-pole-discs'; backs.name = 'ski-pole-backs'
    for (const m of [poleMesh, discs, backs]) { m.computeBoundingSphere(); group.add(m); keep.push(m) }
    keep.push(poleGeo, discGeo, back, poleMat, discMat)
    triangles += poles.length * (10 + 28)
  }

  // Wands: orange, thinner, one side then the other.
  const wands: Array<{ x: number; z: number }> = []
  for (const l of o.wands) {
    let walked = 0, next = 0
    for (let k = 1; k < l.length && wands.length < 600; k++) {
      const a = l[k - 1], b = l[k], len = Math.hypot(b.x - a.x, b.z - a.z)
      while (next <= walked + len && len > 0) { const t = (next - walked) / len; wands.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); next += 50 }
      walked += len
    }
  }
  if (wands.length > 0) {
    const g = new THREE.CylinderGeometry(0.025, 0.03, 2.4, 4, 1, true).translate(0, 0.8, 0)
    const m = new THREE.MeshLambertMaterial({ color: '#e8791a' }) // theme-allow-color: 3D scene material
    const mesh = new THREE.InstancedMesh(g, m, wands.length)
    wands.forEach((w, i) => mesh.setMatrixAt(i, m4.makeTranslation(w.x, o.groundAt(w.x, w.z) ?? 0, w.z)))
    mesh.name = 'ski-wands'; mesh.computeBoundingSphere()
    group.add(mesh); keep.push(mesh, g, m)
    triangles += wands.length * 8
  }

  const nets = netRuns(o.field, o.plans, (i) => ['intermediate', 'advanced', 'expert'].includes(o.pistes[i].difficulty))
  if (nets.length > 0) {
    const pos: number[] = [], uv: number[] = []
    for (const { pts } of nets) {
      let along = 0
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], b = pts[k], len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(len / 4))
        for (let s = 0; s < n; s++) {
          const p = (t: number): [number, number, number] => { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; return [x, o.groundAt(x, z) ?? 0, z] }
          const u = p(s / n), v = p((s + 1) / n), u0 = along + (len * s) / n, u1 = along + (len * (s + 1)) / n
          const lo = -0.1, hi = 1.7
          pos.push(u[0], u[1] + lo, u[2], v[0], v[1] + lo, v[2], v[0], v[1] + hi, v[2], u[0], u[1] + lo, u[2], v[0], v[1] + hi, v[2], u[0], u[1] + hi, u[2])
          uv.push(u0, 0, u1, 0, u1, 1.8, u0, 0, u1, 1.8, u0, 1.8)
        }
        along += len
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    const m = new THREE.MeshBasicMaterial({ color: '#c2392b', side: THREE.DoubleSide, transparent: true, depthWrite: false }) // theme-allow-color: 3D scene material
    // Mesh close by, a red veil further off: the threads fade into their own average.
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec2 g = vUv / 0.12, w = fwidth( g );
        vec2 l = 1.0 - smoothstep( vec2( 0.06 ), vec2( 0.06 ) + w, abs( fract( g + g.yx * vec2( 1.0, -1.0 ) ) - 0.5 ) );
        float thread = mix( max( l.x, l.y ), 0.26, smoothstep( 0.4, 1.1, max( w.x, w.y ) ) );
        float post = 1.0 - smoothstep( 0.03, 0.03 + fwidth( vUv.x ), abs( fract( vUv.x / 3.0 ) * 3.0 - 0.05 ) );
        float rim = 1.0 - smoothstep( 0.03, 0.03 + fwidth( vUv.y ), 1.8 - vUv.y );
        diffuseColor.a *= max( max( thread, post ), rim );`)
    }
    m.defines = { USE_UV: '' }
    m.customProgramCacheKey = () => 'piste-net'
    const mesh = new THREE.Mesh(g, m); mesh.name = 'ski-nets'
    group.add(mesh); keep.push(g, m)
    triangles += pos.length / 9
  }
  return {
    group: group.children.length > 0 ? group : null, triangles,
    dispose() { group.removeFromParent(); for (const k of keep) k.dispose(); group.clear() },
  }
}
