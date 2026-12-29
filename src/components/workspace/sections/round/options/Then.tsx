// What was compared the day somebody decided, and what each one thought: it is
// read from the decision, so it is still here when the models are not. What was
// not known that day is said, and is not a zero.

import { Fold, fmtInt } from '../../../ui'
import { wsLocale } from '../../../i18n'
import { shortDay } from '../../../dates'
import { toldLines } from '../../../../../lib/workspace/round-send/told-said'
import { useS } from '../send/strings'
import { lineParts, type End, type Figures, type Line } from '../../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { insteadOf } from '../../../../../lib/workspace/round/instead'
import { moneyText } from '../../../../../lib/workspace/round/cost'
import { many, useR } from '../strings'
import { useO, type Ot } from './strings'
import { undoneText } from './undone'
import { letterText, thenText } from './words'

/** `unknown`: what is said of what nobody knew. `common`: the problems of the current version that are in all of them, said once and not here. */
export function rowsOf(o: Ot, f: Figures, base: string, lang: string, { unknown = o('not known that day'), common = null }: { unknown?: string; common?: number | null } = {}): string[] {
  const row = (label: string, x: string): string => `${label}: ${x}`
  // What nobody can compare is of one or of the other. What was written before did not say whose.
  const own = f.total === undefined ? undefined : f.total - (f.only ?? 0) - (f.both ?? 0), other = own === undefined ? 0 : (f.unknown ?? 0) - own
  const problems = f.problems !== undefined ? fmtInt(f.problems) : f.only === undefined ? unknown
    : [f.total !== undefined && f.both !== common && `${fmtInt(f.total)} ${o('in all')}`, `${fmtInt(f.only)} ${o('that {{label}} does not have', { label: base })}`, f.both !== undefined && f.both !== common && `${fmtInt(f.both)} ${o('that {{label}} has too', { label: base })}`, f.without !== undefined && `${fmtInt(f.without)} ${many(o('of {{label}} is not in it/of {{label}} are not in it'), f.without, lang, { label: base })}`, own === undefined ? !!f.unknown && `${fmtInt(f.unknown)} ${o('nobody can compare')}` : own > 0 && `${fmtInt(own)} ${o('nobody can compare')}`, other > 0 && `${fmtInt(other)} ${o('of {{label}} that nobody can compare', { label: base })}`].filter(Boolean).join(', ')
  const seen = (n: number): string => `${f.some ? `${o('at least')} ` : ''}${fmtInt(n)} ${many(o('different from {{label}}/different from {{label}}'), n, lang, { label: base })}`
  const pieces = f.pieces === undefined ? unknown : f.pieces || f.data || f.rest || f.some ? [seen(f.pieces), f.data && `${fmtInt(f.data)} ${o('where only their data changes')}`].filter(Boolean).join(', ') : o('The same as {{label}}.', { label: base })
  return [
    row(o('Problems'), problems), row(o('Clashes with the other disciplines'), f.clashes === undefined ? unknown : `${f.least ? `${o('at least')} ` : ''}${fmtInt(f.clashes)}${f.loose ? `, ${o('to be confirmed')}` : ''}`),
    ...(f.problems !== undefined ? [] : [row(o('Pieces'), pieces), ...(f.rest ? [row(o('Openings, storeys and connections that are not the same'), fmtInt(f.rest))] : []), ...(f.moved ? [o('All of it is {{d}} m from the place of {{label}}.', { d: f.moved.toLocaleString(lang, { maximumFractionDigits: 2 }), label: base })] : []), row(o('Cost'), f.cost === undefined ? unknown : `${moneyText(f.cost, f.currency ?? 'EUR', lang)} ${o('against {{label}}', { label: base })}`)]),
  ]
}
/** `of`: the option as it was called that day, when it is not said beside it. */
export default function Then({ end, project }: { end: End | undefined; /** To say how each one was called that day. */ project?: Project }) {
  const o = useO(), r = useR(), { tr } = useS(), lang = wsLocale(), figures = end?.figures ?? [], said = end?.opinions ?? [], base = figures.find((f) => f.problems !== undefined)?.label ?? ''
  const told = toldLines(tr, end?.told, { base: end?.there?.current?.label ?? base, lang }), names = end?.there?.names
  /** "Option B «stairs» · B1", by its name of that day; without it, only its version. */
  const called = (label: string, option: string | undefined): string => { const s = option || names?.find((n) => n.label === label)?.id; return s && project && end ? `${thenText(r, project, end, s)} · ${label}` : label }
  if (!figures.length && !said.length && !told.length) return null
  return <Fold label={o('What was compared that day')} testid="then">
    <div className="space-y-4 text-[13px] leading-[1.5] [overflow-wrap:anywhere]">
      {told.length > 0 && <div data-testid="told-then"><p className="font-medium">{o('What was known before saying yes')}</p><ul className="space-y-1">{told.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {figures.length > 0 && <ul className="space-y-2">{figures.map((f) => <li key={f.of}><p className="font-medium">{called(f.label, f.option)}</p>{rowsOf(o, f, base, lang).map((x) => <p key={x} className="text-[var(--text-dim)]">{x}</p>)}</li>)}</ul>}
      {said.length > 0 && <div><p className="font-medium">{o('What each one thinks')}</p><ul className="space-y-1">{said.map((x) => <li key={x.who + x.at}>{x.who}{x.by && ` (${o('{{who}} wrote it down', { who: x.by })})`} · {called(x.label, x.pick)} · <span className="text-[var(--text-dim)]">{shortDay(x.at)}</span>{x.why && <span className="block">«{x.why}»</span>}</li>)}</ul></div>}
    </div>
  </Fold>
}
/** What was decided of an option before and taken back, the last first. */
export function Before({ project, line }: { project: Project; line: Line | undefined }) {
  const o = useO(), r = useR(), took = (w: End): string => { const x = line && insteadOf(project, line.id, w); return x ? letterText(r, { tag: lineParts(x.id)!.tag }) : '' }, was = [...line?.was ?? []].reverse()
  return was.length ? <ul className="mt-1 space-y-2 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]" data-testid="undone">{was.map((w) => <li key={w.at + w.undone}>{undoneText(o, w, took(w))}<Then end={w} project={project} /></li>)}</ul> : null
}
