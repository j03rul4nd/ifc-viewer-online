// One solution, from top to bottom. The rows are the same in all of them, so
// they are read across on a big screen and one under another on a phone.

import { useMemo, useState } from 'react'
import { Fold, Quiet, fmtInt } from '../../../ui'
import { wsLocale } from '../../../i18n'
import { shortDay } from '../../../dates'
import { useRuleTitle } from '../plain-rule'
import type { Marked } from '../../../../../lib/covers/recipes'
import { type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { costOf, lineChanged, moneyText, roundCost } from '../../../../../lib/workspace/round/cost'
import type { AcceptedLine } from '../../../../../lib/workspace/round-send/accepted'
import { classText } from '../../../../../lib/workspace/round-send/minutes'
import { openWorkspace } from '../../MyChecklist'
import Prices from '../cost/Prices'
import { useS } from '../send/strings'
import { many, useR } from '../strings'
import { roundPath } from '../view'
import { whyText } from '../words'
import { Cell, Count, Dim, Link, Waiting, whyPieces } from './Cell'
import ClashCell, { type Seen } from './ClashCell'
import { piecesOf, problemsAlone, problemsOf, unknownOf } from './facts'
import type { Lane } from './lanes'
import Picture from './Picture'
import { useO } from './strings'
import type { Got } from './useAgainst'
import { cap, fromText, letterText } from './words'

export type List = 'only' | 'both' | 'without' | 'unknown' | 'pieces' | 'amounts'
export interface ColumnProps {
  project: Project
  d: Delivery
  /** The ones on the screen whose file is here, for a picture from the same place. */
  all: Delivery[]
  /** What each option has different, for the pictures. */
  marks?: Marked
  /** How it stands beside the others. */
  className: string
  /** Null: it is the current version. */
  lane: Lane | null
  current?: Delivery
  got: Got | null
  accepted: readonly (AcceptedLine & { label: string })[]
  /** Of any round that is done: to write the prices of what there is. */
  priced: Got | null
  again: () => void
  onList: (l: List, /** In 3D from the start. */ inside?: boolean) => void
  onDecide: () => void
  onDescribe: () => void
  onSeen: (id: string, s: Seen) => void
  /** Of one of the ones beside it not all the problems are listed. */
  cut: boolean
  /** So many problems are in all of them: it is said once, over the columns. */
  common: number | null
}

export default function Column({ project: p, d, all, marks, lane, current, got, accepted, priced, className, again, onList, onDecide, onDescribe, onSeen, cut, common }: ColumnProps) {
  const o = useO(), r = useR(), { tr } = useS(), lang = wsLocale(), rule = useRuleTitle(), [asking, setAsking] = useState(false), round = got?.is === 'done' ? got.round : null, base = current?.label ?? '', name = lane ? letterText(r, lane) : d.label
  const alone = problemsAlone(d, cut), names = (k: number): React.ReactNode => k > 0 && <Dim>{many(r('And {{n}} repeated name, that is seldom a fault/And {{n}} repeated names, that are seldom a fault'), k, lang)}</Dim>, problems = round && problemsOf(round), lost = round && unknownOf(d, round), pieces = round && piecesOf(round), wait = got && got.is !== 'done' ? <Waiting got={got} o={o} again={again} /> : null, n = (s: string, k: number): string => many(s, k, lang)
  const lines = useMemo(() => (round?.quantities && !round.model.failure ? (roundCost(round, p.prices).cost ?? costOf(round.quantities, undefined)).lines.filter(lineChanged) : null), [round, p.prices]), money = round && roundCost(round, p.prices)
  const num = (x: number, digits = 0): string => `${x > 0 ? '+' : '−'}${Math.abs(x).toLocaleString(lang, { maximumFractionDigits: digits })}`
  const prices = priced?.is === 'done' && priced.round.quantities ? costOf(priced.round.quantities, undefined).lines : null, unknown = pieces && !pieces.known && current ? whyPieces(o, pieces, d, current) : ''
  return (
    <article data-testid={lane ? 'solution-option' : 'solution-current'} aria-label={name} className={`min-w-0 ${className}`}>
      <Picture project={p} d={d} all={all} marks={marks} got={got} pieces={pieces} name={name} onOpen={() => onList('pieces', true)} />
      <div className="pt-3 pb-3">
        <h2 className="text-[17px] font-semibold [overflow-wrap:anywhere]">{name} <span className="font-normal text-[13px] text-[var(--text-dim)]">{lane ? [lane.versions.length > 1 && o('version {{n}}', { n: lane.versions.length }), shortDay(d.at)].filter(Boolean).join(' · ') : `${o('Current version')} · ${shortDay(d.at)}`}</span></h2>
        {lane && <>
          <p className="mt-0.5 text-[14px] [overflow-wrap:anywhere]">{lane.line?.name ? `«${lane.line.name}»` : o('Nobody has said what it tries.')}</p>
          <Dim>{cap([lane.line?.who?.trim() || o('Nobody has said who draws it'), fromText(o, lane)].join(' · '))}</Dim>
          <Link onClick={onDescribe}>{lane.line?.name && lane.line.who ? o('Change') : o('Say what it tries and who draws it')}</Link>
        </>}
      </div>
      <Cell id="problems" label={o('Problems')}>
        {!lane || !current ? <><Count main n={alone.n} text={o('in all')} onOpen={() => openWorkspace(roundPath(p.id, d.id))} />{names(alone.names)}</> : wait ?? (problems && <>
          <Count main n={problems.only} text={o('that {{label}} does not have', { label: base })} onOpen={() => onList('only')} />
          {problems.both !== common && <Count n={problems.both} text={o('that {{label}} has too', { label: base })} onOpen={() => onList('both')} />}
          <Count n={problems.without} text={many(o('of {{label}} is not in it/of {{label}} are not in it'), problems.without, lang, { label: base })} onOpen={() => onList('without')} />
          {problems.unknown > 0 && lost && <>{lost.own > 0 && <Count n={lost.own} text={o('nobody can compare')} onOpen={() => onList('unknown')} />}{lost.other > 0 && <Count n={lost.other} text={o('of {{label}} that nobody can compare', { label: base })} onOpen={() => onList('unknown')} />}{problems.why && <Dim>{whyText(r, problems.why)}</Dim>}</>}
          {names(problems.names)}
        </>)}
        {accepted.length > 0 && <Fold label={n(o('{{n}} of them is accepted in the current version/{{n}} of them are accepted in the current version'), accepted.reduce((k, x) => k + x.n, 0))} testid="accepted-there"><ul className="space-y-2 text-[13px]">{accepted.slice(0, 8).map((x, i) => <li key={i}>{fmtInt(x.n)} · {x.rule ? rule(x.rule) : ''}<span className="block text-[var(--text-dim)]">{x.why ? o('accepted in {{label}} by {{who}}, because «{{why}}»', { label: x.label, who: x.by, why: x.why }) : o('accepted in {{label}} by {{who}}', { label: x.label, who: x.by })}</span></li>)}{accepted.length > 8 && <li>{o('and {{n}} more', { n: accepted.length - 8 })}</li>}</ul></Fold>}
      </Cell>
      <ClashCell project={p} d={d} current={lane ? current : undefined} onSeen={onSeen} />
      <Cell id="pieces" label={o('Pieces')}>
        {!lane || !current ? <Dim>{current && priced?.is === 'done' && !priced.round.model.failure ? o('{{n}} pieces. The others are compared with them.', { n: fmtInt(priced.round.model.elements.before) }) : o('The others are compared with it.')}</Dim> : wait ?? (!pieces ? null : !pieces.known ? <p>{unknown}</p> : <>
          {pieces.least && <Dim>{o('at least')}</Dim>}
          {pieces.n ? <Count main n={pieces.n} text={many(o('different from {{label}}/different from {{label}}'), pieces.n, lang, { label: base })} onOpen={() => onList('pieces')} /> : pieces.data + pieces.rest > 0 ? null : <p>{pieces.all ? o('The same as {{label}}.', { label: base }) : pieces.lost ? many(o('It is not known which ones are different: {{n}} could not be recognised./It is not known which ones are different: {{n}} could not be recognised.'), pieces.lost, lang) : lines?.length ? o('It is not known which ones are different, and the quantities are not the same.') : o('No difference was seen, but not everything could be compared.')}</p>}
          {pieces.n > 0 && <Dim>{o('{{a}} more, {{b}} fewer', { a: fmtInt(pieces.added), b: fmtInt(pieces.removed) })}{!pieces.all && `. ${o('Not everything could be compared.')}`}</Dim>}
          {pieces.data > 0 && <Count n={pieces.data} text={o('where only their data changes')} onOpen={() => onList('pieces')} />}
          {pieces.rest > 0 && <Link onClick={() => onList('pieces')}>{`${o('Openings, storeys and connections that are not the same')}: ${fmtInt(pieces.rest)}`}</Link>}
          {!!pieces.moved && <Dim>{o('All of it is {{d}} m from the place of {{label}}.', { d: pieces.moved.toLocaleString(lang, { maximumFractionDigits: 2 }), label: base })}</Dim>}
          {!!pieces.turned && <Dim>{r('The whole model turned {{deg}}. That is not counted element by element.', { deg: `${pieces.turned.toLocaleString(lang, { maximumFractionDigits: 1 })}°` })}</Dim>}
        </>)}
      </Cell>
      <Cell id="amounts" level={!lane} label={o('Quantities')}>
        {!lane || !current ? <Dim>{o('The others are measured against it.')}</Dim> : wait ?? (unknown ? <p>{unknown}</p> : !lines ? <p>{o('They were not measured.')}</p> : !lines.length ? <p>{o('The same as {{label}}.', { label: base })}</p> : <>
          <ul className="space-y-0.5">{[...lines].sort((a, b) => Math.abs(b.volumeAfter - b.volumeBefore) - Math.abs(a.volumeAfter - a.volumeBefore)).slice(0, 3).map((l) => { const c = l.countAfter - l.countBefore, v = l.volumeAfter - l.volumeBefore, sure = !l.missing.before && !l.missing.after; return <li key={l.ifcClass} className="tabular-nums">{classText(tr, l.ifcClass)} <span className="text-[var(--text-dim)]">{[c !== 0 && num(c), sure ? Math.abs(v) >= 0.01 && `${num(v, 2)} m³` : o('volume not measured in all')].filter(Boolean).join(' · ')}</span></li> })}</ul>
          <Link onClick={() => onList('amounts')}>{lines.length > 3 ? o('See all: {{n}}', { n: lines.length }) : o('See them')}</Link>
        </>)}
      </Cell>
      <Cell id="cost" level={!lane && !!p.prices} label={o('Cost')}>
        {!p.prices ? (!lane ? <><p>{o('Nobody has written the prices of this project.')}</p>{prices && prices.length > 0 && <Link onClick={() => setAsking(true)}>{o('Write the prices')}</Link>}</> : <Dim>{o('It is not known: there are no prices.')}</Dim>)
          : !lane || !current ? <Dim>{o('The others are measured against it.')}</Dim> : wait ?? (!money ? null : !money.cost ? (money.why === 'no-model' ? <p>{unknown || o('It is not known: the quantities were not measured.')}</p> : <p>{o('It is not known: part of a file could not be read.')}</p>) : money.cost.total === null ? <p>{lines?.length ? o('It is not known: nothing of what changes has a price and a measure.') : o('The same as {{label}}.', { label: base })}</p> : <>
            <button type="button" onClick={() => onList('amounts')} className="block min-h-[44px] sm:min-h-[26px] text-left rounded-[4px] underline decoration-[var(--border-strong)] underline-offset-[4px] hover:decoration-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><span className="text-[20px] leading-[1.2] font-semibold tabular-nums">{moneyText(money.cost.total, money.cost.currency, lang)}</span> {o('against {{label}}', { label: base })}</button>
            <Dim>{money.cost.left > 0 ? n(o('An estimate. {{n}} kind of piece that changes is not in it./An estimate. {{n}} kinds of piece that change are not in it.'), money.cost.left) : o('An estimate, with the prices of the project.')}</Dim>
          </>)}
      </Cell>
      <div className="pt-4 border-t border-[var(--border)]"><Quiet className="w-full !h-[44px] !text-[14px]" onClick={onDecide}>{lane ? o('This is the one') : o('We keep the current one')}</Quiet></div>
      {asking && prices && <Prices project={p} lines={prices} onClose={() => setAsking(false)} />}
    </article>
  )
}
