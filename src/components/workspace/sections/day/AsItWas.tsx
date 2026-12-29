// How the project was at the end of that day: the models, the plans, what was
// built, the issues and the last photo of each floor.

import { useState } from 'react'
import { tagOf } from '../../../../lib/workspace/share/number'
import type { Valid } from '../../../../lib/evidence/revisions'
import type { BuiltThen } from '../../../../lib/workspace/round-built/check'
import { tallyOf, type Piece } from '../../../../lib/workspace/round-built/pieces'
import type { BuiltState } from '../../../../lib/workspace/round-built/said'
import type { Issue } from '../../../../lib/workspace/issues/model'
import type { DayState, ModelOn } from '../../../../lib/workspace/memory/day'
import { decidedBy } from '../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../lib/workspace/projects/model'
import { localDayOf } from '../../../../lib/site/local-date'
import { wsLocale } from '../../i18n'
import { fmtInt } from '../../ui'
import Cover from '../../../covers/Cover'
import What from '../../what/What'
import { goToIssue } from '../issues/shared'
import { noun, shortName } from '../round/review/say'
import { listText } from '../round/clash/strings'
import { useR } from '../round/strings'
import { asideOfIssue, chainText } from '../round/words'
import Fold from './Fold'
import { useD } from './strings'
import { agoText, dateText } from './words'

const dim = 'text-[13px] text-[var(--text-dim)]', MANY = 40
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
const link = `text-left min-h-[44px] sm:min-h-[28px] text-[14px] text-[var(--accent-text)] hover:underline rounded-[5px] [overflow-wrap:anywhere] ${ring}`
const MARK: Record<BuiltState, string> = { done: '●', part: '◐', none: '✕' }
const Part = ({ title, children }: { title: string; children: React.ReactNode }): JSX.Element => <section className="py-4 border-t border-[var(--border)] first:border-t-0 first:pt-2"><h3 className="mb-1.5 text-[13px] text-[var(--text-dim)]">{title}</h3>{children}</section>

/** The first ones, and the rest when they are asked for. */
function Some<T>({ all, children }: { all: readonly T[]; children: (x: T) => React.ReactNode }) {
  const { t } = useD(), [n, set] = useState(MANY)
  return <><ul className="space-y-1">{all.slice(0, n).map(children)}</ul>{all.length > n && <button type="button" onClick={() => set(n + 200)} className={link}>{t('Show more ({{n}})', { n: fmtInt(all.length - n) })}</button>}</>
}

export default function AsItWas({ project, s, built, onDay }: { project: Project; s: DayState; /** Undefined: it is being counted. */ built: readonly BuiltThen[] | undefined; onDay: (day: string) => void }) {
  const { t, many } = useD(), r = useR(), lang = wsLocale(), day = (d: string): string => dateText(d, lang)
  const words: Record<BuiltState, string> = { done: t('Built'), part: t('Half done'), none: t('Not built') }

  const model = (x: ModelOn): React.ReactNode => {
    const name = chainText(r, project, x), last = x.gone[x.gone.length - 1]
    return (
      <li key={x.stream} data-testid="day-model" className="flex items-center gap-3 text-[14.5px]">
        {/* The picture is of that version, and not of the one there is now. */}
        {x.d && <span className="shrink-0"><Cover of={{ kind: 'version', project, delivery: x.d }} size="sm" /></span>}
        <span className="min-w-0 flex flex-wrap items-baseline gap-x-2 [overflow-wrap:anywhere]">
        {name && <span>{name}</span>}
        {x.d ? <><What of={{ kind: 'version', project, delivery: x.d }}>{x.d.label}</What><span className={dim}>{t('since {{day}}', { day: day(localDayOf(x.d.at)) })}</span></> : !last && <span className={dim}>{t('none yet')}</span>}
        {last && <span className={dim}>{last.label ? t('then {{label}}, deleted since', { label: last.label }) : t('then a version deleted since')}</span>}
        </span>
      </li>
    )
  }
  const then = decidedBy(project, s.day, localDayOf)
  const issues = (list: readonly Issue[]): React.ReactNode => <Some all={[...list].sort((a, b) => a.n - b.n)}>{(i) => <li key={i.guid}><button type="button" className={link} onClick={() => goToIssue(i.guid)}>{tagOf(i)}{i.title}</button>{i.assignee.trim() && <span className={dim}> · <What of={{ kind: 'person', who: i.assignee }}>{i.assignee}</What></span>}{((x) => x && <span className={dim}> · {x}</span>)(asideOfIssue(r, then, i))}</li>}</Some>
  const pieces = (x: BuiltThen, list: readonly Piece[], floor: string): React.ReactNode => {
    const said = list.filter((p) => x.of.has(p.g)), rest = list.length - said.length
    return <><Some all={said}>{(p) => { const o = x.of.get(p.g)!; return <li key={p.g} className="flex gap-2 text-[13.5px]"><span className="flex-1 min-w-0 [overflow-wrap:anywhere]"><What of={{ kind: 'element', project, delivery: x.d!, el: { g: p.g, n: p.n, c: p.c, ...(floor ? { storey: floor } : {}) } }}>{shortName(p.n) || noun(lang, [p.c], 1)}</What></span><span className="text-[12.5px] text-[var(--text-dim)] text-right"><span aria-hidden>{MARK[o.state]} </span>{words[o.state]} · {day(o.since.day)}</span></li> }}</Some>{rest > 0 && <p className={`mt-1 ${dim}`}>{many('Of {{n}} more nobody had said anything/Of {{n}} more nobody had said anything', rest)}</p>}</>
  }
  const done = (x: BuiltThen): React.ReactNode => {
    const name = [chainText(r, project, { stream: x.stream }), x.d && (localDayOf(x.d.at) > s.day ? t('counted on {{label}}, that came later, on {{day}}', { label: x.d.label, day: day(localDayOf(x.d.at)) }) : t('counted on {{label}}', { label: x.d.label }))].filter(Boolean).join(' · '), floors = x.floors?.filter((f) => f.pieces.some((p) => x.of.has(p.g)))
    const n = { done: 0, part: 0, none: 0 }; for (const o of x.of.values()) n[o.state]++
    /** The first number says of how many. */
    const sum = (c: Record<BuiltState, number>, all?: number): string => (['done', 'part', 'none'] as const).filter((k) => c[k]).map((k, i) => `${words[k]}: ${all !== undefined && !i ? t('{{n}} of {{all}}', { n: fmtInt(c[k]), all: fmtInt(all) }) : fmtInt(c[k])}`).join(' · ')
    return (
      <div key={x.stream} data-testid="day-done">
        {name && <p className="text-[14px] [overflow-wrap:anywhere]">{name}</p>}
        {floors ? floors.map((f) => { const c = tallyOf(f.pieces, x.of); return <Fold key={f.name} title={f.name || t('Without a storey')} side={sum(c, f.pieces.length)}>{pieces(x, f.pieces, f.name)}</Fold> })
          : <p className={dim}>{sum(n)}. {t('How many pieces there are is not known here: that version has not been read in this browser.')}</p>}
        {!!x.away?.length && <p className={`mt-1 ${dim}`}>{many('{{n}} built piece is not in that version: {{names}}/{{n}} built pieces are not in that version: {{names}}', x.away.length, { n: fmtInt(x.away.length), names: listText(lang, [...x.away.slice(0, 5).map((q) => shortName(q.n) || noun(lang, [q.c], 1)), ...(x.away.length > 5 ? ['…'] : [])]) })}</p>}
        {x.lost > 0 && <p className={`mt-1 ${dim}`}>{many('{{n}} piece that was built cannot be found in that version/{{n}} pieces that were built cannot be found in that version', x.lost)}</p>}
      </div>
    )
  }
  const plan = (v: Valid): React.ReactNode => <li key={v.o.id} className="text-[14px] [overflow-wrap:anywhere]">{v.o.name} {v.doubt && <span className={dim}>{v.doubt === 'before' ? t('did not count yet') : v.who === v.o ? t('nobody has said since when it counts') : t('or perhaps {{name}} already: nobody has said since when it counts', { name: v.who.name })}</span>}</li>

  const { plans, issues: is, floors, gaps } = s
  return (
    <div className="mt-1">
      {s.models.length > 0 && <Part title={t('Models')}><ul className="grid gap-3 sm:grid-cols-2">{s.models.map(model)}</ul></Part>}
      {!!s.built?.lines.length && <Part title={t('What is built')}>{built ? <div className="space-y-3">{built.map(done)}</div> : <p role="status" className={dim}>{t('Counting…')}</p>}</Part>}
      {!!is && is.open.length + is.closed.length + is.aside.length > 0 && <Part title={t('Issues')}>
        {is.open.length > 0 && <Fold title={many('{{n}} open/{{n}} open', is.open.length)}>{issues(is.open)}</Fold>}
        {is.closed.length > 0 && <Fold title={many('{{n}} closed/{{n}} closed', is.closed.length)}>{is.unsure.length > 0 && <p className={`mb-1 ${dim}`}>{many('Of {{n}} it is not known since when/Of {{n}} it is not known since when', is.unsure.length)}</p>}{issues(is.closed)}</Fold>}
        {is.aside.length > 0 && <Fold title={t('Issues of options that do not count: {{n}}', { n: fmtInt(is.aside.length) })}>{issues(is.aside)}</Fold>}
      </Part>}
      {!!plans?.length && <Part title={t('Plans')}><ul className="space-y-1">{plans.map(plan)}</ul></Part>}
      {!!floors?.length && <Part title={t('Last photo of each floor')}>
        {gaps!.length > 0 && <ul data-testid="day-gaps" className="mb-2 rounded-[8px] bg-[var(--surface-2)] px-3 py-2 text-[14px]">{gaps!.map((f) => <li key={f.key}>{many('No photos of {{floor}} for {{n}} day./No photos of {{floor}} for {{n}} days.', f.ago, { floor: f.name })}</li>)}</ul>}
        <ul>{floors.map((f) => <li key={f.key} className="flex flex-wrap items-baseline gap-x-2 text-[14px]"><span className="[overflow-wrap:anywhere]">{f.name}</span>{f.ago ? <button type="button" className={`${link} !text-[13px]`} onClick={() => onDay(f.last)} aria-label={`${f.name}: ${day(f.last)}`}>{day(f.last)} · {agoText({ t, many }, f.ago)}</button> : <span className={`${dim} min-h-[28px] pt-1`}>{agoText({ t, many }, 0)}</span>}</li>)}</ul>
      </Part>}
    </div>
  )
}
