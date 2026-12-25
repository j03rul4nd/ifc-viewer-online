// The table of an inspection: each thing in the order one comes to it along the
// axis, what is seen now and what was seen the last time. On screen, in the
// report that is printed, and as a sheet for Excel.

import { inspectionOf, type InspectionRow, type Looked, type Span } from '../../../../lib/evidence/inspection'
import { alongOf, saidAt, spanOf } from '../../../../lib/evidence/axis'
import type { Visit } from '../../../../lib/evidence/visits'
import { nearestAxis, type AxisDrawn } from './AxisOn'
import { placeSaid, spanSaid, towards } from './AxisLine'
import type { InspectionTable, ReportPhoto } from './report-html'
import { useS } from './strings'
import Thumb from './Thumb'
import { visitText } from './words'

type T = ReturnType<typeof useS>['t']
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'

/** A thing of the models. `lines`: its outline on the plan. */
export interface Thing { name: string; part: string; lines: number[] }
export interface Inspected { key: string; /** "10+440.0, 3 m to the left of the axis": empty when it is not known. */ where: string; /** For a sheet, that sorts by numbers. */ says: [from: number, to: number, off: number] | null; what: string; /** Nobody has said it, and there are pieces to choose from. */ unsaid?: true; part: string; now: Looked[]; before: { visit: Visit; photos: Looked[] } | null }
interface PhotoAt { id: string; note: string; of: string | null; at: { x: number; y: number } | null }

/** Empty when there is no axis: the report by places says it better. */
export function inspected(photos: readonly PhotoAt[], visits: readonly Visit[], visit: Visit, axes: readonly AxisDrawn[], thing: (id: string) => Thing | null, t: T, lang: string, /** A drawing on paper has no pieces. */ pieces = true): Inspected[] {
  if (!axes.length) return []
  const of = new Map(visits.flatMap((v) => v.ids.map((id) => [id, v.id] as const))), byId = new Map(photos.map((p) => [p.id, p]))
  const spanIn = (lines: number[]): { a: AxisDrawn; s: Span } | null => { if (!lines.length) return null; const a = nearestAxis(axes, [lines[0], lines[1]]) ?? axes[0], s = spanOf(a.axis, lines); return s && { a, s } }
  const point = (p: { x: number; y: number } | null): Span | null => { if (!p) return null; const at = alongOf((nearestAxis(axes, [p.x, p.y]) ?? axes[0]).axis, [p.x, p.y])[0]; return at ? { from: at.m, to: at.m, off: at.off } : null }
  const looked = photos.flatMap((p): Looked[] => { const v = of.get(p.id); return v ? [{ id: p.id, visit: v, note: p.note, of: p.of, at: point(p.at) }] : [] })
  const rows = inspectionOf(looked, visit.id, visits.map((v) => v.id), (id) => { const x = thing(id); return x ? spanIn(x.lines)?.s ?? null : null })
  // With more than one axis its name goes too: 10+440 is in both.
  const named = (a: AxisDrawn, said: string): string => (axes.length > 1 && a.axis.name ? `${a.axis.name}: ${said}` : said)
  return rows.map((r: InspectionRow, i) => {
    const x = r.of ? thing(r.of) : null, on = x && spanIn(x.lines), first = [...r.now, ...(r.before?.photos ?? [])].map((p) => byId.get(p.id)?.at).find((p) => !!p), a = on?.a ?? (first ? nearestAxis(axes, [first.x, first.y]) ?? axes[0] : null)
    const where = on ? named(on.a, spanSaid(on.a.axis, x!.lines, t, lang, true)) : a && first ? named(a, placeSaid(a.axis, [first.x, first.y], t, lang, true)) : ''
    const visitOf = r.before && visits.find((v) => v.id === r.before!.visit)
    return { key: r.of ?? `at${i}`, where, says: a && r.at ? [saidAt(a.axis, r.at.from).says, saidAt(a.axis, r.at.to).says, r.at.off] : null, what: r.of ? x?.name || t('It is not in the models of today') : '', ...(!r.of && pieces ? { unsaid: true as const } : {}), part: x?.part ?? '', now: r.now, before: visitOf ? { visit: visitOf, photos: r.before!.photos } : null }
  })
}
/** Once for all the rows: from where left and right are said. */
export const sidesSaid = (axes: readonly AxisDrawn[], t: T, lang: string): string => axes.map((a) => { const said = t('Left and right, looking towards {{to}}.', { to: towards(a.axis, lang) }); return axes.length > 1 && a.axis.name ? `${a.axis.name}: ${said}` : said }).join(' ')
const notes = (l: readonly Looked[]): string => [...new Set(l.map((p) => p.note.trim()).filter(Boolean))].join('; ')

/** The rows of the paper. `photo` null: it was taken off the report, and goes nowhere. */
export function tableOf(rows: readonly Inspected[], sides: string, photo: (id: string) => ReportPhoto | null, t: T, lang: string): InspectionTable {
  return {
    title: t('Along the axis'), sub: sides, heads: [t('Where'), t('What it is'), t('This visit'), t('The time before')],
    rows: rows.map((r) => { const now = r.now.flatMap((p) => photo(p.id) ?? []); return { where: r.where || t('It is not known where'), what: [r.what || (r.unsaid ? t('Nobody has said what it shows') : ''), r.part].filter(Boolean).join(' · '), now, missing: r.now.length ? '' : t('No photo of it this time'), before: r.before ? { when: visitText(r.before.visit, t, lang), notes: notes(r.before.photos) || t('Without a note') } : null } }).filter((r) => r.now.length || r.missing),
  }
}

export async function tableXlsx(rows: readonly Inspected[], off: ReadonlySet<string>, nameOf: (id: string) => string, t: T, lang: string): Promise<Uint8Array> {
  const { Workbook } = await import('exceljs'), wb = new Workbook(), ws = wb.addWorksheet(t('Along the axis').slice(0, 31)); wb.created = new Date()
  ws.addRow([t('From (m)'), t('To (m)'), t('Side (m, right is more than 0)'), t('What it is'), t('Part'), t('Note'), t('Photos'), t('The time before'), t('Note of then')]); ws.getRow(1).font = { bold: true }
  const two = (n: number): number => Math.round(n * 100) / 100
  for (const r of rows) { const now = r.now.filter((p) => !off.has(p.id)); if (r.now.length && !now.length) continue; ws.addRow([...(r.says ? r.says.map(two) : ['', '', '']), r.what, r.part, r.now.length ? notes(now) : t('No photo of it this time'), now.map((p) => nameOf(p.id)).join(', '), r.before ? visitText(r.before.visit, t, lang) : '', r.before ? notes(r.before.photos) : ''].map((v) => (typeof v === 'string' && /^[=+@-]/.test(v) ? `'${v}` : v))) }
  ws.columns.forEach((c, i) => { c.width = [11, 11, 16, 34, 22, 40, 30, 26, 40][i] }); ws.views = [{ state: 'frozen', ySplit: 1 }]
  return new Uint8Array(await wb.xlsx.writeBuffer() as ArrayBuffer)
}

export default function InspectionList({ rows, sides, off, onSee, lang }: { rows: readonly Inspected[]; sides: string; off: ReadonlySet<string>; onSee: (id: string) => void; lang: string }) {
  const { t } = useS()
  return (
    <section data-testid="site-inspection" className="mt-7"><h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t('Along the axis')}</h2><p className="mt-1 text-[14px] text-[var(--text-dim)]">{sides}</p>
      <ol className="mt-2">{rows.map((r) => (
        <li key={r.key} data-testid="site-inspection-row" className="py-3 border-t border-[var(--border)] grid gap-x-5 gap-y-2 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-start">
          <div className="min-w-0 [overflow-wrap:anywhere]"><p className="text-[14.5px] font-medium">{r.what || (r.unsaid ? t('Nobody has said what it shows') : r.where || t('It is not known where'))}</p>{(r.what || r.unsaid) && <p className="mt-0.5 text-[13.5px] text-[var(--text-dim)] tabular-nums">{[r.part, r.where || t('It is not known where')].filter(Boolean).join(' · ')}</p>}</div>
          <div className="min-w-0 text-[14px] [overflow-wrap:anywhere]">
            {r.now.length ? <div className="flex flex-wrap gap-2">{r.now.map((p) => <button key={p.id} type="button" onClick={() => onSee(p.id)} aria-label={t('Open the photo')} className={`w-[76px] h-[57px] rounded-[6px] overflow-hidden ${off.has(p.id) ? 'opacity-30' : ''} ${ring}`}><Thumb id={p.id} alt="" turn={0} /></button>)}{notes(r.now) && <p className="basis-full">{notes(r.now)}</p>}</div> : <p className="font-medium">{t('No photo of it this time')}</p>}
            {r.before && <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{visitText(r.before.visit, t, lang)}: {notes(r.before.photos) || t('Without a note')} <button type="button" onClick={() => onSee(r.before!.photos[0].id)} className={`min-h-[44px] sm:min-h-[24px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('Open the photo')}</button></p>}
          </div>
        </li>))}</ol>
    </section>
  )
}
