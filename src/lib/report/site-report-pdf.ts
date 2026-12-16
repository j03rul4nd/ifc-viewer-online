// ─── site-report-pdf ──────────────────────────────────────────────────────────
// The site report (ifcvo.site-report/1) as an A4 PDF, composed on canvases
// like solar-report and packed by pdf-writer. Every figure carries its source
// and a label badge; simulated sections go on their own page headed
// "Simulated scenario" and never use the official style. A text layer makes
// the pages searchable. The canvas factory is injectable so it runs in tests.

import { buildImagePdf, type PdfPage, type PdfTextRun } from './pdf-writer'
import { type ReportRow, type SiteReport, type SectionId } from '../site-report/model'
import type { Provenance, ProvenanceLabel } from '../geo/elevation/types'

const PW = 1654
const PH = 2339
const M = 130
const CW = PW - 2 * M
const FONT = 'Inter, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif'
const C = { ink: '#16181d', dim: '#4b5260', faint: '#8a909c', line: '#d9dce3', soft: '#f2f3f6', accent: '#e8902a' }
/** Label colours. `simulated` is hatched purple: never the official green. */
export const LABEL_COLOUR: Record<ProvenanceLabel, string> = { official: '#2f7d55', observed: '#3a6fc4', 'dem-derived': '#b7791f', simulated: '#7b4fb8' }

export interface CanvasLike {
  width: number
  height: number
  getContext(id: '2d'): CanvasRenderingContext2D | null
  toBlob(cb: (b: Blob | null) => void, type?: string, q?: number): void
}

export interface SiteReportPdfInput {
  report: SiteReport
  locale: string
  /** Translate a `siteReport.*` key (geo namespace). */
  t: (key: string, vars?: Record<string, unknown>) => string
  /** The 3D view at export time (data URL), optional. */
  viewImage?: string | null
  makeCanvas?: (w: number, h: number) => CanvasLike
  loadImage?: (src: string) => Promise<CanvasImageSource & { width: number; height: number }>
}

function defaultCanvas(w: number, h: number): CanvasLike {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return c
}

class Doc {
  pages: Array<{ c: CanvasLike; text: PdfTextRun[] }> = []
  ctx!: CanvasRenderingContext2D
  y = 0
  constructor(private mk: (w: number, h: number) => CanvasLike, private footer: string) { this.newPage() }
  private get runs(): PdfTextRun[] { return this.pages[this.pages.length - 1].text }

  newPage(): void {
    const c = this.mk(PW, PH)
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, PW, PH)
    this.pages.push({ c, text: [] })
    this.ctx = ctx
    this.y = M
  }
  need(h: number): void { if (this.y + h > PH - M - 40) this.newPage() }
  text(s: string, x: number, y: number, size: number, color = C.ink, weight = 400, align: CanvasTextAlign = 'left'): void {
    this.ctx.font = `${weight} ${size}px ${FONT}`
    this.ctx.fillStyle = color
    this.ctx.textAlign = align
    this.ctx.textBaseline = 'alphabetic'
    this.ctx.fillText(s, x, y)
    const w = this.ctx.measureText(s).width || s.length * size * 0.5
    const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x
    if (s.trim()) this.runs.push({ s, x: left, y: y - size, size, width: w })
  }
  para(s: string, size = 24, color = C.dim): void {
    this.ctx.font = `400 ${size}px ${FONT}`
    const words = /\s/.test(s) ? s.split(/(\s+)/) : Array.from(s)
    let line = ''
    const lines: string[] = []
    for (const w of words) {
      const test = line + w
      if (this.ctx.measureText(test).width > CW && line.trim()) { lines.push(line.trimEnd()); line = w.trimStart() } else line = test
    }
    if (line.trim()) lines.push(line.trimEnd())
    for (const l of lines) { this.need(size * 1.45); this.text(l, M, this.y + size, size, color); this.y += size * 1.45 }
  }
  h1(s: string): void {
    this.need(140)
    this.text(s, M, this.y + 56, 56, C.ink, 700)
    this.y += 80
    this.ctx.fillStyle = C.accent
    this.ctx.fillRect(M, this.y, 90, 8)
    this.y += 50
  }
  h2(s: string): void { this.need(110); this.y += 14; this.text(s.toUpperCase(), M, this.y + 26, 26, C.faint, 600); this.y += 52 }
  badge(label: ProvenanceLabel, text: string, x: number, y: number): number {
    this.ctx.font = `700 20px ${FONT}`
    const w = (this.ctx.measureText(text.toUpperCase()).width || text.length * 11) + 28
    const col = LABEL_COLOUR[label]
    if (label === 'simulated') {
      this.ctx.strokeStyle = col
      this.ctx.lineWidth = 3
      this.ctx.setLineDash?.([8, 6])
      this.ctx.strokeRect(x, y, w, 34)
      this.ctx.setLineDash?.([])
      this.text(text.toUpperCase(), x + 14, y + 25, 20, col, 700)
    } else {
      this.ctx.fillStyle = col
      this.ctx.fillRect(x, y, w, 34)
      this.text(text.toUpperCase(), x + 14, y + 25, 20, '#ffffff', 700)
    }
    return w
  }
  table(head: string[], rows: string[][], widths: number[], size = 22): void {
    const rowH = size * 1.75
    const total = widths.reduce((a, b) => a + b, 0)
    const xs: number[] = []
    let x = M
    for (const w of widths) { xs.push(x); x += (w / total) * CW }
    const drawHead = (): void => {
      this.need(rowH * 2)
      head.forEach((h, i) => this.text(h, xs[i], this.y + size, size - 2, C.faint, 600))
      this.y += rowH
      this.ctx.fillStyle = C.ink
      this.ctx.fillRect(M, this.y - 10, CW, 2)
    }
    drawHead()
    for (const r of rows) {
      if (this.y + rowH > PH - M - 40) { this.newPage(); drawHead() }
      r.forEach((cell, i) => this.text(cell, xs[i], this.y + size, size, i === 0 ? C.ink : C.dim, i === 0 ? 600 : 400))
      this.ctx.fillStyle = C.line
      this.ctx.fillRect(M, this.y + rowH - 10, CW, 1.2)
      this.y += rowH
    }
    this.y += 20
  }
  block(h: number): { x: number; y: number } { this.need(h); const at = { x: M, y: this.y }; this.y += h; return at }
  finish(): void {
    this.pages.forEach(({ c }, i) => {
      const ctx = c.getContext('2d')!
      ctx.font = `400 20px ${FONT}`
      ctx.fillStyle = C.faint
      ctx.textAlign = 'left'
      ctx.fillText(this.footer, M, PH - M / 2)
      ctx.textAlign = 'right'
      ctx.fillText(`${i + 1} / ${this.pages.length}`, PW - M, PH - M / 2)
    })
  }
}

export async function composeSiteReport(inp: SiteReportPdfInput): Promise<Blob> {
  const { report: r, t } = inp
  const nf = (v: number, d = 2): string => v.toLocaleString(inp.locale, { maximumFractionDigits: d })
  const unit = (u: string): string => (u === 'm2' ? 'm²' : u === 'm3' ? 'm³' : u === 'deg' ? '°' : u === 'kWh/m2/yr' ? 'kWh/m²·a' : u === 'h/yr' ? 'h/a' : u)
  const fmt = (row: ReportRow): string =>
    row.value === null ? t('siteReport.noValue') : typeof row.value === 'boolean' ? (row.value ? t('siteReport.yes') : t('siteReport.no'))
      : typeof row.value === 'number' ? `${nf(row.value)}${row.unit && row.unit !== 'count' && row.unit !== '' ? (row.unit === 'deg' || row.unit === '%' ? unit(row.unit) : ` ${unit(row.unit)}`) : ''}`
        : row.metric === 'dem_surface' ? t(`siteReport.surface.${row.value}`, { defaultValue: String(row.value) }) : String(row.value)
  const metric = (m: string): string => {
    const per = /^(T10|T100|T500|MarinaT100)_(.+)$/.exec(m)
    if (per) return `${per[1] === 'MarinaT100' ? 'T100 (marina)' : per[1]} · ${t(`siteReport.m.${per[2]}`, { defaultValue: per[2] })}`
    const asp = /^aspect_([A-Z]+)_area$/.exec(m)
    if (asp) return t('siteReport.m.aspect_area', { dir: t(`siteReport.compass.${asp[1]}`) })
    return t(`siteReport.m.${m}`, { defaultValue: m })
  }
  const text = (s: string): string => localizeText(s, t)
  const reason = (x: string): string => t(`siteReport.reason.${x}`, { defaultValue: x })
  const labelText = (l: ProvenanceLabel): string => t(`siteReport.label.${l}`)
  const doc = new Doc(inp.makeCanvas ?? defaultCanvas, `${t('siteReport.title')} · ${r.meta.model.name} · ifcvieweronline.eu`)

  const provLine = (p: Provenance): void => {
    doc.need(60)
    const w = doc.badge(p.label, labelText(p.label), M, doc.y)
    const stub = p.sourceDate === '—'
    doc.text(stub ? text(p.sourceLabel) : `${text(p.sourceLabel)} · ${p.resolutionM ? `${nf(p.resolutionM, 1)} m · ` : ''}EPSG:${p.crs} · ${p.verticalDatum} · ${p.sourceDate}`, M + w + 16, doc.y + 26, 21, C.dim)
    doc.y += 46
    doc.para(`${t('siteReport.method')}: ${text(p.method)}`, 20, C.faint)
    if (p.limitations.length) doc.para(`${t('siteReport.limitations')}: ${p.limitations.map(text).join('; ')}`, 20, C.faint)
    doc.y += 10
  }
  const rowsTable = (rows: ReportRow[]): void => {
    if (!rows.length) return
    doc.table([t('siteReport.metric'), t('siteReport.value'), t('siteReport.source')],
      rows.map((row) => [metric(row.metric), fmt(row), `${r.sources[row.prov].sourceLabel} (${labelText(r.sources[row.prov].label)})`]), [5, 3, 5])
  }
  const sectionStatus = (id: SectionId): void => {
    const s = r.sections[id]
    if (s.status !== 'ok') doc.para(`${t(`siteReport.status.${s.status}`)}${s.reason ? ` (${reason(s.reason)})` : ''}`, 24, C.dim)
  }

  // Cover.
  doc.y = M + 40
  doc.text(t('siteReport.kicker').toUpperCase(), M, doc.y, 26, C.accent, 700)
  doc.y += 70
  doc.text(t('siteReport.title'), M, doc.y + 70, 80, C.ink, 700)
  doc.y += 120
  doc.para(r.meta.model.name, 32, C.dim)
  doc.table([t('siteReport.field'), t('siteReport.value')], [
    [t('siteReport.location'), `${r.meta.model.georef.lat.toFixed(5)}, ${r.meta.model.georef.lon.toFixed(5)}`],
    [t('siteReport.siteGuid'), r.meta.model.siteGuid ?? '—'],
    [t('siteReport.footprint'), `${nf(r.footprint.areaM2, 1)} m² · ${t(`siteReport.fpMethod.${r.footprint.method}`)}`],
    ...(r.footprint.method === 'aabb' || r.footprint.reason ? [[t('siteReport.footprintNote'), r.footprint.reason ? text(r.footprint.reason) : text("Footprint from the model's bounding box")] as [string, string]] : []),
    [t('siteReport.date'), new Date(r.meta.createdAt).toLocaleString(inp.locale)],
    [t('siteReport.platform'), r.meta.inputs.platformZ === null ? t('siteReport.balanced') : `${nf(r.meta.inputs.platformZ)} m`],
    [t('siteReport.profileLine'), `${nf(r.meta.inputs.profileBearingDeg, 0)}° · ${nf(r.meta.inputs.profileLengthM, 0)} m`],
  ], [4, 6])
  if (inp.viewImage && inp.loadImage) {
    try {
      const img = await inp.loadImage(inp.viewImage)
      const s = Math.min(CW / img.width, 900 / img.height)
      const at = doc.block(img.height * s + 20)
      doc.ctx.drawImage(img, at.x + (CW - img.width * s) / 2, at.y, img.width * s, img.height * s)
    } catch { /* an image that will not decode is left out */ }
  }
  doc.h2(t('siteReport.demCard'))
  provLine(r.sources[r.sections.terrain.prov])

  // Terrain.
  doc.newPage()
  doc.h1(t('siteReport.sec.terrain'))
  sectionStatus('terrain')
  const tr = r.sections.terrain
  if (tr.status === 'ok') {
    const seen = new Set<number>()
    for (const row of tr.rows) if (!seen.has(row.prov)) { seen.add(row.prov); provLine(r.sources[row.prov]) }
    rowsTable(tr.rows)
    const samples = tr.profile?.samples ?? []
    if (samples.length > 1) {
      doc.h2(t('siteReport.profileChart'))
      const at = doc.block(420)
      const zs = samples.map((s) => s[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), d1 = samples[samples.length - 1][0] || 1
      const span = Math.max(1, z1 - z0)
      const X = (d: number): number => at.x + 80 + (d / d1) * (CW - 100)
      const Y = (z: number): number => at.y + 340 - ((z - z0) / span) * 300
      doc.ctx.strokeStyle = C.line; doc.ctx.lineWidth = 2; doc.ctx.strokeRect(at.x + 80, at.y + 20, CW - 100, 340)
      doc.ctx.strokeStyle = LABEL_COLOUR['dem-derived']; doc.ctx.lineWidth = 4
      doc.ctx.beginPath()
      samples.forEach(([d, z], i) => (i ? doc.ctx.lineTo(X(d), Y(z)) : doc.ctx.moveTo(X(d), Y(z))))
      doc.ctx.stroke()
      if (r.meta.inputs.platformZ !== null) {
        const pz = r.meta.inputs.platformZ
        if (pz >= z0 && pz <= z1) { doc.ctx.strokeStyle = C.accent; doc.ctx.lineWidth = 2; doc.ctx.beginPath(); doc.ctx.moveTo(X(0), Y(pz)); doc.ctx.lineTo(X(d1), Y(pz)); doc.ctx.stroke() }
      }
      doc.text(`${nf(z1, 1)} m`, at.x + 70, at.y + 46, 20, C.dim, 400, 'right')
      doc.text(`${nf(z0, 1)} m`, at.x + 70, at.y + 356, 20, C.dim, 400, 'right')
      doc.text(`${nf(d1, 0)} m`, at.x + CW - 20, at.y + 395, 20, C.dim, 400, 'right')
    }
  }

  // Official flood.
  doc.newPage()
  doc.h1(t('siteReport.sec.floodOfficial'))
  sectionStatus('floodOfficial')
  const fo = r.sections.floodOfficial
  const fseen = new Set<number>([fo.prov])
  provLine(r.sources[fo.prov])
  for (const row of fo.rows) if (!fseen.has(row.prov)) { fseen.add(row.prov); provLine(r.sources[row.prov]) }
  rowsTable(fo.rows)

  // Solar.
  doc.newPage()
  doc.h1(t('siteReport.sec.solar'))
  sectionStatus('solar')
  const so = r.sections.solar
  if (so.status === 'ok') {
    provLine(r.sources[so.prov])
    rowsTable(so.rows)
    const el = so.horizon?.elevDeg ?? []
    if (el.length) {
      doc.h2(t('siteReport.horizonChart'))
      const at = doc.block(360)
      const mx = Math.max(5, ...el)
      const X = (i: number): number => at.x + (i / el.length) * CW
      const Y = (e: number): number => at.y + 300 - (Math.max(0, e) / mx) * 280
      doc.ctx.fillStyle = '#c9cdd6'
      doc.ctx.beginPath(); doc.ctx.moveTo(X(0), Y(0))
      el.forEach((e, i) => doc.ctx.lineTo(X(i), Y(e)))
      doc.ctx.lineTo(X(el.length), Y(0)); doc.ctx.closePath(); doc.ctx.fill()
      ;['N', 'E', 'S', 'W'].forEach((k, i) => doc.text(k, at.x + (i / 4) * CW, at.y + 340, 22, C.dim))
      doc.text(`${nf(mx, 1)}°`, at.x + CW, at.y + 30, 20, C.dim, 400, 'right')
    }
  }

  // Sun per roof.
  doc.newPage()
  doc.h1(t('siteReport.sec.solarRoofs'))
  sectionStatus('solarRoofs')
  const sr = r.sections.solarRoofs
  if (sr.status === 'ok') {
    provLine(r.sources[sr.prov])
    doc.para(t('siteReport.roofsIntro'), 22)
    const byGuid = new Map<string, Map<string, ReportRow>>()
    for (const row of sr.rows) {
      const g = row.guid ?? '-'
      if (!byGuid.has(g)) byGuid.set(g, new Map())
      byGuid.get(g)!.set(row.metric, row)
    }
    const v = (m: Map<string, ReportRow>, k: string, d = 0): string => { const x = m.get(k)?.value; return typeof x === 'number' ? nf(x, d) : '—' }
    doc.table(
      [t('siteReport.roofCol.roof'), t('siteReport.roofCol.area'), t('siteReport.roofCol.orientation'), t('siteReport.roofCol.hoursOpen'), t('siteReport.roofCol.hoursTerrain'), t('siteReport.roofCol.kwhOpen'), t('siteReport.roofCol.kwhTerrain')],
      [...byGuid].map(([g, m]) => [g, `${v(m, 'roof_area', 1)} m²`, `${v(m, 'roof_tilt')}° / ${v(m, 'roof_azimuth')}°`, v(m, 'roof_sun_hours_open'), v(m, 'roof_sun_hours_terrain'), v(m, 'roof_irradiation_open'), v(m, 'roof_irradiation_terrain')]),
      [4.2, 1.6, 1.8, 1.4, 1.8, 1.8, 2.4], 18,
    )
  }

  // Simulated scenarios: own page, own style.
  doc.newPage()
  doc.h1(t('siteReport.simulatedTitle'))
  doc.para(t('siteReport.simulatedIntro'), 24)
  for (const id of ['floodSimulated', 'hazardSimulated'] as const) {
    doc.h2(t(`siteReport.sec.${id}`))
    provLine(r.sources[r.sections[id].prov])
    sectionStatus(id)
    rowsTable(r.sections[id].rows)
  }

  // Sources.
  doc.newPage()
  doc.h1(t('siteReport.sourcesTitle'))
  for (const p of r.sources) {
    if (p.sourceLabel === '—') continue
    provLine(p)
    doc.para(`${p.attribution} · ${p.licence} · ${t('siteReport.retrieved')} ${p.retrievedAt}`, 20, C.faint)
    doc.y += 8
  }
  doc.finish()

  const pages: PdfPage[] = []
  for (const { c, text } of doc.pages) {
    const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('jpeg'))), 'image/jpeg', 0.88))
    pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: c.width, height: c.height, text })
  }
  const bytes = buildImagePdf(pages, { title: `${t('siteReport.title')} — ${r.meta.model.name}`, subject: r.schema, author: 'IFC Viewer Online' })
  return new Blob([bytes], { type: 'application/pdf' })
}

/** Provenance text in the report's language: numbers become {{n0}}… and the template is looked up by slug. */
export function textKey(s: string): { key: string; vars: Record<string, string> } {
  const vars: Record<string, string> = {}
  let i = 0
  const tpl = s.replace(/\d+(?:[.,]\d+)?/g, (m) => { vars[`n${i}`] = m; return `{{n${i++}}}` })
  const slug = tpl.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60)
  return { key: `siteReport.txt.${slug}`, vars }
}

export function localizeText(s: string, t: (key: string, vars?: Record<string, unknown>) => string): string {
  const { key, vars } = textKey(s)
  return t(key, { ...vars, defaultValue: s, interpolation: { escapeValue: false } })
}
