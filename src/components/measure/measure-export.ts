// ─── measure-export ───────────────────────────────────────────────────────────
// The files a list of measurements turns into. Everything heavy is loaded when
// asked for, the model is read in slices with the page still alive, and a part
// that fails (a plan, the picture) is left out of the report, not the report.

import type { TFunction } from 'i18next'
import type { ViewerAPI } from '../../lib/viewer'
import type { MeasureItem, MeasureSettings } from '../../lib/measure/measure-types'
import type { NewEntity, Layer } from '../../lib/drawing/types'
import { withTimeout } from '../../lib/measure/async'
import { summarize } from '../../lib/measure/summary'
import { formatArea, formatItemValue, formatLength, formatVolume } from '../../lib/measure/measure-math'
import { CUT_HEIGHT, groupByStorey, measureEntities, type PlanGroup } from '../../lib/measure/plan-sheet'
import type { CompanyBrand } from '../../lib/brand/company-brand'
import { anchorsLine } from './anchors'
import { formatRequirement } from './MeasureRules'
import { detailLine, statusOf, tableHeader, tableRow, textTable, toCsv } from './measure-table'

export type ExportKind = 'report' | 'xlsx' | 'csv' | 'dxf' | 'drawing'

export interface ExportContext {
  api: ViewerAPI
  items: readonly MeasureItem[]
  settings: MeasureSettings
  models: readonly string[]
  nameOf(i: MeasureItem): string
  t: TFunction<'measurement'>
  signal: AbortSignal
  onProgress(fraction: number): void
  /** Already checked against the plan: null prints the standard report. */
  brand?: CompanyBrand | null
}

interface CutGroup extends PlanGroup { cut: { layers: Layer[]; entities: NewEntity[] } | null }

const shown = (items: readonly MeasureItem[]): MeasureItem[] => {
  const v = items.filter((i) => i.visible)
  return v.length ? v : [...items]
}

const aborted = (signal: AbortSignal): void => { if (signal.aborted) throw new DOMException('aborted', 'AbortError') }

/** The storeys the measurements are on, cut at 1.2 m. Null cuts when the model gives nothing. */
async function cutStoreys(c: ExportContext, items: readonly MeasureItem[]): Promise<CutGroup[]> {
  const levels = await withTimeout(c.api.getStoreyLevels(), 15_000, [])
  aborted(c.signal)
  const groups = groupByStorey(items, levels)
  if (!groups.length) return []
  let cuts: [string, Float32Array][][] = []
  try {
    const { SKIP_CATEGORIES } = await import('../../lib/drawing/plan-cut')
    cuts = await c.api.cutFloorPlans(groups.map((g) => g.y + CUT_HEIGHT), {
      skip: SKIP_CATEGORIES, signal: c.signal, onProgress: (f) => c.onProgress(f * 0.8),
    })
  } catch (err) {
    aborted(c.signal)
    console.debug('[measure] plans skipped:', err)
  }
  const { runDrawingJob } = await import('../../lib/drawing/run-job')
  const out: CutGroup[] = []
  for (let i = 0; i < groups.length; i++) {
    aborted(c.signal)
    const cut = cuts[i]
    let drawn: CutGroup['cut'] = null
    if (cut?.length) {
      drawn = await withTimeout<CutGroup['cut']>(runDrawingJob<NonNullable<CutGroup['cut']>>({ kind: 'assemble', cut, poche: true }), 45_000, null)
    }
    out.push({ ...groups[i], cut: drawn?.entities.length ? drawn : null })
    c.onProgress(0.8 + (0.12 * (i + 1)) / groups.length)
  }
  return out
}

const planTitle = (g: PlanGroup, c: ExportContext): string => g.name ?? c.t('report.planAt', { height: formatLength(g.y, c.settings) })

async function report(c: ExportContext): Promise<Blob> {
  const { t, settings: s } = c
  const items = shown(c.items)
  // The picture first: it is the view on screen now, not after a minute of work.
  const png = (() => { try { return c.api.takeSnapshot(1) } catch { return '' } })()
  const [{ buildMeasureReport }, { canvasTextRasterizer, logoToJpeg, pngDataUrlToJpeg }] = await Promise.all([
    import('../../lib/measure/report-pdf'), import('../../lib/site/pdf-text-raster'),
  ])
  const view = png ? await pngDataUrlToJpeg(png).catch(() => null) : null
  const logo = c.brand?.logo ? await logoToJpeg(c.brand.logo).catch(() => null) : null
  const groups = await cutStoreys(c, items)
  const sum = summarize(items)
  const checked = sum.checks.pass + sum.checks.fail
  const totals = [
    { label: t('report.count'), value: String(sum.count) },
    ...(sum.length.count ? [{ label: t('totals.length'), value: formatLength(sum.length.total, s) }] : []),
    ...(sum.area.count ? [{ label: t('totals.area'), value: formatArea(sum.area.total, s) }] : []),
    ...(sum.volume.count ? [{ label: t('totals.volume'), value: formatVolume(sum.volume.total, s) }] : []),
    ...(checked ? [{ label: t('totals.checks'), value: t('totals.checksValue', { pass: sum.checks.pass, count: checked }), tone: sum.checks.fail ? 'bad' as const : 'ok' as const }] : []),
  ]
  const bytes = buildMeasureReport({
    labels: {
      title: t('report.title'), models: '', date: '', name: t('export.name'), value: t('export.value'), check: t('export.requirement'), note: t('export.note'),
      pass: t('rules.status.pass'), fail: t('rules.status.fail'), plan: '', scale: t('report.scale'), detailView: t('report.detailView'), noPlan: t('report.noPlan'),
      page: (n, total) => t('report.page', { n, total }),
    },
    models: c.models,
    date: new Date().toLocaleDateString(s.locale, { day: 'numeric', month: 'long', year: 'numeric' }),
    totals,
    rows: items.map((item) => ({
      item, name: c.nameOf(item), value: formatItemValue(item, s), detail: detailLine(item, s, t), on: anchorsLine(item, t, s) ?? '',
      note: item.note ?? '', requirement: item.requirement ? formatRequirement(item.requirement, item, s) : '', status: statusOf(item),
    })),
    view,
    plans: groups.map((g) => ({ title: planTitle(g, c), items: g.items, entities: g.cut?.entities ?? null })),
    rasterize: canvasTextRasterizer(),
    brand: c.brand ? { name: c.brand.name, logo, accent: c.brand.accent, footer: c.brand.footer } : null,
    madeWith: { text: t('report.madeWith'), url: 'https://www.ifcvieweronline.eu/?utm_source=measure_report&utm_medium=pdf' },
  })
  c.onProgress(1)
  return new Blob([bytes as BlobPart], { type: 'application/pdf' })
}

async function xlsx(c: ExportContext): Promise<Blob> {
  const { t, settings: s } = c
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.created = new Date()
  const ws = wb.addWorksheet(t('panel.title').slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] })
  const header = tableHeader(t)
  ws.addRow(header).font = { bold: true }
  for (const it of c.items) {
    const cells = tableRow(it, c.nameOf(it), s, t)
    const row = ws.addRow(cells.map((x) => x.v))
    cells.forEach((x, i) => { if (typeof x.v === 'number') row.getCell(i + 1).numFmt = x.d ? `0.${'0'.repeat(x.d)}` : '0' })
  }
  header.forEach((h, i) => { ws.getColumn(i + 1).width = i === 0 || i === 11 || i === 12 ? 28 : Math.max(10, Math.min(22, h.length + 2)) })
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: header.length } }
  const buffer = await wb.xlsx.writeBuffer()
  return new Blob([buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/** The storey with most measurements, as a drawing with the measurements on their own layer. */
async function drawings(c: ExportContext): Promise<{ name: string; y: number; layers: Layer[]; entities: NewEntity[] }[]> {
  const groups = await cutStoreys(c, shown(c.items))
  return groups.map((g) => {
    const m = measureEntities(g.items, (i) => `${c.nameOf(i)}: ${formatItemValue(i, c.settings)}`)
    return { name: planTitle(g, c), y: g.y, layers: [...(g.cut?.layers ?? []), m.layer], entities: [...(g.cut?.entities ?? []), ...m.entities] }
  })
}

const safe = (s: string): string => s.replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').trim().slice(0, 60) || 'plan'

/** Make the file(s). `drawing` opens the plans in the drawings pane and returns nothing to save. */
export async function runExport(kind: ExportKind, c: ExportContext): Promise<{ blob: Blob; name: string }[]> {
  const stamp = new Date().toISOString().slice(0, 16).replace(/\D/g, '')
  const base = `${c.t('export.filename')}-${stamp}`
  switch (kind) {
    case 'report': return [{ blob: await report(c), name: `${base}.pdf` }]
    case 'xlsx': return [{ blob: await xlsx(c), name: `${base}.xlsx` }]
    case 'csv': return [{ blob: new Blob([toCsv(textTable(c.items, c.nameOf, c.settings, c.t), c.settings.locale)], { type: 'text/csv;charset=utf-8' }), name: `${base}.csv` }]
    case 'dxf': {
      const { drawingToDxf } = await import('../../lib/drawing/export')
      const list = await drawings(c)
      return list.map((d) => ({
        blob: new Blob([drawingToDxf({ layers: d.layers, entities: d.entities.map((e, id) => ({ ...e, id })) as never, metresPerUnit: 1 })], { type: 'application/dxf' }),
        name: `${base}-${safe(d.name)}.dxf`,
      }))
    }
    case 'drawing': {
      const [{ useDrawingStore }, { IDENTITY }] = await Promise.all([import('../../stores/drawingStore'), import('../../lib/drawing/types')])
      const list = await drawings(c)
      const store = useDrawingStore.getState()
      const ids = list.map((d) => store.addDrawing({ name: d.name, source: 'plan', layers: d.layers, entities: d.entities, metresPerUnit: 1, placement: IDENTITY, elevation: Math.round(d.y * 1000) / 1000 }))
      // One storey on screen at a time: they lie on top of each other.
      ids.forEach((id, i) => { if (i > 0) store.patch(id, { visible: false }) })
      if (ids.length) store.setActive(ids[0])
      if (list.length) store.setPanelOpen(true)
      return []
    }
  }
}
