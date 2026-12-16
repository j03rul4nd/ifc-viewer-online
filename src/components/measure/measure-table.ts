// ─── measure-table ────────────────────────────────────────────────────────────
// The list of measurements as a table: one record per measurement, every kind
// with every column, so a spreadsheet row can never slide into its neighbour's.
// Copy, CSV, Excel and the PDF report all read these records.

import type { TFunction } from 'i18next'
import type { MeasureItem, MeasureSettings } from '../../lib/measure/measure-types'
import {
  areaInUnits, decimalSeparator, exportNumber, formatAngle, formatCoordinate, formatDuration, formatItemValue, formatLength, formatLevel,
  lengthInUnits, toDelimited, volumeInUnits, formatVolume, slopePercent, formatNumber,
} from '../../lib/measure/measure-math'
import { checkItem, volumeOf } from '../../lib/measure/checks'
import { anchorsLine } from './anchors'
import { formatRequirement } from './MeasureRules'

type T = TFunction<'measurement'>
export interface Cell { v: number | string | null; d?: number }

const extrusionOf = (it: MeasureItem): number | null => (it.kind === 'area' ? it.extrusion ?? null : null)

export function statusOf(it: MeasureItem): 'pass' | 'fail' | null {
  if (!it.requirement) return null
  const r = checkItem(it, it.requirement, extrusionOf(it))
  return r.status === 'na' ? null : r.status
}

export function tableHeader(t: T): string[] {
  return [t('export.name'), t('export.type'), t('export.value'), t('export.unit'), 'X / ΔX', 'Y / ΔY', 'Z / ΔZ', t('export.perimeter'),
    t('export.volume'), t('export.requirement'), t('export.check'), t('export.note'), t('export.on'), 'Lat', 'Lon', t('export.elevation'), t('export.detail')]
}

/** Bays of a chain, running distances, levels: what a dimension says besides its headline. */
function partsLine(it: MeasureItem, s: MeasureSettings): string {
  if (it.kind === 'path' && it.route) return formatDuration(it.route.seconds)
  if (it.kind !== 'dimension' || it.parts.length < 2 || it.mode === 'radius' || it.mode === 'angular') return ''
  return it.parts.map((p) => (it.mode === 'level' || it.mode === 'ordinate' ? formatLevel(p, s) : formatLength(p, s))).join(' | ')
}

export function tableRow(it: MeasureItem, name: string, s: MeasureSettings, t: T): Cell[] {
  const d = s.units === 'ft' ? 3 : s.precision
  const len = (m: number): Cell => ({ v: lengthInUnits(m, s.units), d })
  const none: Cell = { v: null }
  let value: Cell = none
  let unit: string = s.units
  let xyz: [Cell, Cell, Cell] = [none, none, none]
  let perimeter: Cell = none
  switch (it.kind) {
    case 'distance':
      value = len(it.value)
      xyz = [len(it.components.dx), len(it.components.dy), len(it.components.dz)]
      break
    case 'path': value = len(it.value); break
    case 'area':
      value = { v: areaInUnits(it.value, s.units), d: Math.max(2, s.precision) }
      unit = s.units === 'ft' ? 'ft²' : 'm²'
      perimeter = len(it.perimeter)
      break
    case 'angle': value = { v: it.value, d: 1 }; unit = '°'; break
    case 'point': xyz = [len(it.coords.x), len(it.coords.y), len(it.coords.z)]; break
    case 'dimension':
      if (it.mode === 'leader') { unit = ''; break }
      if (it.mode === 'angular') { value = { v: it.value, d: 1 }; unit = '°'; break }
      if (it.mode === 'ordinate') {
        const o = it.points[0], q = it.points[it.points.length - 1]
        xyz = [len(q.x - o.x), len(-(q.z - o.z)), none]
        break
      }
      value = len(it.value)
      break
  }
  const ext = extrusionOf(it)
  const status = statusOf(it)
  const geo = it.kind === 'point' ? it.geo ?? null : null
  return [
    { v: name }, { v: t(`tools.${it.kind}`) }, value, { v: unit }, ...xyz, perimeter,
    it.kind === 'area' && ext !== null ? { v: volumeInUnits(volumeOf(it.value, ext), s.units), d: 3 } : none,
    { v: it.requirement ? formatRequirement(it.requirement, it, s) : '' },
    { v: status ? t(`rules.status.${status}`) : '' },
    { v: it.note ?? '' }, { v: anchorsLine(it, t, s) ?? '' },
    { v: geo ? geo.lat.toFixed(7) : '' }, { v: geo ? geo.lon.toFixed(7) : '' },
    geo && geo.elevationM !== null ? { v: geo.elevationM, d: 2 } : none,
    { v: partsLine(it, s) },
  ]
}

export function textTable(items: readonly MeasureItem[], nameOf: (i: MeasureItem) => string, s: MeasureSettings, t: T): string[][] {
  const cell = (c: Cell): string => (c.v === null ? '' : typeof c.v === 'number' ? exportNumber(c.v, c.d ?? 2, s.locale) : c.v)
  return [tableHeader(t), ...items.map((i) => tableRow(i, nameOf(i), s, t).map(cell))]
}

/** Where the decimal is a comma, so is not the column separator: Excel's own convention. */
export function toCsv(rows: readonly (readonly string[])[], locale: string): string {
  return '\uFEFF' + toDelimited(rows, decimalSeparator(locale) === ',' ? ';' : ',')
}

/** One short line under a measurement in the report. */
export function detailLine(it: MeasureItem, s: MeasureSettings, t: T): string {
  switch (it.kind) {
    case 'distance': {
      const c = it.components
      const slope = slopePercent(it.points[0], it.points[1])
      return [`X ${formatLength(c.dx, s)}`, `Y ${formatLength(c.dy, s)}`, `Z ${formatLength(c.dz, s)}`,
        slope !== null && slope <= 200 && c.dz > 0.01 && c.horizontal > 0.01 ? `${t('item.slope')} ${formatNumber(slope, 1, s.locale)} %` : ''].filter(Boolean).join('  ')
    }
    case 'area': {
      const ext = extrusionOf(it)
      return [`${t('item.perimeter')} ${formatLength(it.perimeter, s)}`, ext ? `${t('rules.volume')} ${formatVolume(volumeOf(it.value, ext), s)}` : ''].filter(Boolean).join('  ')
    }
    case 'point': return `X ${formatCoordinate(it.coords.x, s)}  Y ${formatCoordinate(it.coords.y, s)}  Z ${formatCoordinate(it.coords.z, s)}`
    case 'angle': return `${t('item.supplement')} ${formatAngle(180 - it.value, s)}`
    case 'path': return it.route ? `${formatItemValue(it, s)}  ${formatLength(it.value, s)}` : it.segments.length > 1 ? it.segments.slice(0, 8).map((x) => formatLength(x, s)).join(' + ') : ''
    case 'dimension': return partsLine(it, s)
  }
}
