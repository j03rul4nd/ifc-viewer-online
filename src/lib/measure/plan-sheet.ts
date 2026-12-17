// ─── plan-sheet ───────────────────────────────────────────────────────────────
// Measurements on a floor plan, worked out from the list alone: which storey
// each belongs to, where to cut it, which part of the plan to show, and the
// measurements as drawing entities (for the drawings pane and DXF). Pure.
//
// Plan coordinates are the drawings' own: IFC X and Y in metres, (x, −z).

import type { NewEntity, Bounds2, Layer, Pt } from '../drawing/types'
import type { MeasureItem, Vec3 } from './measure-types'

/** Cut height above the storey's floor, where doors and windows show. */
export const CUT_HEIGHT = 1.2
/** A point this far under a floor still belongs to it (a screed, a threshold). */
const FLOOR_SLACK = 0.35

export interface StoreyLevel { name: string; y: number }
export interface PlanGroup { name: string | null; y: number; items: MeasureItem[] }

export const toPlan = (p: Vec3): Pt => ({ x: p.x, y: -p.z })

/** The storeys that carry measurements, bottom up. Without storeys, one plan per 2.5 m of height. */
export function groupByStorey(items: readonly MeasureItem[], levels: readonly StoreyLevel[], maxPlans = 12): PlanGroup[] {
  const sorted = [...levels].sort((a, b) => a.y - b.y)
  const groups = new Map<string, PlanGroup>()
  for (const item of items) {
    const low = Math.min(...item.points.map((p) => p.y))
    if (!Number.isFinite(low)) continue
    let name: string | null = null
    let y = Math.floor(low / 2.5) * 2.5
    if (sorted.length) {
      let level = sorted[0]
      for (const l of sorted) if (l.y <= low + FLOOR_SLACK) level = l
      name = level.name
      y = level.y
    } else {
      y = low
      for (const g of groups.values()) if (Math.abs(g.y - low) < 2.5) y = g.y
    }
    const key = `${y.toFixed(3)}`
    const g = groups.get(key)
    if (g) g.items.push(item)
    else groups.set(key, { name, y, items: [item] })
  }
  const all = [...groups.values()]
  // The fullest plans when there are too many to print, in building order.
  const kept = all.length <= maxPlans ? all : all.sort((a, b) => b.items.length - a.items.length).slice(0, maxPlans)
  return kept.sort((a, b) => a.y - b.y)
}

const extend = (b: Bounds2 | null, p: Pt): Bounds2 => b
  ? { minX: Math.min(b.minX, p.x), minY: Math.min(b.minY, p.y), maxX: Math.max(b.maxX, p.x), maxY: Math.max(b.maxY, p.y) }
  : { minX: p.x, minY: p.y, maxX: p.x, maxY: p.y }

export function boundsOfItems(items: readonly MeasureItem[]): Bounds2 | null {
  let b: Bounds2 | null = null
  for (const i of items) for (const p of i.points) b = extend(b, toPlan(p))
  return b
}

/**
 * What the sheet frames. The whole storey, unless the measurements sit in a
 * corner of it: then that corner with room around it, or a 1 m door in a 200 m
 * hospital would print as a dot.
 */
export function planWindow(plan: Bounds2 | null, measures: Bounds2 | null): { window: Bounds2; cropped: boolean } {
  if (!measures) return { window: plan ?? { minX: 0, minY: 0, maxX: 1, maxY: 1 }, cropped: false }
  const w = measures.maxX - measures.minX
  const h = measures.maxY - measures.minY
  const pad = Math.max(4, Math.max(w, h) * 0.35)
  const near = { minX: measures.minX - pad, minY: measures.minY - pad, maxX: measures.maxX + pad, maxY: measures.maxY + pad }
  if (!plan) return { window: near, cropped: false }
  const size = (b: Bounds2): number => Math.max(b.maxX - b.minX, b.maxY - b.minY)
  // Up to about 25 m a whole storey still reads well on the page, and says where things are.
  if (size(plan) > Math.max(25, size(near) * 2)) return { window: near, cropped: true }
  return {
    window: {
      minX: Math.min(plan.minX, measures.minX) - 0.5, minY: Math.min(plan.minY, measures.minY) - 0.5,
      maxX: Math.max(plan.maxX, measures.maxX) + 0.5, maxY: Math.max(plan.maxY, measures.maxY) + 0.5,
    },
    cropped: false,
  }
}

/** The line a measurement draws on the plan, and where its label goes. */
export function planShape(item: MeasureItem): { points: Pt[]; closed: boolean; label: Pt; vertical: boolean } {
  const points = item.points.map(toPlan)
  const b = boundsOfItems([item])!
  // A clear height, a level: straight up and down, a spot on the plan.
  const vertical = item.points.length > 1 && Math.hypot(b.maxX - b.minX, b.maxY - b.minY) < 0.05
  const closed = item.kind === 'area'
  let label: Pt
  if (closed || item.kind === 'angle') label = { x: points.reduce((a, p) => a + p.x, 0) / points.length, y: points.reduce((a, p) => a + p.y, 0) / points.length }
  else if (points.length === 1 || vertical) label = points[0]
  else {
    let best = 1
    const len = (i: number): number => Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    for (let i = 2; i < points.length; i++) if (len(i) > len(best)) best = i
    label = { x: (points[best].x + points[best - 1].x) / 2, y: (points[best].y + points[best - 1].y) / 2 }
  }
  return { points, closed, label, vertical }
}

export const MEASURE_LAYER = 'MEASUREMENTS'

/** Measurements as a layer of a drawing, labels included. */
export function measureEntities(items: readonly MeasureItem[], labelOf: (item: MeasureItem) => string): { layer: Layer; entities: NewEntity[] } {
  const entities: NewEntity[] = []
  for (const item of items) {
    const s = planShape(item)
    if (s.points.length > 1 && !s.vertical) entities.push({ kind: 'polyline', layer: MEASURE_LAYER, color: null, points: s.points, closed: s.closed })
    const ticks = s.vertical ? [s.points[0]] : s.points
    for (const p of ticks) entities.push({ kind: 'circle', layer: MEASURE_LAYER, color: null, c: p, r: 0.05 })
    entities.push({ kind: 'text', layer: MEASURE_LAYER, color: null, at: { x: s.label.x + 0.08, y: s.label.y + 0.08 }, height: 0.18, rotation: 0, text: labelOf(item), align: 'left' })
  }
  // theme-allow-color: layer colour written into the drawing and the DXF, not UI chrome
  return { layer: { name: MEASURE_LAYER, color: '#ff5a5a', visible: true, locked: false }, entities }
}
