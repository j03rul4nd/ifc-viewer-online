// The table of an inspection: each thing in the order one comes to it along the
// axis, what is seen now and what was seen the last time. On screen, in the
// report that is printed, and as a sheet for Excel.

import { inspectionOf, LEVELS, type InspectionRow, type Level, type Looked, type Span } from '../../../../lib/evidence/inspection'
import { alongOf, saidAt, spanOf, whereSays } from '../../../../lib/evidence/axis'
import type { Visit } from '../../../../lib/evidence/visits'
import { nearestAxis, type AxisDrawn } from './AxisOn'
import { placeSaid, spanSaid, towards, wasSaid } from './AxisLine'
import type { InspectionTable, ReportPhoto } from './report-html'
import { useS } from './strings'
import { CloseIssues, IssuesOf } from './SiteIssue'
import Thumb from './Thumb'
import { visitText } from './words'

type T = ReturnType<typeof useS>['t']
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'

/** A thing of the models. `lines`: its outline on the plan. */
export interface Thing { name: string; part: string; lines: number[] }
export interface Inspected { key: string; /** "10+440.0, 3 m to the left of the axis": empty when it is not known. */ where: string; /** For a sheet, that sorts by numbers. */ says: [from: number, to: number, off: number] | null; what: string; /** Nobody has said it, and there are pieces to choose from. */ unsaid?: true; part: string; now: Looked[]; before: Array<{ visit: Visit; photos: Looked[]; solved?: true }>; /** Said to be mended in this report, by these photos. */ settled?: string[]; /** Where it was when it was said, if it is not there any more. */ was?: string; /** Its middle in plan or, if nobody said what it is, where the photo was taken. */ spot?: { x: number; y: number } }
/** The middle of the lines of a thing. */
const middle = (l: readonly number[]): { x: number; y: number } => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < l.length; i += 2) { b[0] = Math.min(b[0], l[i]); b[1] = Math.min(b[1], l[i + 1]); b[2] = Math.max(b[2], l[i]); b[3] = Math.max(b[3], l[i + 1]) } return { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 } }
/** How it was called and where it was when somebody said that a photo shows it. */
export interface Was { name?: string; along?: [number, number, number] }
interface PhotoAt { id: string; note: string; of: string | null; at: { x: number; y: number } | null; settled?: number; level?: Level; was?: Was }

/** Empty when there is no axis: the report by places says it better. */
export function inspected(photos: readonly PhotoAt[], visits: readonly Visit[], visit: Visit, axes: readonly AxisDrawn[], thing: (id: string) => Thing | null, t: T, lang: string, /** A drawing on paper has no pieces. */ pieces = true): Inspected[] {
  if (!axes.length) return []
  const of = new Map(visits.flatMap((v) => v.ids.map((id) => [id, v.id] as const))), byId = new Map(photos.map((p) => [p.id, p]))
  const spanIn = (lines: number[]): { a: AxisDrawn; s: Span } | null => { if (!lines.length) return null; const a = nearestAxis(axes, [lines[0], lines[1]]) ?? axes[0], s = spanOf(a.axis, lines); return s && { a, s } }
  const point = (p: { x: number; y: number } | null): Span | null => { if (!p) return null; const at = alongOf((nearestAxis(axes, [p.x, p.y]) ?? axes[0]).axis, [p.x, p.y])[0]; return at ? { from: at.m, to: at.m, off: at.off } : null }
  const looked = photos.flatMap((p): Looked[] => { const v = of.get(p.id); return v ? [{ id: p.id, visit: v, note: p.note, of: p.of, at: point(p.at), ...(p.settled === undefined ? {} : { settled: p.settled }), ...(p.level ? { level: p.level } : {}) }] : [] })
  /** The first one said with it: the place it had then, and not after the model moved it. */
  const then = (id: string | null): Was | undefined => (id ? photos.find((p) => p.of === id && p.was)?.was : undefined)
  const gone = (id: string): Span | null => { const w = then(id)?.along; if (!w) return null; const from = whereSays(axes[0].axis, w[0])[0], to = whereSays(axes[0].axis, w[1])[0]; return from === undefined ? null : { from: Math.min(from, to ?? from), to: Math.max(from, to ?? from), off: w[2] } }
  const rows = inspectionOf(looked, visit.id, visits.map((v) => v.id), (id) => { const x = thing(id); return x ? spanIn(x.lines)?.s ?? null : gone(id) })
  // With more than one axis its name goes too: 10+440 is in both.
  const named = (a: AxisDrawn, said: string): string => (axes.length > 1 && a.axis.name ? `${a.axis.name}: ${said}` : said)
  return rows.map((r: InspectionRow, i) => {
    const x = r.of ? thing(r.of) : null, on = x && spanIn(x.lines), first = [...r.now, ...r.before.flatMap((b) => b.photos)].map((p) => byId.get(p.id)?.at).find((p) => !!p), a = on?.a ?? (first ? nearestAxis(axes, [first.x, first.y]) ?? axes[0] : null)
    const old = then(r.of), says: [number, number, number] | null = a && r.at ? [saidAt(a.axis, r.at.from).says, saidAt(a.axis, r.at.to).says, r.at.off] : !x && old?.along ? [...old.along] : null, moved = !!old?.along && (!x || !says || [0, 1, 2].some((k) => Math.abs(Math.abs(says[k]) - Math.abs(old.along![k])) > 0.1))
    const where = !x && moved ? wasSaid(old!.along!, t, lang) : on ? named(on.a, spanSaid(on.a.axis, x!.lines, t, lang, true)) : a && first ? named(a, placeSaid(a.axis, [first.x, first.y], t, lang, true)) : ''
    const spot = x?.lines.length ? middle(x.lines) : r.of ? undefined : first
    return { key: r.of ?? `at${i}`, where, says, ...(spot ? { spot: { x: spot.x, y: spot.y } } : {}), ...(x && moved ? { was: wasSaid(old!.along!, t, lang) } : {}), ...(r.settled ? { settled: r.settled } : {}), what: r.of ? x?.name || (old?.name ? t('{{name}} (it is not in the models of today)', { name: old.name }) : t('It is not in the models of today')) : '', ...(!r.of && pieces ? { unsaid: true as const } : {}), part: x?.part ?? '', now: r.now, before: r.before.flatMap((b) => { const v = visits.find((x) => x.id === b.visit); return v ? [{ ...b, visit: v }] : [] }) }
  })
}
/** Once for all the rows: from where left and right are said. */
export const sidesSaid = (axes: readonly AxisDrawn[], t: T, lang: string): string => axes.map((a) => { const said = t('Left and right, looking towards {{to}}.', { to: towards(a.axis, lang) }); return axes.length > 1 && a.axis.name ? `${a.axis.name}: ${said}` : said }).join(' ')
/** Each different thing that was written, with the photos that hold it. */
interface Line { text: string; ids: string[]; level?: Level }
const linesOf = (l: readonly Looked[]): Line[] => { const by = new Map<string, Line>(); for (const p of l) { const text = p.note.trim(); if (!text) continue; const x = by.get(text) ?? { text, ids: [] }; x.ids.push(p.id); x.level ??= p.level; by.set(text, x) } return [...by.values()] }
const solvedIn = (r: Inspected, x: Line): boolean => !!r.settled && x.ids.every((id) => r.settled!.includes(id))
const levelText = (v: Level, t: T): string => (v === 'none' ? t('No damage') : v === 'slight' ? t('Slight') : v === 'serious' ? t('Serious') : t('Urgent'))
/** What was written, how serious it is, and that it is mended: the same words on paper, in a message and in Excel. */
const tail = (r: Inspected, x: Line, t: T): string => [x.level && levelText(x.level, t), solvedIn(r, x) && t('Solved: it is not watched any more')].filter(Boolean).join('. ')
const lineText = (r: Inspected, x: Line, t: T): string => { const e = tail(r, x, t); return e ? `${x.text} (${e})` : x.text }
const notes = (r: Inspected, l: readonly Looked[], t: T): string => linesOf(l).map((x) => lineText(r, x, t)).join('; ')
const beforeNotes = (r: Inspected, b: Inspected['before'][number], t: T): string => (notes(r, b.photos, t) || t('Without a note')) + (b.solved ? ` (${t('Solved')})` : '')
/** Of what was seen before, as many pictures as fit beside: two of the last time, and one of each one before it. */
export const besideOf = (r: Pick<Inspected, 'before'>): string[] => r.before.flatMap((b, i) => b.photos.slice(0, i ? 1 : 2).map((p) => p.id)).slice(0, 4)

/** The rows of the paper. `photo` null: it was taken off the report, and goes nowhere. */
export function tableOf(rows: readonly Inspected[], sides: string, photo: (id: string) => ReportPhoto | null, t: T, lang: string, /** Its number on the plan, by its key. */ numbers: ReadonlyMap<string, number> = new Map()): InspectionTable {
  return {
    title: t('Along the axis'), sub: sides, heads: [t('Where'), t('What it is'), t('This visit'), t('The time before')],
    rows: rows.map((r) => {
      const of = linesOf(r.now), beside = new Set(besideOf(r)), now = r.now.flatMap((p) => { const x = photo(p.id), l = of.find((y) => y.ids.includes(p.id)), e = l && tail(r, l, t); return x ? [e ? { ...x, note: `${x.note} (${e})` } : x] : [] })
      const n = numbers.get(r.key)
      return { ...(n ? { n } : {}), where: [r.where || t('It is not known where'), r.was && t('when it was said: {{where}}', { where: r.was })].filter(Boolean).join(' · '), what: [r.what || (r.unsaid ? t('Nobody has said what it shows') : ''), r.part].filter(Boolean).join(' · '), now, missing: r.now.length ? '' : t('No photo of it this time'), before: r.before.map((b) => ({ when: visitText(b.visit, t, lang), notes: beforeNotes(r, b, t), photos: b.photos.filter((p) => beside.has(p.id)).flatMap((p) => photo(p.id) ?? []) })) }
    }).filter((r) => r.now.length || r.missing),
  }
}

export async function tableXlsx(rows: readonly Inspected[], off: ReadonlySet<string>, nameOf: (id: string) => string, t: T, lang: string, /** What it is of, when, and who signs it: on a sheet of its own, so that the table stays one that sorts. */ about: ReadonlyArray<readonly [string, string]> = []): Promise<Uint8Array> {
  const { Workbook } = await import('exceljs'), wb = new Workbook(), ws = wb.addWorksheet(t('Along the axis').slice(0, 31)); wb.created = new Date()
  ws.addRow([t('From (m)'), t('To (m)'), t('Side (m, right is more than 0)'), t('What it is'), t('Part'), t('Note'), t('How serious'), t('Photos'), t('The time before'), t('Note of then'), t('Solved'), t('Where')]); ws.getRow(1).font = { bold: true }
  const two = (n: number): number => Math.round(n * 100) / 100
  for (const r of rows) {
    const now = r.now.filter((p) => !off.has(p.id)); if (r.now.length && !now.length) continue
    const all = [...linesOf(now), ...r.before.filter((b) => !b.solved).flatMap((b) => linesOf(b.photos))], open = all.filter((x) => !solvedIn(r, x)), worst = LEVELS.reduce<Level | null>((m, v) => (open.some((x) => x.level === v) ? v : m), null)
    ws.addRow([...(r.says ? r.says.map(two) : ['', '', '']), r.what, r.part, r.now.length ? notes(r, now, t) : t('No photo of it this time'), worst ? levelText(worst, t) : '', now.map((p) => nameOf(p.id)).join(', '), r.before.map((b) => visitText(b.visit, t, lang)).join('\n'), r.before.map((b) => (r.before.length > 1 ? `${visitText(b.visit, t, lang)}: ` : '') + (beforeNotes(r, b, t))).join('\n'), all.length && !open.length ? t('Yes') : '', [r.where, r.was && t('when it was said: {{where}}', { where: r.was })].filter(Boolean).join(' · ')].map((v) => (typeof v === 'string' && /^[=+@-]/.test(v) ? `'${v}` : v)))
  }
  ws.columns.forEach((c, i) => { c.width = [11, 11, 16, 34, 22, 40, 14, 30, 26, 44, 10, 44][i]; if (i === 8 || i === 9) c.alignment = { wrapText: true, vertical: 'top' } }); ws.views = [{ state: 'frozen', ySplit: 1 }]
  if (about.length) { const s = wb.addWorksheet(t('Report').slice(0, 31)); for (const [k, v] of about) s.addRow([k, /^[=+@-]/.test(v) ? `'${v}` : v]); s.getColumn(1).width = 18; s.getColumn(1).font = { bold: true }; s.getColumn(2).width = 60 }
  return new Uint8Array(await wb.xlsx.writeBuffer() as ArrayBuffer)
}

export default function InspectionList({ rows, sides, off, onSee, onSettle, onLevel, projectId = '', lang }: { projectId?: string; onSettle?: (photos: string[], yes: boolean) => void; onLevel?: (photos: string[], level: Level | '') => void; rows: readonly Inspected[]; sides: string; off: ReadonlySet<string>; onSee: (id: string) => void; lang: string }) {
  const { t } = useS(), act = `min-h-[44px] sm:min-h-[24px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`
  /** One thing that was written: how serious it is, and whether it is mended, are said of it and not of the whole piece. */
  const said = (r: Inspected, x: Line, when: string, dim: boolean, done = false): JSX.Element => { const ok = solvedIn(r, x); return (
    <li key={when + x.text} data-testid="site-inspection-note" className="mt-1.5 first:mt-0"><p className={dim ? 'text-[13.5px]' : 'text-[14px]'}>{when && <button type="button" onClick={() => onSee(x.ids[0])} aria-label={`${when}: ${t('Open the photo')}`} className={`mr-1 tabular-nums ${act}`}>{when}</button>}{x.text}{x.level && (!onLevel || !r.what || done) && <span className="text-[var(--text-dim)]"> · {levelText(x.level, t)}</span>}{(ok || done) && <span className="text-[var(--text-dim)]"> · {ok ? t('Solved: the next report does not bring it.') : t('Solved')}</span>}</p>
      {!!r.what && !done && (onSettle || onLevel) && <div className="flex flex-wrap items-center gap-x-3 text-[13.5px]">
        {onLevel && !ok && <select aria-label={t('How serious is «{{note}}»?', { note: x.text })} value={x.level ?? ''} onChange={(e) => onLevel(x.ids, e.target.value as Level | '')} className={`h-[44px] sm:h-[28px] max-w-full rounded-[7px] border border-[var(--border-control)] bg-[var(--surface-2)] px-1.5 ${ring}`}><option value="">{t('How serious?')}</option>{LEVELS.map((v) => <option key={v} value={v}>{levelText(v, t)}</option>)}</select>}
        {onSettle && x.level !== 'none' && <button type="button" data-testid="site-settle" onClick={() => onSettle(x.ids, !ok)} className={act}>{ok ? t('Watch it again') : t('Mark it as solved')}</button>}{ok && <CloseIssues proofs={x.ids} projectId={projectId} />}</div>}{!!projectId && !done && <IssuesOf proofs={x.ids} projectId={projectId} />}</li>) }
  return (
    <section data-testid="site-inspection" className="mt-7"><h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t('Along the axis')}</h2><p className="mt-1 text-[14px] text-[var(--text-dim)]">{sides}</p>
      <ol className="mt-2">{rows.map((r) => (
        <li key={r.key} data-testid="site-inspection-row" className="py-3 border-t border-[var(--border)] grid gap-x-5 gap-y-2 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-start">
          <div className="min-w-0 [overflow-wrap:anywhere]"><p className="text-[14.5px] font-medium">{r.what || (r.unsaid ? t('Nobody has said what it shows') : r.where || t('It is not known where'))}</p>{(r.what || r.unsaid) && <p className="mt-0.5 text-[13.5px] text-[var(--text-dim)] tabular-nums">{[r.part, r.where || t('It is not known where')].filter(Boolean).join(' · ')}</p>}</div>
          <div className="min-w-0 text-[14px] [overflow-wrap:anywhere]">
            {r.now.length ? <div className="flex flex-wrap gap-2">{r.now.map((p) => <button key={p.id} type="button" onClick={() => onSee(p.id)} aria-label={t('Open the photo')} className={`w-[76px] h-[57px] rounded-[6px] overflow-hidden ${off.has(p.id) ? 'opacity-30' : ''} ${ring}`}><Thumb id={p.id} alt="" turn={0} /></button>)}{linesOf(r.now).length > 0 && <ul className="basis-full">{linesOf(r.now).map((x) => said(r, x, '', false))}</ul>}</div> : <p className="font-medium">{t('No photo of it this time')}</p>}
            {r.was && <p className="mt-1 text-[13.5px]">{t('It has moved in the model. When it was said: {{where}}', { where: r.was })}</p>}
            {r.before.length > 0 && <ul className="mt-2">{r.before.flatMap((b) => { const l = linesOf(b.photos), when = visitText(b.visit, t, lang); return l.length ? l.map((x) => said(r, x, when, true, b.solved)) : [<li key={when} className="text-[13.5px] text-[var(--text-dim)]"><button type="button" onClick={() => onSee(b.photos[0].id)} aria-label={`${when}: ${t('Open the photo')}`} className={`mr-1 tabular-nums ${act}`}>{when}</button>{t('Without a note')}</li>] })}</ul>}
          </div>
        </li>))}</ol>
    </section>
  )
}
