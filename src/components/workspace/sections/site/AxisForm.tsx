// An axis drawn by hand: its points on the plan, and what the ground says there.

import { useState } from 'react'
import { lengthOf, readStation, stationText } from '../../../../lib/evidence/axis'
import { apart, handAxis, type HandAxis } from '../../../../lib/evidence/axis-hand'
import type { PlanPoint } from '../../../../lib/evidence/types'
import { inputClass, Primary, Quiet } from '../../ui'
import HelpButton from '../../help/HelpButton'
import { EXAMPLES } from '../../../../lib/workspace/help/entries'
import { useS } from './strings'

/** To the metre, however long: two lengths are compared here. */
const exact = (n: number, lang: string): string => new Intl.NumberFormat(lang, { style: 'unit', unit: 'meter', maximumFractionDigits: 0 }).format(n)

export const apartSaid = (far: { said: number; drawn: number }, t: ReturnType<typeof useS>['t'], lang: string): string => t('Between the two numbers there are {{a}}, and the drawn line measures {{b}}. The numbers are counted from point 1, so at the other end they will not agree.', { a: exact(far.said, lang), b: exact(far.drawn, lang) })
export interface Lining { id: string | null; name: string; facing: string; first: string; last: string; points: PlanPoint[]; level: string }
export const liningOf = (a: HandAxis & { id: string }, lang: string): Lining => { const say = (n: number | null): string => (n === null ? '' : stationText(n, lang, Number.isInteger(n) ? 0 : 3)); return { id: a.id, name: a.name, facing: a.facing, first: say(a.first), last: say(a.last), points: a.path.map(([x, y]) => ({ x, y })), level: a.level } }
/** Null: it cannot be kept as it is. */
export function madeOf(v: Lining): HandAxis | null {
  const first = v.first.trim() ? readStation(v.first) : null, last = v.last.trim() ? readStation(v.last) : null, path = v.points.map((p): [number, number] => [p.x, p.y])
  if ((v.first.trim() && first === null) || (v.last.trim() && (last === null || first === null || last === first)) || path.length < 2) return null
  const made: HandAxis = { name: v.name.trim(), facing: v.facing.trim(), path, first, last, level: v.level }
  return lengthOf(handAxis(made)) > 0.5 ? made : null
}

export default function AxisForm({ v, onChange, onKeep, onLeave, onOff, lang }: { v: Lining; onChange: (v: Lining) => void; onKeep: (made: HandAxis) => void; onLeave: () => void; onOff?: () => void; lang: string }) {
  const { t } = useS(), [left, setLeft] = useState<{ first?: true; last?: true }>({}), made = madeOf(v), far = made && apart(made)
  const bad = (k: 'first' | 'last'): string => (!left[k] || !v[k].trim() ? '' : readStation(v[k]) === null ? t('That could not be read. Write it like {{pk}}.', { pk: EXAMPLES.station }) : k === 'last' && !v.first.trim() ? t('Say also the number of point 1.') : k === 'last' && readStation(v.last) === readStation(v.first) ? t('It is the same number as point 1.') : '')
  const field = (k: 'first' | 'last', label: string): JSX.Element => { const wrong = bad(k); return <div data-help-host className="mt-3 text-[14px]"><span className="flex items-center gap-1"><label htmlFor={`axis-${k}`}>{label}</label>{k === 'first' && <HelpButton id="station" name={label} />}</span><input id={`axis-${k}`} value={v[k]} onChange={(e) => onChange({ ...v, [k]: e.target.value })} onBlur={() => setLeft({ ...left, [k]: true })} aria-invalid={!!wrong} placeholder={EXAMPLES.station} maxLength={20} className={`${inputClass} mt-1 !w-[160px] block`} />{wrong && <span role="alert" className="mt-1 block text-[13.5px] text-[var(--error)]">{wrong}</span>}</div> }
  const h = '!h-[44px] sm:!h-[34px]'
  return (
    <form data-testid="site-lining" onSubmit={(e) => { e.preventDefault(); if (made) onKeep(made); else setLeft({ first: true, last: true }) }}>
      <p className="text-[16px] font-medium">{t('Press where the axis goes, from where it begins to where it ends')}</p>
      <p role="status" className="mt-1 text-[14px] text-[var(--text-dim)]">{v.points.length > 1 ? t('{{n}} points, {{m}}', { n: v.points.length, m: exact(lengthOf({ path: v.points.map((p) => [p.x, p.y, null]) }), lang) }) : t('In a curve, more points: it goes straight from one to the next.')}</p>
      {v.points.length > 0 && <Quiet type="button" className={`${h} mt-2`} onClick={() => onChange({ ...v, points: v.points.slice(0, -1) })}>{t('Take the last point back')}</Quiet>}
      {field('first', t('Which number does point 1 have?'))}
      {!v.first.trim() && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('If you do not know, it is counted from 0+000.')}</p>}
      {field('last', t('And the last one, if you know it?'))}
      {far && <p data-testid="site-lining-apart" role="status" className="mt-2 text-[14px]">{apartSaid(far, t, lang)}</p>}
      <label className="mt-3 block text-[14px]">{t('Where does it go? To say left and right')}<input value={v.facing} onChange={(e) => onChange({ ...v, facing: e.target.value })} maxLength={60} className={`${inputClass} mt-1 w-full max-w-[320px]`} /></label>
      <label className="mt-3 block text-[14px]">{t('Name of the axis, if it has one')}<input value={v.name} onChange={(e) => onChange({ ...v, name: e.target.value })} maxLength={80} className={`${inputClass} mt-1 w-full max-w-[320px]`} /></label>
      <div className="mt-3 flex flex-wrap gap-2"><Primary type="submit" className={h} disabled={v.points.length < 2}>{t('Keep the axis')}</Primary><Quiet type="button" className={h} onClick={onLeave}>{t('Leave it')}</Quiet>{onOff && <Quiet type="button" className={h} onClick={onOff}>{t('Take the axis off')}</Quiet>}</div>
    </form>
  )
}
