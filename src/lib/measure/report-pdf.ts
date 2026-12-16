// ─── report-pdf ───────────────────────────────────────────────────────────────
// The measurement report, A4: what was measured and what it adds up to, the
// view of the model as it was on screen, the table (with notes and checks), and
// one floor plan per storey with the measurements drawn to a standard scale.
//
// Pure: strings, pictures and cuts come in, bytes come out. A part that could
// not be made (no picture, a storey that would not cut) is left out and SAID,
// never a reason to lose the rest.

import type { Bounds2, NewEntity, Pt } from '../drawing/types'
import { MARGIN as M, PAGE_W, PdfDoc, textWidth, wrapText, type PdfImage, type TextRasterizer } from '../site/pdf-doc'
import type { MeasureItem, MeasureKind } from './measure-types'
import { boundsOfItems, planShape, planWindow } from './plan-sheet'

export interface ReportRow {
  item: MeasureItem
  name: string
  /** The value as the panel shows it. */
  value: string
  /** ΔX/ΔY/ΔZ, perimeter, coordinates… one short line. */
  detail: string
  /** What it stands on. */
  on: string
  note: string
  requirement: string
  status: 'pass' | 'fail' | null
}

export interface ReportPlan {
  title: string
  items: readonly MeasureItem[]
  /** The cut, or null when it could not be made. */
  entities: readonly NewEntity[] | null
}

export interface ReportLabels {
  title: string; models: string; date: string
  name: string; value: string; check: string; note: string
  pass: string; fail: string
  plan: string; scale: string; detailView: string; noPlan: string
  page(n: number, total: number): string
}

export interface ReportInput {
  labels: ReportLabels
  models: readonly string[]
  date: string
  /** Headline figures: label and value, already formatted. */
  totals: readonly { label: string; value: string; tone?: 'ok' | 'bad' }[]
  rows: readonly ReportRow[]
  view?: PdfImage | null
  plans: readonly ReportPlan[]
  rasterize?: TextRasterizer
  /** The company's own report (paid plan): its logo, name, colour and footer. */
  brand?: { name: string; logo?: PdfImage | null; accent?: string; footer?: string } | null
  /** Who made the file, at the foot of every page. Left out of a branded report. */
  madeWith?: { text: string; url: string }
}

const INK = '0.09 0.11 0.13'
const DIM = '0.42 0.45 0.49'
const RULE = '0.86 0.87 0.89'
const ACCENT = '0.04 0.49 0.48'
const OK = '0.09 0.49 0.29'
const BAD = '0.78 0.15 0.15'
/** The overlay's colours, darkened to read on white paper. */
const KIND_INK: Record<MeasureKind, string> = {
  distance: '0.72 0.38 0.02', path: '0.72 0.38 0.02', area: '0.05 0.5 0.28', angle: '0.78 0.16 0.36', point: '0.48 0.34 0.12', dimension: '0.03 0.45 0.45',
}
const SCALES = [10, 20, 25, 50, 75, 100, 125, 200, 250, 500, 1000, 1250, 2000, 2500, 5000, 10000]
/** `#rrggbb` as PDF colour numbers; null for anything else. */
const hexRgb = (hex?: string): string | null =>
  hex && /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ') : null
/** Points per metre at 1:1. */
const PT_PER_M = (1000 * 72) / 25.4

const fit = (s: string, size: number, width: number, bold = false): string => {
  if (textWidth(s, size, bold) <= width) return s
  let out = s
  while (out.length > 1 && textWidth(`${out}...`, size, bold) > width) out = out.slice(0, -1)
  return `${out.trimEnd()}...`
}

export function buildMeasureReport(input: ReportInput): Uint8Array {
  const { labels: L, brand } = input
  const accent = hexRgb(brand?.accent) ?? ACCENT
  const doc = new PdfDoc(input.rasterize)
  const W = PAGE_W - 2 * M
  const right = (s: string, x: number, size: number, bold = false, rgb = INK): void => doc.text(s, x - textWidth(s, size, bold), size, bold, rgb)

  // ── Heading ────────────────────────────────────────────────────────────────
  if (brand?.logo && brand.logo.width > 0 && brand.logo.height > 0) {
    // Top right, beside the title: the place a letterhead keeps its logo.
    const k = Math.min(130 / brand.logo.width, 34 / brand.logo.height)
    const w = brand.logo.width * k
    doc.image(brand.logo, PAGE_W - M - w, doc.y - 24, w, brand.logo.height * k)
  } else if (brand?.name) {
    doc.y -= 8
    right(fit(brand.name, 11, W * 0.45, true), PAGE_W - M, 11, true)
    doc.y += 8
  }
  doc.fillRect(M, doc.y - 2, 28, 3, accent)
  doc.y -= 26
  doc.text(fit(L.title, 20, W - (brand ? 150 : 0), true), M, 20, true, INK)
  if (brand) doc.y -= 15
  right(input.date, PAGE_W - M, 9, false, DIM)
  if (!brand) doc.y -= 15
  const models = input.models.length > 4 ? [...input.models.slice(0, 4), `+${input.models.length - 4}`] : input.models
  for (const line of wrapText(models.join(' · '), 9, W).slice(0, 3)) { doc.text(line, M, 9, false, DIM); doc.y -= 12 }
  doc.y -= 6

  // ── Headline figures ───────────────────────────────────────────────────────
  if (input.totals.length) {
    const w = W / input.totals.length
    doc.hline(doc.y, M, PAGE_W - M, RULE)
    input.totals.forEach((f, i) => {
      const x = M + i * w
      const top = doc.y
      doc.y = top - 15
      doc.text(fit(f.label, 8, w - 8), x, 8, false, DIM)
      doc.y = top - 33
      doc.text(fit(f.value, 14, w - 8, true), x, 14, true, f.tone === 'ok' ? OK : f.tone === 'bad' ? BAD : INK)
      doc.y = top
    })
    doc.y -= 44
    doc.hline(doc.y, M, PAGE_W - M, RULE)
    doc.y -= 14
  }

  // ── The model as it was on screen ──────────────────────────────────────────
  if (input.view && input.view.width > 0 && input.view.height > 0) {
    const k = Math.min(W / input.view.width, 290 / input.view.height)
    const w = input.view.width * k
    const h = input.view.height * k
    doc.image(input.view, M + (W - w) / 2, doc.y - h, w, h)
    doc.strokeRect(M + (W - w) / 2, doc.y - h, w, h, RULE)
    doc.y -= h + 22
  }

  // ── Table ──────────────────────────────────────────────────────────────────
  const xN = M, xName = M + 24, xValue = M + W * 0.62, xCheck = M + W * 0.66
  const nameW = xValue - xName - 90
  const head = (): void => {
    doc.text('#', xN, 8, true, DIM)
    doc.text(L.name, xName, 8, true, DIM)
    right(L.value, xValue, 8, true, DIM)
    doc.text(L.check, xCheck, 8, true, DIM)
    doc.y -= 6
    doc.hline(doc.y, M, PAGE_W - M, '0.6 0.62 0.65')
    doc.y -= 13
  }
  doc.ensure(60)
  head()
  input.rows.forEach((r, i) => {
    const notes = r.note ? wrapText(r.note, 8.5, W - 24).slice(0, 4) : []
    const small = [r.detail, r.on].filter(Boolean).join('   ')
    const h = 15 + (small ? 10 : 0) + notes.length * 11
    if (doc.y - h < M + 12) { doc.newPage(); head() }
    doc.text(String(i + 1), xN, 9, true, KIND_INK[r.item.kind])
    doc.text(fit(r.name, 9.5, nameW), xName, 9.5, false, INK)
    right(r.value, xValue, 10, true, INK)
    if (r.requirement) {
      const state = r.status === 'pass' ? L.pass : r.status === 'fail' ? L.fail : ''
      const rgb = r.status === 'fail' ? BAD : r.status === 'pass' ? OK : DIM
      doc.text(fit([r.requirement, state].filter(Boolean).join('  '), 9, PAGE_W - M - xCheck, r.status === 'fail'), xCheck, 9, r.status === 'fail', rgb)
    }
    if (small) { doc.y -= 10; doc.text(fit(small, 7.5, W - 24), xName, 7.5, false, DIM) }
    for (const n of notes) { doc.y -= 11; doc.text(n, xName, 8.5, false, '0.25 0.28 0.32') }
    doc.y -= 6
    doc.hline(doc.y, M, PAGE_W - M, '0.92 0.93 0.94')
    doc.y -= 12
  })

  // ── Plans ──────────────────────────────────────────────────────────────────
  const numberOf = new Map(input.rows.map((r, i) => [r.item.id, i + 1]))
  const rowOf = new Map(input.rows.map((r) => [r.item.id, r]))
  for (const plan of input.plans) drawPlan(doc, plan, L, W, numberOf, rowOf, accent)

  // ── Page numbers, now that there is a total ────────────────────────────────
  doc.eachPage((n, total) => {
    doc.y = 22
    const foot = brand ? [brand.name, brand.footer].filter(Boolean).join(' · ') : input.madeWith?.text
    const left = fit(foot || L.title, 7.5, W * 0.78)
    doc.text(left, M, 7.5, false, DIM)
    if (!brand && input.madeWith) doc.link(input.madeWith.url, M, 18, textWidth(left, 7.5), 12)
    right(L.page(n, total), PAGE_W - M, 7.5, false, DIM)
  })
  return doc.toBytes()
}

function drawPlan(doc: PdfDoc, plan: ReportPlan, L: ReportLabels, W: number, numberOf: Map<string, number>, rowOf: Map<string, ReportRow>, accent: string): void {
  doc.newPage()
  doc.fillRect(M, doc.y - 2, 28, 3, accent)
  doc.y -= 22
  doc.text(fit(plan.title, 15, W * 0.7, true), M, 15, true, INK)
  const titleY = doc.y
  doc.y -= 12

  let cut: Bounds2 | null = null
  for (const e of plan.entities ?? []) {
    if (e.kind !== 'polyline') continue
    for (const p of e.points) cut = cut
      ? { minX: Math.min(cut.minX, p.x), minY: Math.min(cut.minY, p.y), maxX: Math.max(cut.maxX, p.x), maxY: Math.max(cut.maxY, p.y) }
      : { minX: p.x, minY: p.y, maxX: p.x, maxY: p.y }
  }
  const { window: win, cropped } = planWindow(cut, boundsOfItems(plan.items))
  const legendRows = Math.min(plan.items.length, 24)
  const legendH = Math.ceil(legendRows / 2) * 12 + 14
  const box = { x: M, y: M + legendH + 8, w: W, h: doc.y - (M + legendH + 8) }
  const bw = Math.max(win.maxX - win.minX, 0.1)
  const bh = Math.max(win.maxY - win.minY, 0.1)
  const exact = Math.max((bw * PT_PER_M) / (box.w - 24), (bh * PT_PER_M) / (box.h - 40))
  const n = SCALES.find((s) => s >= exact) ?? Math.ceil(exact)
  const k = PT_PER_M / n
  const ox = box.x + (box.w - bw * k) / 2 - win.minX * k
  const oy = box.y + 14 + (box.h - 14 - bh * k) / 2 - win.minY * k
  const map = (p: Pt): Pt => ({ x: p.x * k + ox, y: p.y * k + oy })

  doc.clip(box.x, box.y, box.w, box.h)
  // Outside the frame there is nothing to draw: a large plan stays a small file.
  const inFrame = (ps: readonly Pt[]): boolean => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of ps) { const q = map(p); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y) }
    return x1 >= box.x && x0 <= box.x + box.w && y1 >= box.y && y0 <= box.y + box.h
  }
  for (const e of plan.entities ?? []) if (e.kind === 'fill' && inFrame(e.points)) doc.polygon(e.points.map(map), '0.83 0.84 0.86')
  for (const e of plan.entities ?? []) {
    if (e.kind === 'polyline' && inFrame(e.points)) doc.polyline(e.points.map(map), '0.3 0.33 0.37', /WALL|COLUMN|SLAB|BEAM/.test(e.layer) ? 0.7 : 0.35, { closed: e.closed })
  }

  // The measurements, then their labels: nothing is drawn over a number.
  const placed: { x: number; y: number; w: number; h: number }[] = []
  for (const item of plan.items) {
    const s = planShape(item)
    const pts = s.points.map(map)
    const rgb = KIND_INK[item.kind]
    if (!s.vertical) doc.polyline(pts, rgb, 1.4, { closed: s.closed })
    for (const p of s.vertical ? pts.slice(0, 1) : pts) doc.fillRect(p.x - 1.7, p.y - 1.7, 3.4, 3.4, rgb)
  }
  for (const item of plan.items) {
    const s = planShape(item)
    const at = map(s.label)
    const rgb = KIND_INK[item.kind]
    const num = String(numberOf.get(item.id) ?? '')
    const value = rowOf.get(item.id)?.value ?? ''
    const numW = textWidth(num, 7.5, true) + 6
    const w = numW + textWidth(value, 7.5) + 7
    const h = 11
    const tries: [number, number][] = [[-w / 2, 4], [-w / 2, -h - 4], [5, -h / 2], [-w - 5, -h / 2], [5, 8], [5, -h - 8], [-w - 5, 8], [-w - 5, -h - 8], [-w / 2, 18], [-w / 2, -h - 18], [8, 24], [8, -h - 24]]
    const clear = (x: number, y: number): boolean => x >= box.x + 2 && x + w <= box.x + box.w - 2 && y >= box.y + 2 && y + h <= box.y + box.h - 2
      && !placed.some((q) => x < q.x + q.w + 1 && x + w + 1 > q.x && y < q.y + q.h + 1 && y + h + 1 > q.y)
    const spot = tries.map(([dx, dy]) => [at.x + dx, at.y + dy] as const).find(([x, y]) => clear(x, y))
    // No room: the number is still on the list below, rather than unreadable here.
    const [x, y] = spot ?? [at.x + 3, at.y + 3]
    const width = spot ? w : numW
    placed.push({ x, y, w: width, h })
    doc.fillRect(x, y, width, h, '1 1 1')
    doc.fillRect(x, y, numW, h, rgb)
    doc.strokeRect(x, y, width, h, rgb)
    doc.y = y + 3
    doc.text(num, x + 3, 7.5, true, '1 1 1')
    if (spot) doc.text(value, x + numW + 3, 7.5, false, INK)
  }
  doc.unclip()
  doc.strokeRect(box.x, box.y, box.w, box.h, '0.7 0.72 0.75')

  // Scale, as a number and as a bar that survives "fit to page" printing.
  const metres = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].filter((m) => m * k <= 130).pop() ?? 0.5
  doc.fillRect(box.x + 1, box.y + 1, metres * k + 62, 15, '1 1 1')
  doc.fillRect(box.x + 8, box.y + 6, (metres * k) / 2, 3, INK)
  doc.strokeRect(box.x + 8, box.y + 6, metres * k, 3, INK)
  doc.y = box.y + 5
  doc.text(`${metres} m`, box.x + 12 + metres * k, 7.5, false, INK)
  doc.y = titleY
  const scale = [`${L.scale} 1:${n}`, cropped ? L.detailView : ''].filter(Boolean).join(' · ')
  doc.text(scale, PAGE_W - M - textWidth(scale, 9), 9, false, DIM)

  doc.y = box.y - 14
  if (!plan.entities?.length) { doc.text(L.noPlan, M, 8, false, BAD); doc.y -= 12 }
  const top = doc.y
  plan.items.slice(0, legendRows).forEach((item, i) => {
    const r = rowOf.get(item.id)
    const x = M + (i % 2) * (W / 2)
    doc.y = top - Math.floor(i / 2) * 12
    doc.text(String(numberOf.get(item.id) ?? ''), x, 8, true, KIND_INK[item.kind])
    doc.text(fit(`${r?.name ?? ''}: ${r?.value ?? ''}`, 8, W / 2 - 26), x + 18, 8, false, r?.status === 'fail' ? BAD : INK)
  })
}
