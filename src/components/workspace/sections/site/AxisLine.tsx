// Where along the axis: what was pressed, said as it is painted on the ground,
// and the other way round: a number, and the plan goes there.

import { useState } from 'react'
import { alongOf, lengthOf, pointAt, readStation, saidAt, spanOf, stationText, whereSays, type Axis } from '../../../../lib/evidence/axis'
import type { NoAxis } from '../../../../lib/evidence/axis-read'
import type { PlanPoint } from '../../../../lib/evidence/types'
import { inputClass, Quiet } from '../../ui'
import type { AxisDrawn } from './AxisOn'
import { FoundList, findThings, type Found } from './Find'
import { distance, metres } from './words'
import { useS } from './strings'

type T = ReturnType<typeof useS>['t']
const NONE: readonly Found[] = []
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
const says = (a: Axis, m: number, lang: string, digits = 0): string => { const s = saidAt(a, m); return `${stationText(s.says, lang, digits)}${s.tag ? ` ${s.tag}` : ''}` }

/** Of a place: its number and its side. What is before or after the axis has no number painted. */
export function placeSaid(a: Axis, p: readonly [number, number], t: T, lang: string, /** In a table, that says once where one looks. */ short = false): string {
  const at = alongOf(a, p)[0], end = lengthOf(a); if (!at) return ''
  if (at.past) { const start = at.past === 'start'; const v = { m: metres(start ? -at.m : at.m - end, lang), pk: says(a, start ? 0 : end, lang) }; return start ? t('{{m}} before the axis begins, which is at {{pk}}', v) : t('{{m}} after the axis ends, which is at {{pk}}', v) }
  return sideSaid(a, says(a, at.m, lang, 1), at.off, t, lang, short)
}
/** Which way a camera looks, as somebody on the bridge would say it: `deg` clockwise from the y of the project. */
export function aimSaid(a: Axis, p: readonly [number, number], deg: number, t: T, lang: string): string {
  const at = alongOf(a, p)[0], end = lengthOf(a); if (!at || at.past) return ''
  const [x, y] = pointAt(a, Math.max(0, at.m - 0.5)), [u, v] = pointAt(a, Math.min(end, at.m + 0.5)), way = (Math.atan2(u - x, v - y) * 180) / Math.PI, off = ((((deg - way) % 360) + 540) % 360) - 180
  return Math.abs(off) <= 45 ? t('Along the axis, towards {{to}}', { to: towards(a, lang) }) : Math.abs(off) >= 135 ? t('Along the axis, towards {{to}}', { to: says(a, 0, lang) }) : off > 0 ? t('Across the axis, towards the right side') : t('Across the axis, towards the left side')
}
/** Where one looks to say left and right. */
export const towards = (a: Axis, lang: string): string => a.facing || says(a, lengthOf(a), lang)
function sideSaid(a: Axis, pk: string, off: number, t: T, lang: string, short: boolean): string {
  if (Math.abs(off) < 0.05) return t('{{pk}}, on the axis', { pk })
  const v = { pk, m: distance(Math.abs(off), lang), to: towards(a, lang) }
  if (short) return off > 0 ? t('{{pk}}, {{m}} to the right', v) : t('{{pk}}, {{m}} to the left', v)
  return off > 0 ? t('{{pk}}, {{m}} to the right of the axis when you look towards {{to}}', v) : t('{{pk}}, {{m}} to the left of the axis when you look towards {{to}}', v)
}
/** Of something that is not there any more: the numbers it had. */
export function wasSaid([a, b, off]: readonly [number, number, number], t: T, lang: string): string {
  const pk = b - a < 1 ? stationText((a + b) / 2, lang, 1) : t('from {{a}} to {{b}}', { a: stationText(a, lang, 1), b: stationText(b, lang, 1) }), v = { pk, m: distance(Math.abs(off), lang) }
  return Math.abs(off) < 0.05 ? t('{{pk}}, on the axis', { pk }) : off > 0 ? t('{{pk}}, {{m}} to the right', v) : t('{{pk}}, {{m}} to the left', v)
}
/** Of an element: from where to where it goes. */
export function spanSaid(a: Axis, xy: ArrayLike<number>, t: T, lang: string, short = false): string {
  const s = spanOf(a, xy); if (!s) return ''
  return sideSaid(a, s.to - s.from < 1 ? says(a, (s.from + s.to) / 2, lang, 1) : t('from {{a}} to {{b}}', { a: says(a, s.from, lang, 1), b: says(a, s.to, lang, 1) }), s.off, t, lang, short)
}

export default function AxisLine({ axes, chosen, onChoose, declared, hand = false, off = '', onEdit, not, at, onGo, things = NONE, onThing, lang }: { /** What can be asked for by its name. */ things?: readonly Found[]; onThing?: (x: Found) => void; axes: readonly AxisDrawn[]; chosen: AxisDrawn | null; onChoose: (id: string) => void; /** Its file says its numbers. */ declared: boolean; /** It was drawn by a person. */ hand?: boolean; /** Its numbers and its line do not agree. */ off?: string; onEdit?: () => void; not: ReadonlyArray<{ name: string; why: NoAxis }>; /** What was pressed. */ at: PlanPoint | null; onGo: (p: PlanPoint) => void; lang: string }) {
  const { t, many } = useS(), [text, setText] = useState(''), [answer, setAnswer] = useState<{ said: string; ms: number[]; found?: Found[] } | null>(null)
  const go = (m: number): void => { const [x, y] = pointAt(chosen!.axis, m); setAnswer(null); onGo({ x, y }) }
  const look = (): void => {
    const a = chosen!.axis, n = readStation(text), ends = { a: says(a, 0, lang), b: says(a, lengthOf(a), lang) }
    if (n === null) {
      const found = findThings(things, text); if (found.length === 1 && onThing) { setAnswer(null); onThing(found[0]); return } if (found.length) { setAnswer({ said: many('{{n}} thing is called like that/{{n}} things are called like that', found.length), ms: [], found }); return }
      // 10520 is how it is typed in a hurry. It is asked, because it can also be a number of something.
      const bare = /^\s*(\d{4,7})\s*$/.exec(text), maybe = bare ? whereSays(a, Number(bare[1])) : []; if (maybe.length) { setAnswer({ said: t('Is it {{pk}}?', { pk: stationText(Number(bare![1]), lang) }), ms: maybe }); return }
      setAnswer({ said: t('That could not be read. Write it like {{pk}}.', { pk: stationText(saidAt(a, lengthOf(a) / 2).says, lang) }), ms: [] }); return
    }
    const ms = whereSays(a, n), pk = stationText(n, lang, Number.isInteger(n) ? 0 : 1)
    if (ms.length === 1) { go(ms[0]); return }
    setAnswer({ said: ms.length ? t('{{pk}} is in {{n}} places of this axis:', { pk, n: ms.length }) : t('{{pk}} is not on this axis, that goes from {{a}} to {{b}}.', { pk, ...ends }), ms })
  }
  return (
    <div data-testid="site-axis" className="mt-3">
      {chosen && <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); look() }}>
        {axes.length > 1 && <select aria-label={t('Axis')} value={chosen.id} onChange={(e) => { setAnswer(null); onChoose(e.target.value) }} className={`${inputClass} !w-auto max-w-[240px]`}>{axes.map((a, i) => <option key={a.id} value={a.id}>{a.axis.name || `${t('Axis')} ${i + 1}`}</option>)}</select>}
        <input value={text} onChange={(e) => { setText(e.target.value); setAnswer(null) }} aria-label={things.length ? t('Go to a point of the axis, or to a thing by its name') : t('Go to a point of the axis')} placeholder={stationText(saidAt(chosen.axis, lengthOf(chosen.axis) / 2).says, lang)} className={`${inputClass} !w-[132px] sm:!w-[170px]`} />
        <Quiet type="submit" disabled={!text.trim()} className="!h-[44px] sm:!h-[34px]">{t('Go there')}</Quiet>
        {hand && <Quiet type="button" onClick={onEdit} className="!h-[44px] sm:!h-[34px]">{t('Correct the axis')}</Quiet>}
        {at && <p data-testid="site-along" role="status" className="basis-full sm:basis-auto text-[14px] tabular-nums">{placeSaid(chosen.axis, [at.x, at.y], t, lang)}</p>}
      </form>}
      {answer && <p role="status" data-testid="site-axis-answer" className="mt-1.5 text-[13.5px]">{answer.said}{answer.ms.map((m) => <button key={m} type="button" onClick={() => go(m)} className={`ml-2 min-h-[44px] sm:min-h-[26px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('at {{m}} from where it begins', { m: metres(m, lang) })}</button>)}</p>}
      {answer?.found && onThing && <FoundList list={answer.found} onPick={(x) => { setAnswer(null); onThing(x) }} />}
      {off && <p data-testid="site-axis-off" className="mt-1.5 text-[13px] text-[var(--text-dim)]">{off}</p>}
      {chosen && !declared && <p className="mt-1.5 text-[13px] text-[var(--text-dim)]">{hand ? t('Nobody has said which number this axis begins with: they are counted from where it begins.') : t('The file does not say the numbers of this axis: they are counted from where it begins.')}</p>}
      {not.map((x, i) => <p key={i} className="mt-1.5 text-[13px] text-[var(--text-dim)]">{x.why === 'broken' ? t('The axis {{name}} is not drawn: its stretches do not follow one another in the file.', { name: x.name || '–' }) : x.why === 'curve' ? t('The axis {{name}} is not drawn: it has a kind of curve that cannot be calculated yet.', { name: x.name || '–' }) : t('The axis {{name}} is not drawn: the file does not say its line on the plan.', { name: x.name || '–' })}</p>)}
    </div>
  )
}
