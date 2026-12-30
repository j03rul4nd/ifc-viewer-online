// ─── The 3D of several versions at once ──────────────────────────────────────
// Two ways. A grid: each version in a viewer of its own, and one camera for all.
// Or one scene: all of them in their place, and each shape says in how many of
// the versions it is. The viewer of the page is not touched, as in ./stage.ts.

import * as THREE from 'three'
import * as FRAGS from '@thatopen/fragments'
import { currentDatumProvider, setSceneDatumProvider } from '../../bcf-viewpoint'
import { DEFAULT_HIDDEN_TYPES } from '../../ifc-classes'
import { useInspectorStore } from '../../inspector'
import type { ViewerAPI } from '../../viewer'
import { GROUP_COLOUR } from '../revision-view'
import { AWAY, DARK } from './many'
import { tonesOf, type Tone } from './tones'
import type { Pair } from './chain'
import type { Row } from './many-run'
import { seenFrom } from './stage'

// theme-allow-color: goes into the 3D scene, the code of the comparison and a neutral
const HEX: Partial<Record<Tone, string>> = { first: '#6E7681', new: GROUP_COLOUR.added, second: GROUP_COLOUR.reshaped, third: GROUP_COLOUR.properties, fourth: GROUP_COLOUR.moved, dark: '#6E7681' }
/** In how many versions a shape is: in all of them it is only the ground of the picture. */
export const COUNT_HEX = ['#A8321A', '#E08A1E', '#F0C57E'] as const // theme-allow-color: goes into the 3D scene
// theme-allow-color: neutral clay, and white light, as in the comparison of two
export const CLAY = '#C9CDD3'
// theme-allow-color: the lights of a scene, the same in light and dark
const EVEN = { sky: '#FFFFFF', ground: '#8E8C88', ambient: 1.5, key: '#FFFFFF', keyIntensity: 1.5, azimuth: 40, elevation: 50, fill: '#FFFFFF', fillIntensity: 0.6 }

const EXPLICIT = ['color', 'opacity', 'transparent', 'depthTest', 'renderedFaces'], made = new Map<string, FRAGS.MaterialDefinition>()
function mat(hex: string, opacity = 1, through = false): FRAGS.MaterialDefinition {
  const k = `${hex}|${opacity}|${through}`, had = made.get(k); if (had) return had
  const m = { color: new THREE.Color(hex), renderedFaces: FRAGS.RenderedFaces.TWO, opacity, transparent: opacity < 1, depthTest: !through, preserveOriginalMaterial: through, _explicitProps: EXPLICIT } as FRAGS.MaterialDefinition
  made.set(k, m); return m
}
interface Model { highlight(ids: number[] | undefined, m: FRAGS.MaterialDefinition): Promise<void>; resetHighlight(ids?: number[]): Promise<void>; setVisible(ids: number[] | undefined, on: boolean): Promise<void>; getItemsIdsWithGeometry(): Promise<number[]>; getItemsOfCategories?(c: RegExp[]): Promise<Record<string, number[]>> }

/** One version of one model, in one viewer. */
interface Placed { id: string; col: number; stream: string; all: number[]; at: Map<string, number> }
export interface Shape { row: Row; /** The columns that have it like this. */ cols: number[]; /** Where it is drawn from. */ col: number }

const SHAPED = new Set(['added', 'removed', 'moved', 'reshaped'])
/** What only changes its data is one shape: in the scene it is drawn once. */
export function shapesOfRow(r: Row): Shape[] {
  const p = r.part, m = p.many!, groups: Array<{ v: number[] }> = []
  const same = (i: number, j: number): boolean => { const pair: Pair | null = m.pair(Math.min(i, j), Math.max(i, j)), id = r.ids[Math.max(i, j)]; if (r.mark[i] === r.mark[j] && r.mark[i] !== DARK) return true; const k = pair && id ? pair.kindOf(id) : undefined; if (!k || k === 'unchanged') return true; const c = changeIn(pair!, id!); return c ? !c.some((x) => SHAPED.has(x)) : !SHAPED.has(k) && k !== 'type_changed' }
  ;[...r.mark].forEach((c, v) => { if (c === AWAY) return; const g = groups.find((x) => same(x.v[0], v)); if (g) g.v.push(v); else groups.push({ v: [v] }) })
  return groups.map((g) => ({ row: r, cols: g.v.map((v) => p.cols[v]), col: p.cols[g.v[g.v.length - 1]] }))
}
const kindsIn = new WeakMap<object, Map<string, readonly string[]>>()
function changeIn(p: Pair, id: string): readonly string[] | undefined { let m = kindsIn.get(p.model); if (!m) { m = new Map(p.model.changes.map((c) => [c.el.g, c.kinds])); kindsIn.set(p.model, m) } return m.get(id) }

type P3 = { x: number; y: number; z: number }
const far = (a: P3, b: P3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

export class ManyStage {
  private readonly views: ViewerAPI[] = []
  private readonly placed: Placed[][] = []
  private readonly loading = new Map<string, Promise<boolean>>()
  private readonly datum = currentDatumProvider()
  private readonly target = useInspectorStore.getState().target
  private gone = false
  private lead = 0
  private raf = 0
  private turn = 0
  private last: { position: P3; target: P3 } | null = null
  private framed = false
  onPick: ((col: number, stream: string, guid: string | null) => void) | null = null

  constructor(readonly way: 'grid' | 'one') {}

  async mount(boxes: readonly HTMLElement[]): Promise<void> {
    const { createViewer } = await import('../../viewer')
    for (const [i, box] of boxes.entries()) {
      if (this.gone) return
      const v = createViewer(box); v.setLighting(EVEN); this.views.push(v); this.placed.push([])
      // The one that is being moved leads, and the others go with it.
      for (const e of ['pointerdown', 'wheel', 'touchstart'] as const) box.addEventListener(e, () => { this.lead = i }, { capture: true, passive: true })
      v.setSelectCallback((info) => { const at = info && this.placed[i].find((p) => p.id === info.modelId); if (!at) return; this.lead = i; const g = [...at.at].find(([, x]) => x === Number(info.id))?.[0]; this.onPick?.(at.col, at.stream, g ?? null) })
    }
    if (this.way === 'grid' && this.views.length > 1) this.follow()
  }
  private follow(): void {
    const step = (): void => {
      if (this.gone) return
      const c = this.views[this.lead]?.getCameraViewpoint()
      if (c && (!this.last || far(c.position, this.last.position) > 1e-4 || far(c.target, this.last.target) > 1e-4)) {
        this.last = { position: { ...c.position }, target: { ...c.target } }
        this.views.forEach((v, i) => { if (i !== this.lead) v.setCameraLookAt(c.position, c.target, false) })
      }
      this.raf = requestAnimationFrame(step)
    }
    this.raf = requestAnimationFrame(step)
  }

  /** Puts a version of a model in its viewer. `at`: its pieces, by GlobalId. */
  load(col: number, stream: string, name: string, shapes: () => Promise<Uint8Array>, at: Map<string, number>): Promise<boolean> {
    const k = `${col}|${stream}`, had = this.loading.get(k); if (had) return had
    const p = (async () => {
      const data = await shapes(), i = this.way === 'grid' ? col : 0, api = this.views[i]
      if (!api || this.gone) return false
      const r = await api.loadFragments(data.slice(), name, data.byteLength, undefined, { frame: false })
      if (this.gone) return false
      const m = api.getFragmentsModel(r.modelId) as Model | null; if (!m) return false
      const byClass: Record<string, number[]> = await m.getItemsOfCategories?.(DEFAULT_HIDDEN_TYPES.map((t) => new RegExp(`^${t}$`))).catch(() => ({})) ?? {}, air = new Set(Object.values(byClass).flat())
      if (air.size) await m.setVisible([...air], false).catch(() => {})
      const all = (await m.getItemsIdsWithGeometry().catch(() => [] as number[])).filter((x) => !air.has(x))
      if (this.gone) return false
      this.placed[i].push({ id: r.modelId, col, stream, all, at })
      if (!this.framed) { this.framed = true; this.lead = i; this.frame() }
      return true
    })()
    this.loading.set(k, p); p.catch(() => this.loading.delete(k)); return p
  }
  /** All of what is there, from a corner and a little from above. */
  frame(): void {
    const v = this.views[this.lead], b = this.placed[this.lead]?.map((p) => v.getModelBounds(p.id)).filter(Boolean); if (!v || !b?.length) return
    const min = { x: Infinity, y: Infinity, z: Infinity }, max = { x: -Infinity, y: -Infinity, z: -Infinity }
    for (const x of b) for (const k of ['x', 'y', 'z'] as const) { min[k] = Math.min(min[k], x!.center[k] - x!.size[k] / 2); max[k] = Math.max(max[k], x!.center[k] + x!.size[k] / 2) }
    const c = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 }, k = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / Math.hypot(1, 0.7, 1)
    v.setCameraLookAt({ x: c.x + k, y: c.y + k * 0.7, z: c.z + k }, c, false)
  }

  /** `chosen`: the rows that are looked at. Without them, all that is not the same. */
  async paint(rows: readonly Row[], chosen: readonly Row[] | null): Promise<void> {
    const turn = ++this.turn, look = new Set(chosen?.map((r) => `${r.part.stream}|${r.key}`)), keyOf = (r: Row): string => `${r.part.stream}|${r.key}`, isOn = (r: Row): boolean => look.has(keyOf(r)), known = new Set(rows.map(keyOf))
    // One that is the same in all was pressed: it is marked in all too.
    const every = chosen ? [...rows, ...chosen.filter((r) => !known.has(keyOf(r)))] : rows
    await Promise.all(this.views.map(async (v, i) => {
      for (const p of this.placed[i]) {
        const m = v.getFragmentsModel(p.id) as Model | null; if (!m || turn !== this.turn) return
        const by = new Map<FRAGS.MaterialDefinition, number[]>(), used = new Set<number>(), shown = new Set<number>(), push = (x: number, d: FRAGS.MaterialDefinition): void => { const l = by.get(d); if (l) l.push(x); else by.set(d, [x]); used.add(x) }
        const base = this.way === 'grid' || p.col === this.ground(p.stream)
        for (const r of every) {
          if (r.part.stream !== p.stream) continue
          const on = isOn(r), solid = chosen ? (on ? 1 : 0.35) : 1
          if (this.way === 'grid') {
            const at = r.part.cols.indexOf(p.col), g = at < 0 ? null : r.ids[at], x = g ? p.at.get(g) : undefined, hex = HEX[tonesOf(r.whole)[p.col]]
            if (x !== undefined && hex) push(x, mat(hex, on ? 0.92 : solid, on && chosen!.length <= 24))
            continue
          }
          for (const s of shapesOfRow(r)) {
            if (s.col !== p.col) { if (base) { const g = r.ids[r.part.cols.indexOf(p.col)], x = g ? p.at.get(g) : undefined; if (x !== undefined && s.cols.includes(p.col)) used.add(x) } continue }
            const g = r.ids[r.part.cols.indexOf(p.col)], x = g ? p.at.get(g) : undefined; if (x === undefined) continue
            shown.add(x)
            const of = r.part.cols.length
            if (s.cols.length < of) push(x, mat(COUNT_HEX[Math.min(2, s.cols.length - 1)], on ? 0.92 : base ? solid : Math.min(solid, 0.6), on && chosen!.length <= 24)); else if (on) push(x, mat(HEX.first!, 0.92, true))
          }
        }
        await m.resetHighlight()
        if (!base) { const off = p.all.filter((x) => !shown.has(x)); if (off.length) await m.setVisible(off, false); if (shown.size) await m.setVisible([...shown], true) }
        if (base) { const rest = p.all.filter((x) => !used.has(x)); if (rest.length) await m.highlight(rest, mat(CLAY, 1)) }
        for (const [d, l] of by) await m.highlight(l, d)
      }
      await this.flush(v)
    })).catch(() => { /* a model that is going away */ })
  }
  /** The version that is drawn whole in the one scene: the last one of each model. */
  private ground(stream: string): number { return Math.max(...this.placed[0].filter((p) => p.stream === stream).map((p) => p.col)) }
  /** The colours only show after the camera is set (../view-paint.ts, flush). */
  private async flush(v: ViewerAPI): Promise<void> {
    await new Promise((r) => requestAnimationFrame(() => r(null)))
    const c = this.gone ? null : v.getCameraViewpoint(); if (!c) return
    v.setCameraLookAt(c.position, c.target, false); v.drawingHost().requestRender()
  }

  /** Goes to where it is, in the last version that has it. False: it has no place in the 3D. */
  async go(rows: readonly Row[]): Promise<boolean> {
    const r = rows[0]; if (!r) return false
    for (const [i, l] of this.placed.entries()) for (const p of [...l].sort((a, b) => b.col - a.col)) {
      if (p.stream !== r.part.stream) continue
      const ids = rows.flatMap((x) => { const g = x.ids[x.part.cols.indexOf(p.col)], e = g ? p.at.get(g) : undefined; return e === undefined ? [] : [e] }); if (!ids.length) continue
      const v = this.views[i], box = await v.getElementsBox(ids, p.id).catch(() => null); if (!box || this.gone) continue
      const to = seenFrom(box, v.getModelBounds(p.id), v.getCameraViewpoint()), calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
      this.lead = i; v.setCameraLookAt(to.position, to.target, !calm); return true
    }
    return false
  }
  dispose(): void {
    this.gone = true; cancelAnimationFrame(this.raf)
    for (const v of this.views) try { v.dispose() } catch { /* already gone */ }
    this.views.length = 0; setSceneDatumProvider(this.datum)
    if (useInspectorStore.getState().target !== this.target) useInspectorStore.setState({ target: this.target })
  }
}
