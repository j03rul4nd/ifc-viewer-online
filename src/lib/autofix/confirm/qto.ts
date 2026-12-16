// Computed Qto_*BaseQuantities confirm fixer (F4c, D-444): turns the qto
// probe (SI values from geometry) into ADD_QTO diffs written in PROJECT units.
// An element that already has a quantity set of that name is never touched.
import type { EditDiff } from '../../../types'
import { STEEL_DENSITY_KG_M3 } from '../../steel/takeoff'
import type { ConfirmFixer } from '../types'
import type { FixerBatch } from '../verify-loop'
import type { ProjectUnitFactors, QtoClass, QtoProbeElement, QtoProbeResult } from '../../../workers/probes/qto'

export const QTO_RULE = 'RULE_LOD_QUANTITY_MISSING'
export const QTO_METHOD = 'IFCVO computed from geometry'
/** Elements a free run would cover once billing opens (metadata only, D-444). */
export const QTO_FREE_LIMIT = 50

export interface QtoSelection {
  /** Elements to write (express ids from the probe). */
  ids: number[]
  /** kg/m³ used for NetWeight. */
  density: number
  /** Write NetWeight on steel elements. */
  weight: boolean
}

type Quantity = Extract<EditDiff, { type: 'ADD_QTO' }>['quantities'][number]

/** IFC4/4x3: Qto_<Class>BaseQuantities; IFC2x3: BaseQuantities. */
export function qtoNameFor(cls: QtoClass, schema: string | undefined): string {
  return /^IFC2X3/i.test(schema ?? '') ? 'BaseQuantities' : `Qto_${cls.slice(3)}BaseQuantities`
}

const STEEL_CLASSES: ReadonlySet<QtoClass> = new Set(['IfcBeam', 'IfcColumn', 'IfcMember', 'IfcPlate'])

/** SI quantities (m, m², m³, kg) computed for one element. */
export function siQuantities(el: QtoProbeElement, density: number, weight: boolean): Quantity[] {
  const q: Quantity[] = []
  const add = (name: string, kind: Quantity['kind'], value: number | null): void => {
    if (value !== null && Number.isFinite(value) && value > 0) q.push({ name, kind, value })
  }
  const withWeight = (): void => { if (weight && el.steel && density > 0) add('NetWeight', 'weight', el.volume * density) }
  switch (el.ifcClass) {
    case 'IfcWall': {
      add('Length', 'length', el.profileX)
      add('Width', 'length', el.profileY)
      add('Height', 'length', el.depth)
      add('NetSideArea', 'area', el.profileX !== null && el.depth !== null ? el.profileX * el.depth : null)
      add('NetVolume', 'volume', el.volume)
      break
    }
    case 'IfcSlab': {
      add('Depth', 'length', el.depth)
      add('NetArea', 'area', el.depth ? el.volume / el.depth : null)
      add('NetVolume', 'volume', el.volume)
      break
    }
    case 'IfcPlate': {
      add('Width', 'length', el.depth)
      add('NetVolume', 'volume', el.volume)
      withWeight()
      break
    }
    default: {
      add('Length', 'length', el.depth)
      add('CrossSectionArea', 'area', el.sectionArea ?? (el.depth ? el.volume / el.depth : null))
      add('OuterSurfaceArea', 'area', el.area)
      add('NetVolume', 'volume', el.volume)
      withWeight()
    }
  }
  return q
}

/** SI → project units: divide by the project unit's SI factor. */
export function toProjectUnits(q: Quantity[], units: ProjectUnitFactors): Quantity[] {
  const f: Record<Quantity['kind'], number> = { length: units.length, area: units.area, volume: units.volume, weight: units.mass }
  return q.map((x) => ({ ...x, value: x.value / (f[x.kind] || 1) }))
}

export function isSteelClass(cls: QtoClass): boolean { return STEEL_CLASSES.has(cls) }

export function planQtoFixes(probe: QtoProbeResult, sel: QtoSelection, generateGuid: () => string): FixerBatch[] {
  if (!probe.elements || !probe.units) return []
  const chosen = new Set(sel.ids)
  const diffs: EditDiff[] = []
  for (const el of probe.elements) {
    if (!chosen.has(el.expressId)) continue
    const qtoName = qtoNameFor(el.ifcClass, probe.schema)
    // Measured data is never overwritten, whatever set name it uses.
    if (el.existingQtos.length > 0) continue
    const quantities = toProjectUnits(siQuantities(el, sel.density, sel.weight), probe.units)
    if (quantities.length === 0) continue
    diffs.push({
      type: 'ADD_QTO', expressId: el.expressId, qtoName, method: QTO_METHOD, quantities,
      qtoGuid: generateGuid(), relGuid: generateGuid(),
    })
  }
  return diffs.length ? [{ ruleId: QTO_RULE, diffs }] : []
}

export const qtoFixer: ConfirmFixer<QtoProbeResult, QtoSelection> = {
  kind: 'qto',
  ruleIds: [QTO_RULE],
  paidCandidate: true,
  freeLimit: QTO_FREE_LIMIT,
  probeIds: (issues) => [...new Set(issues.filter((i) => i.ruleId === QTO_RULE && i.expressId > 0).map((i) => i.expressId))],
  planConfirmed: (probe, selection, ctx) => planQtoFixes(probe, selection, ctx.generateGuid),
}

export const QTO_CONFIRM_FIXERS: readonly ConfirmFixer[] = [qtoFixer as ConfirmFixer]

export const DEFAULT_QTO_DENSITY = STEEL_DENSITY_KG_M3

export interface QtoClassSummary {
  ifcClass: QtoClass
  count: number
  /** First element of the class, as an example (SI). */
  sample: { name: string; length: number | null; volume: number; weight: number | null }
  totalVolume: number
  /** kg; null when no element of the class gets a weight. */
  totalWeight: number | null
}

/** Preview rows: elements that will be written, grouped by class, in SI. */
export function summariseQto(probe: QtoProbeResult, sel: Pick<QtoSelection, 'density' | 'weight'>): QtoClassSummary[] {
  const rows = new Map<QtoClass, QtoClassSummary>()
  for (const el of probe.elements ?? []) {
    if (el.existingQtos.length > 0) continue
    const w = sel.weight && el.steel && sel.density > 0 && isSteelClass(el.ifcClass) ? el.volume * sel.density : null
    let row = rows.get(el.ifcClass)
    if (!row) {
      row = {
        ifcClass: el.ifcClass, count: 0, totalVolume: 0, totalWeight: null,
        sample: { name: el.name, length: el.ifcClass === 'IfcWall' ? el.profileX : el.depth, volume: el.volume, weight: w },
      }
      rows.set(el.ifcClass, row)
    }
    row.count++
    row.totalVolume += el.volume
    if (w !== null) row.totalWeight = (row.totalWeight ?? 0) + w
  }
  return [...rows.values()]
}

/** Ids the preview selects by default: every element without a quantity set. */
export function writableQtoIds(probe: QtoProbeResult): number[] {
  return (probe.elements ?? []).filter((e) => e.existingQtos.length === 0).map((e) => e.expressId)
}
