// The plans that lie in the 3D: a picture of the sheet on four corners. The file
// is not touched, and nothing of the model is: they are out of what is counted,
// measured or pressed.

import * as THREE from 'three'
import { paperOf, type Paper } from '../../evidence/paper'
import type { V } from './seats'

export interface Lying { id: string; paper: string; name: string; page: number; /** From how tall it is, its corners in the scene. */ corners: (tall: number) => V[] | null }
interface Kept { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; tall: number; key: string }

/** One of lines alone (a DXF), drawn: the 3D only knows how to lay a picture. */
function drawn(p: Paper): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 2048; c.height = Math.max(1, Math.min(4096, Math.round(2048 * p.tall))); const g = c.getContext('2d')!; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#1b1b1d'; g.lineWidth = 1.5; g.beginPath() // theme-allow-color -- paper is white in the dark too
  for (let i = 0; i < p.lines.length; i += 4) { g.moveTo(p.lines[i] * 2048, -p.lines[i + 1] * 2048); g.lineTo(p.lines[i + 2] * 2048, -p.lines[i + 3] * 2048) }
  g.stroke(); return c
}

export function sheetsLayer(host: { scene: THREE.Scene; requestRender(): void }): { put: (list: readonly Lying[]) => void; end: () => void } {
  const group = new THREE.Group(), had = new Map<string, Kept>(), asked = new Set<string>(); group.name = 'papers'; host.scene.add(group); let live = true, want: readonly Lying[] = []
  const lay = (k: Kept, s: Lying): void => { const q = s.corners(k.tall); k.mesh.visible = !!q; if (!q) return; k.mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap((v) => [v.x, v.y, v.z]), 3)); k.mesh.geometry.computeBoundingSphere() }
  const drop = (id: string): void => { const k = had.get(id); if (!k) return; group.remove(k.mesh); k.mesh.geometry.dispose(); k.mesh.material.map?.dispose(); k.mesh.material.dispose(); had.delete(id) }
  const make = async (s: Lying, key: string): Promise<void> => {
    if (asked.has(key)) return; asked.add(key)
    const p = await paperOf(s.paper, s.name, s.page).catch(() => 'broken' as const); if (typeof p === 'string' || !live) { asked.delete(key); return }
    const t = p.url ? await new THREE.TextureLoader().loadAsync(p.url).catch(() => null) : new THREE.CanvasTexture(drawn(p)); asked.delete(key); if (!t) return
    const now = want.find((x) => x.id === s.id); if (!live || !now) { t.dispose(); return }
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    const g = new THREE.BufferGeometry(); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setIndex([0, 3, 2, 0, 2, 1])
    // A little nearer than the floor it lies on, or the two would fight for the same place.
    const mat = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    // The white of a paper lets see the floor through it, and its ink does not.
    // Seen from far, a thin line is mixed with the white beside it: it is made dark again.
    if (p.ink) mat.onBeforeCompile = (h) => { h.fragmentShader = h.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = 1. - min( vec3( 1. ), ( 1. - diffuseColor.rgb ) * 2.4 );\n  diffuseColor.a *= mix( .72, 1., 1. - min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ) );') }
    const mesh = new THREE.Mesh(g, mat); mesh.raycast = () => undefined
    drop(s.id); const k: Kept = { mesh, tall: p.tall, key }; had.set(s.id, k); group.add(mesh); lay(k, now); host.requestRender()
  }
  return {
    put: (list) => { want = list; for (const id of [...had.keys()]) if (!list.some((s) => s.id === id)) drop(id); for (const s of list) { const key = `${s.paper}|${s.page}`, k = had.get(s.id); if (k?.key === key) lay(k, s); else void make(s, key) } host.requestRender() },
    end: () => { live = false; for (const id of [...had.keys()]) drop(id); host.scene.remove(group); host.requestRender() },
  }
}
