// ─── The 3D of the comparison ────────────────────────────────────────────────
// A viewer of its own, with one or two of the versions on screen. The one of the
// page is only asked where it is looking. What several viewers of one page share
// is saved on the way in and put back on the way out.

import { currentDatumProvider, setSceneDatumProvider } from '../../bcf-viewpoint'
import { useInspectorStore } from '../../inspector'
import type { CameraViewpoint } from '../../../types'
import type { ViewerAPI } from '../../viewer'
import type { RevisionOverlayPlan, RevisionPaintGroup } from '../overlay'
import { paintRevision } from '../view-paint'
import { DEFAULT_HIDDEN_TYPES } from '../../ifc-classes'
import { KIND_GROUP, type ShownKind } from '../revision-view'
import type { RoundChange } from '../../workspace/round/types'
import type { Pair } from './chain'

export type Side = 'before' | 'now'
export interface Scene { /** Keys of the two versions. */ before: string; now: string; pair: Pair | null; /** What changed is not painted: something else is being looked at. */ plain?: boolean }
/** What is looked at: identifiers in each version, and the colour it has in the code. */
export interface Pointed { before: readonly string[]; now: readonly string[]; group: RevisionPaintGroup }
/** One change, or several that read the same. */
export const pointAt = (l: readonly RoundChange[]): Pointed => ({
  before: l.flatMap((c) => (c.kind === 'added' ? [] : [c.el.was ?? c.el.g])), now: l.flatMap((c) => (c.kind === 'removed' ? [] : [c.el.g])), group: KIND_GROUP[l[0].kind as ShownKind],
})

// theme-allow-color: white light. The usual one is blue in the shade, and here colours mean something
const EVEN = { sky: '#FFFFFF', ground: '#8E8C88', ambient: 1.5, key: '#FFFFFF', keyIntensity: 1.5, azimuth: 40, elevation: 50, fill: '#FFFFFF', fillIntensity: 0.6 }

type P3 = { x: number; y: number; z: number }
const calm = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/**
 * From where a change is understood: from outside the building towards its
 * centre, a little from above, and far enough to see what is around it. Not
 * farther than ten times its size: in a hospital, a door
 * would not be drawn. There, from higher up, to be over the roof and not in a room.
 */
export function seenFrom(box: { min: P3; max: P3 }, all: { center: P3; size: P3 } | null, eye: { position: P3; target: P3 } | null): { position: P3; target: P3 } {
  const c = { x: (box.min.x + box.max.x) / 2, y: (box.min.y + box.max.y) / 2, z: (box.min.z + box.max.z) / 2 }
  const r = Math.hypot(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) / 2, whole = all ? Math.hypot(all.size.x, all.size.y, all.size.z) / 2 : r * 4
  const far = Math.max(r * 3.4, Math.min(whole * 1.1, Math.max(14, whole * 0.5), Math.max(24, r * 10))), up = whole > 48 ? 0.8 : 0.55
  let x = all ? c.x - all.center.x : 0, z = all ? c.z - all.center.z : 0
  // In the middle of the building there is no outside: from where one was looking.
  if (Math.hypot(x, z) < whole * 0.08) { x = eye ? eye.position.x - eye.target.x : 1; z = eye ? eye.position.z - eye.target.z : 1 }
  const l = Math.hypot(x, z) || 1
  // A quarter turned, or a wall is seen flat.
  const q = 0.5, flat = far * Math.cos(up)
  let dx = (x / l) * Math.cos(q) - (z / l) * Math.sin(q), dz = (x / l) * Math.sin(q) + (z / l) * Math.cos(q)
  // Nor is something thin (a wall, a door) seen on its edge.
  const wx = box.max.x - box.min.x, wz = box.max.z - box.min.z, face = 0.6, rest = 0.8
  if (wx < wz * 0.4 && Math.abs(dx) < face) { dx = Math.sign(dx || 1) * face; dz = Math.sign(dz || 1) * rest }
  else if (wz < wx * 0.4 && Math.abs(dz) < face) { dz = Math.sign(dz || 1) * face; dx = Math.sign(dx || 1) * rest }
  return { target: c, position: { x: c.x + dx * flat, y: c.y + far * Math.sin(up), z: c.z + dz * flat } }
}

export class CompareStage {
  private api: ViewerAPI | null = null
  private readonly ids = new Map<string, string>()
  private readonly loading = new Map<string, Promise<string | null>>()
  private readonly datum = currentDatumProvider()
  private readonly target = useInspectorStore.getState().target
  private scene: Scene | null = null
  private side: Side = 'now'
  private chosen: Pointed | null = null
  private turn = 0
  private placed = false
  private readonly air: Record<string, number[]> = {}
  private readonly still = new Map<string, string | null>()
  private gone = false
  private where = new Map<Pair, { b: Map<string, number>; h: Map<string, number> }>()

  constructor(private readonly main: ViewerAPI | null, /** The model that the camera of the page is looking at. */ private readonly mainModel?: string) {}

  async mount(box: HTMLElement): Promise<void> {
    const { createViewer } = await import('../../viewer')
    if (this.gone) return
    this.api = createViewer(box)
    this.api.setLighting(EVEN)
  }
  viewer(): ViewerAPI | null { return this.api }

  /** Puts a version in the scene, once. */
  load(key: string, name: string, shapes: () => Promise<Uint8Array>): Promise<string | null> {
    const had = this.loading.get(key)
    if (had) return had
    const p = (async () => {
      const data = await shapes()
      const api = this.api
      if (!api || this.gone) return null
      const r = await api.loadFragments(data.slice(), name, data.byteLength, undefined, { frame: false })
      if (this.gone) return null
      // The air of the rooms would cover the building: hidden, as the viewer has it.
      const m = api.getFragmentsModel(r.modelId) as { getItemsOfCategories?(c: RegExp[]): Promise<Record<string, number[]>>; setVisible(ids: number[], on: boolean): Promise<void> } | null
      const byClass: Record<string, number[]> = await m?.getItemsOfCategories?.(DEFAULT_HIDDEN_TYPES.map((t) => new RegExp(`^${t}$`))).catch(() => ({})) ?? {}
      const air = Object.values(byClass).flat()
      if (air.length) { this.air[r.modelId] = air; await m?.setVisible(air, false).catch(() => {}) }
      if (this.gone) return null
      // Its picture now, before the changes are painted on it.
      // Its colours only show after the camera is set (see view-paint.ts, flush).
      const v = api.getCameraViewpoint()
      if (v) api.setCameraLookAt(v.position, v.target, false)
      await new Promise((ok) => setTimeout(ok, 250))
      if (this.gone) return null
      try { this.still.set(key, api.captureModelThumbnail?.(r.modelId, 320) ?? null) } catch { /* no picture */ }
      this.ids.set(key, r.modelId)
      if (!this.placed) { this.placed = true; this.look(r.modelId) }
      return r.modelId
    })()
    this.loading.set(key, p)
    p.catch(() => this.loading.delete(key))
    return p
  }
  has(key: string): boolean { return this.ids.has(key) }
  /** The model that a version is in this viewer. */
  modelOf(key: string): string | null { return this.ids.get(key) ?? null }

  /** From where the page was looking, when it is the same model in the same place. */
  private look(modelId: string): void {
    const api = this.api!, view = this.main?.getCameraViewpoint() as CameraViewpoint | null | undefined
    const a = this.mainModel ? this.main?.getModelBounds(this.mainModel) : null, b = api.getModelBounds(modelId)
    const same = a && b && Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y, a.center.z - b.center.z) < 0.05
    if (view && same) { api.setCameraLookAt(view.position, view.target, false); return }
    if (!b) { api.frameAllModels(); return }
    // Of a corner and a little from above: two of its sides and the roof.
    const far = Math.hypot(b.size.x, b.size.y, b.size.z) * 0.95, k = far / Math.hypot(1, 0.7, 1)
    api.setCameraLookAt({ x: b.center.x + k, y: b.center.y + k * 0.7, z: b.center.z + k }, b.center, false)
  }

  private at(pair: Pair): { b: Map<string, number>; h: Map<string, number> } {
    let w = this.where.get(pair)
    if (!w) { const of = (s: 'before' | 'now'): Map<string, number> => new Map(pair.all(s).flatMap((e) => (e.globalId ? [[e.globalId, e.expressId] as const] : []))); w = { b: of('before'), h: of('now') }; this.where.set(pair, w) }
    return w
  }
  /** Where it is, in each of the two models. */
  private spots(c: Pointed): { before: number[]; now: number[] } {
    const p = this.scene?.pair
    if (!p) return { before: [], now: [] }
    const w = this.at(p), of = (m: Map<string, number>, l: readonly string[]): number[] => l.flatMap((g) => m.get(g) ?? [])
    return { before: of(w.b, c.before), now: of(w.h, c.now) }
  }

  async show(s: Scene, side: Side, chosen: Pointed | null): Promise<void> {
    this.scene = s; this.side = side; this.chosen = chosen
    await this.paint()
  }

  private async paint(): Promise<void> {
    const api = this.api, s = this.scene
    if (!api || !s) return
    const turn = ++this.turn, a = this.ids.get(s.before), b = this.ids.get(s.now), before = this.side === 'before' && !!a
    // Until both are here, the one that is.
    const both = !!a && !!b
    for (const id of this.ids.values()) api.setModelVisible(id, id === a ? before || both || !b : id === b ? !before : false)
    const plan: RevisionOverlayPlan = { issues: [], paint: {}, keepVisibleA: a ? { [a]: [] } : {}, arrows: [] }
    const push = (m: string, g: RevisionPaintGroup, id: number): void => { ((plan.paint[m] ??= {})[g] ??= []).push(id) }
    for (const c of s.plain ? [] : s.pair?.model.changes ?? []) {
      const g = KIND_GROUP[c.kind as ShownKind], w = this.spots(pointAt([c])), now = w.now[0], was = w.before[0]
      if (b && now !== undefined) push(b, g, now)
      if (!a || was === undefined) continue
      if (before) push(a, g, was)
      else if (c.kind === 'removed' || c.kind === 'moved') { push(a, c.kind === 'removed' ? 'removed' : 'movedFrom', was); plan.keepVisibleA[a].push(was) }
    }
    const c = this.chosen, w = c ? this.spots(c) : { before: [], now: [] }, group = c?.group ?? 'added'
    const selected = [...(b && !before ? w.now.map((expressId) => ({ modelId: b, expressId, group })) : []), ...(a && (before || !w.now.length) ? w.before.map((expressId) => ({ modelId: a, expressId, group })) : [])]
    // Gone, and nothing else of its version is seen: it stays where it was.
    if (s.plain && a && !before && !w.now.length) plan.keepVisibleA[a].push(...w.before)
    if (turn !== this.turn) return
    await paintRevision(api, plan, a ? [a] : [], b ? [b] : [], { mode: before || !b ? 'blink' : 'changes', selected, unseen: this.air })
  }

  /** Goes to where it is. False: it has no place in the 3D. */
  async go(c: Pointed, animate = true): Promise<boolean> {
    const w = this.spots(c), s = this.scene, now = s && this.ids.get(s.now), before = s && this.ids.get(s.before)
    const at = this.side === 'before' && before && w.before.length ? [w.before, before] as const : now && w.now.length ? [w.now, now] as const : before && w.before.length ? [w.before, before] as const : null
    if (!at || !this.api) return false
    const api = this.api, box = await api.getElementsBox(at[0], at[1]), all = api.getModelBounds(at[1]), eye = api.getCameraViewpoint()
    if (!box) return false
    if (this.api !== api) return false
    const to = seenFrom(box, all, eye)
    api.setCameraLookAt(to.position, to.target, animate && !calm())
    return true
  }
  canSee(c: Pointed): boolean { const w = this.spots(c), s = this.scene; return !!s && ((w.now.length > 0 && this.ids.has(s.now)) || (w.before.length > 0 && this.ids.has(s.before))) }
  all(): void { this.api?.frameAllFromHere() }
  /** A small still of one version alone, for the lists. */
  picture(key: string): string | null { return this.still.get(key) ?? null }

  dispose(): void {
    this.gone = true
    try { this.api?.dispose() } finally {
      this.api = null; this.ids.clear()
      setSceneDatumProvider(this.datum)
      if (useInspectorStore.getState().target !== this.target) useInspectorStore.setState({ target: this.target })
    }
  }
}
