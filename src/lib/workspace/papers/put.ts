// Putting papers and photos in the 3D, where somebody pressed. A photo takes its
// place on the plan too, as if it had been put there; the rest is a row of the
// project, and no record is written again.

import type { ViewerAPI } from '../../viewer'
import { floorTold, saidOf } from '../../evidence/facts'
import { paperOf } from '../../evidence/paper'
import { tellRows, untellRows, type Telling } from '../../evidence/rows'
import { fileOf, mapOf, say, unsay } from '../../evidence/store'
import type { Over, Proof } from '../../evidence/types'
import { shapeOf } from './face'
import { faceKey, facesKept } from './faces-store'
import { newRow, type SeatSaid } from './order'
import { floorAt, kindIn3d, scaleIn, toProject, type P3, type V } from './seats'

/** What the viewer moved the model. Null: somebody turned or scaled it by hand, and its metres are not the ones of the screen. */
export function shiftOf(api: ViewerAPI, modelId: string): V | null {
  const c = api.getModelCoordination(modelId) ?? { x: 0, y: 0, z: 0 }, t = api.getModelTransform(modelId), r = t.rotation as V, k = typeof t.scale === 'number' ? [t.scale] : [t.scale.x, t.scale.y, t.scale.z]
  return Math.abs(r.x) + Math.abs(r.y) + Math.abs(r.z) > 1e-6 || k.some((n) => Math.abs(n - 1) > 1e-9) ? null : { x: c.x + t.position.x, y: c.y + t.position.y, z: c.z + t.position.z }
}

/** How wide a sheet is in the real world, when it says it: a drawing in metres, or a paper with its scale written on it. */
async function sizeOf(p: Proof, page: number): Promise<{ wide: number; sure: boolean } | null> {
  const s = await paperOf(p.id, p.name, page); if (typeof s === 'string') return null
  if (s.metres) return { wide: s.metres, sure: true }
  if (s.mm && shapeOf(p.name) === 'pdf') { const f = await fileOf(p.id, 'original'), text = f ? (await import('../../tender/pdf-text').then(async (m) => m.pdfPagesText(new Uint8Array(await f.arrayBuffer()), page)).catch(() => []))[page - 1] ?? '' : '', k = scaleIn(text); if (k) return { wide: (s.mm / 1000) * k, sure: true } }
  return { wide: 0, sure: false }
}

export interface Put { list: Proof[]; at: V; /** The normal looks up: it is a floor, and not a wall. */ flat: boolean; modelId: string; projectId: string; deliveryId: string; me: string }
export interface Placed { undo: () => Promise<boolean>; /** Sheets whose size nobody knows: they are as wide as the building. */ guessed: number; as: SeatSaid['as'][] }
export async function putIn3d(api: ViewerAPI, { list, at, flat, modelId, projectId, deliveryId, me }: Put): Promise<Placed | 'turned' | null> {
  const shift = shiftOf(api, modelId); if (!shift) return 'turned'
  const [map, levels, made] = await Promise.all([mapOf(projectId), api.getStoreyLevels(modelId).catch(() => []), facesKept(list.map((p) => faceKey(p.id, p.name)))]), over: readonly Over[] = map?.over ?? [], base = toProject(at, shift), size = api.getModelBounds(modelId)?.size
  const rows: Telling<'paperseat'>[] = [], said = new Map<string, Parameters<typeof say>[2] extends ReadonlyMap<string, infer X> ? X : never>(), as: SeatSaid['as'][] = []; let guessed = 0
  for (const [i, p] of list.entries()) {
    // Several at once stand side by side, and not one inside another.
    const here: P3 = [base[0] + (i % 6) * 1.2, base[1] - Math.floor(i / 6) * 1.2, base[2]], note = made.get(faceKey(p.id, p.name))?.note?.is === 'note'
    let k = kindIn3d(p, over, note), set: Partial<SeatSaid> = { paper: p.id, d: deliveryId, page: 1, wide: 0, turn: 0, sure: false, over: '' }
    if (k === 'sheet') {
      const laid = over.find((o) => o.proof === p.id && !o.loose), s = await sizeOf(p, laid?.page ?? 1)
      if (!s) k = 'pin'
      else { const floor = laid && levels.find((l) => l.name === laid.storey), z = floor ? toProject({ x: 0, y: floor.y, z: 0 }, shift)[2] : flat ? here[2] : toProject({ x: 0, y: floorAt(levels, at.y)?.y ?? at.y, z: 0 }, shift)[2]; if (!s.sure && !laid) guessed++; set = { ...set, page: laid?.page ?? 1, over: laid?.id ?? '', wide: s.wide || Math.max(size?.x ?? 0, size?.z ?? 0) || 20, sure: s.sure || !!laid, at: [here[0], here[1], z + 0.02] } }
    }
    if (k === 'photo') {
      const eye: P3 = [here[0], here[1], here[2] + (flat ? 1.6 : 0)]; set = { ...set, at: eye }
      if (!saidOf(p, 'where')) { const f = floorAt(levels, at.y); said.set(p.id, [{ what: 'where', value: { x: eye[0], y: eye[1] }, d: deliveryId, margin: 0.5 }, ...(f?.name ? floorTold(p, f.name) : [])]) }
    }
    rows.push({ id: newRow('paperseat'), kind: 'paperseat', set: { at: here, ...set, as: k } }); as.push(k)
  }
  const id = await tellRows(projectId, me, 'person', rows); if (id === null) return null
  const told = said.size ? await say(projectId, me, said) : ''
  // Without its place on the plan it is still in the 3D: half of it is not taken back.
  return { guessed, as, undo: async () => { const a = !id || await untellRows(projectId, id), b = !told || await unsay(projectId, told); return a && b } }
}
