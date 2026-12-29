// What the weather will be in the place of the project, day by day, and what
// somebody does not want to go over. It only compares: whether the work can be
// done is not said, because we do not know it. docs/OWN_RESOURCES.md.

import { TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CREDIT, CREDIT_AT, LICENCE_AT, type NoForecast } from '../../../../../lib/evidence/weather/ask'
import { limitIn, overOf, type Limits, type Over } from '../../../../../lib/evidence/weather/days'
import { shortMoment } from '../../../dates'
import { TextField } from '../../../kit/Fields'
import { Primary, Quiet } from '../../../ui'
import { link } from './Rows'
import { dayText, useP } from './strings'
import { coldText, rainText, windText, type Weather as Known } from './useWeather'

export default function Weather({ w, looks, onLimits, onPlace }: { w: Known; looks: boolean; /** False: it could not be kept. */ onLimits: (l: Limits) => Promise<boolean>; onPlace: () => void }) {
  const p = useP(), { t, lang } = p, f = w.forecast, old = !!f && Date.parse(f.until) <= Date.now()
  const why: Record<NoForecast, string> = { offline: t('There is no connection now.'), silent: t('MET Norway does not answer. Try again in a while.'), refused: t('MET Norway asks to wait. Try again in a while.'), strange: t('What MET Norway answered could not be read.') }
  if (w.place === undefined) return <p role="status" className="px-4 pb-3 text-[13px] text-[var(--text-dim)]">{t('Looking for where the project is')}</p>
  if (!w.place || w.place === 'doubt') return (
    <div className="px-4 pb-3 grid gap-3 justify-items-start text-[13px] leading-snug">
      <p>{w.place ? t('Its model says a place that programs write by themselves. Say where the project is, and its weather can be asked for.') : t('It is not known where the project is. Say it, and its weather can be asked for.')}</p>
      {!looks && <Primary onClick={onPlace}>{t('Say where it is')}</Primary>}
    </div>)
  return (
    <div data-testid="weather" className="px-4 pb-3 grid gap-4 text-[13px] leading-snug">
      {f && (
        <table className="w-full tabular-nums">
          <thead><tr className="text-left text-[12px] text-[var(--text-dim)]">{[t('Day'), t('Rain'), t('Wind'), t('Lowest')].map((h) => <th key={h} scope="col" className="pb-1 pr-2 font-normal">{h}</th>)}</tr></thead>
          <tbody>{f.days.map((d) => {
            const over = overOf(d, w.limits), cell = (k: Over, text: string, more = ''): JSX.Element => <td data-over={over.includes(k) || undefined} className={`py-1.5 pr-2 align-top ${over.includes(k) ? 'font-semibold' : ''}`}><span className="inline-flex items-center gap-1 whitespace-nowrap">{over.includes(k) && <TriangleAlert size={12} role="img" aria-label={t('Over what you wrote')} className="shrink-0 text-[var(--warn)]" />}{text}</span>{more && <span className="block text-[12px] font-normal text-[var(--text-dim)]">{more}</span>}</td>
            return <tr key={d.day} className="border-t border-[var(--hair,var(--border))]">
              <th scope="row" className="py-1.5 pr-2 text-left align-top font-normal">{dayText(d.day, lang)}{d.hours < 24 && <span className="block text-[12px] text-[var(--text-dim)]">{t('{{n}} of its 24 hours', { n: d.hours })}</span>}</th>
              {cell('rain', d.rain === null ? '–' : rainText(d.rain, lang))}
              {cell('wind', d.wind === null ? '–' : windText(d.wind, lang), d.gust !== null && d.gust !== d.wind ? t('gusts {{n}}', { n: d.gust }) : '')}
              {cell('low', d.low === null ? '–' : coldText(d.low, lang))}
            </tr> })}</tbody>
        </table>)}
      {!f && <p>{t('Rain, wind and cold of the next days, as MET Norway sees them. To ask, the place of the project is sent to it, to about 1 km.')}</p>}
      {w.failed && <p role="alert" className="text-[var(--danger)]">{why[w.failed]}</p>}
      {(!f || old) && <div>{f ? <Quiet disabled={w.asking} onClick={w.ask}>{w.asking ? t('Asking') : t('Ask again')}</Quiet> : <Primary disabled={w.asking} onClick={w.ask}>{w.asking ? t('Asking') : t('Ask for the forecast')}</Primary>}</div>}
      {f && <LimitFields limits={w.limits} looks={looks} onLimits={onLimits} />}
      {f && <p className="text-[12px] text-[var(--text-dim)]">
        {t('Forecast of {{day}}', { day: shortMoment(f.at) })}, <a className={link} href={CREDIT_AT} target="_blank" rel="noreferrer">{CREDIT}</a> (<a className={link} href={LICENCE_AT} target="_blank" rel="noreferrer">CC BY 4.0</a>). {t('The days go by the clock of this computer.')}
      </p>}
    </div>
  )
}

const FIELDS: readonly Over[] = ['rain', 'wind', 'low'], UNIT: Record<Over, string> = { rain: 'mm', wind: 'km/h', low: '°C' }
function LimitFields({ limits, looks, onLimits }: { limits: Limits; looks: boolean; onLimits: (l: Limits) => Promise<boolean> }) {
  const { t } = useP(), said = JSON.stringify(limits), say = (l: Limits): Record<Over, string> => ({ rain: String(l.rain ?? ''), wind: String(l.wind ?? ''), low: String(l.low ?? '') }), [text, setText] = useState(() => say(limits)), [lost, setLost] = useState(false)
  useEffect(() => setText(say(JSON.parse(said) as Limits)), [said])
  const name: Record<Over, string> = { rain: t('Rain over'), wind: t('Wind over'), low: t('Colder than') }
  const keep = (k: Over): void => {
    const s = text[k].trim(), n = s ? limitIn(k, s) : null; if ((s && n === null) || (n ?? undefined) === limits[k]) return
    const next = { ...limits }; if (n === null) delete next[k]; else next[k] = n
    void onLimits(next).then((ok) => setLost(!ok))
  }
  if (looks) return FIELDS.some((k) => limits[k] !== undefined) ? <p>{t('Marked')}: {FIELDS.filter((k) => limits[k] !== undefined).map((k) => `${name[k]} ${limits[k]} ${UNIT[k]}`).join(' · ')}</p> : null
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-[13px] font-medium">{t('Mark the days with')}</legend>
      <div className="grid grid-cols-3 gap-2">{FIELDS.map((k) => <TextField key={k} label={`${name[k]} (${UNIT[k]})`} inputMode={k === 'low' ? 'text' : 'decimal'} value={text[k]} onChange={(v) => setText((x) => ({ ...x, [k]: v }))} onBlur={() => keep(k)} onKeyDown={(e) => { if (e.key === 'Enter') keep(k) }} check={(v) => (v.trim() && limitIn(k, v) === null ? t('Write a number') : null)} />)}</div>
      <p className="text-[12px] text-[var(--text-dim)]">{t('They are marked here and on the bar. Whether the work can be done is for you to say.')}</p>
      {lost && <p role="alert" className="mt-1 text-[12px] text-[var(--danger)]">{t('It was not saved: this browser has no room left.')}</p>}
    </fieldset>
  )
}
