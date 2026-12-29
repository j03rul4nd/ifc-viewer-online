// The weather of the project on its bar: nothing is asked until somebody presses,
// and the bar only has the days that go over what a person wrote.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { askForecast, keptForecast, type Forecast, type NoForecast } from '../../../../../lib/evidence/weather/ask'
import { overOf, type Limits, type WeatherDay } from '../../../../../lib/evidence/weather/days'
import { limitsOf, weatherPlace } from '../../../../../lib/evidence/weather/where'
import type { Row } from '../../../../../lib/evidence/rows'
import type { World } from '../../../../../lib/evidence/world'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { addSource, type Lane } from '../lanes'
import { dayText, peopleT, type P } from './strings'

addSource({ kind: 'weather', name: (lang) => peopleT(lang, 'Weather'), at: 47 })
/** Older than this it is still there to be read, with its day; on the bar it would look like what is said now. */
const FRESH = 48 * 3_600_000

export const windOf = (w: WeatherDay): number | null => (w.wind === null ? w.gust : w.gust === null ? w.wind : Math.max(w.wind, w.gust))
const num = (n: number, lang: string): string => new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(n)
export const rainText = (n: number, lang: string): string => `${num(n, lang)} mm`, windText = (n: number, lang: string): string => `${num(n, lang)} km/h`, coldText = (n: number, lang: string): string => `${num(n, lang)} °C`
/** "Rain 12 mm · Wind 62 km/h": only what goes over. */
export const overText = (p: P, w: WeatherDay, l: Limits): string => overOf(w, l).map((k) => (k === 'rain' ? `${p.t('Rain')} ${rainText(w.rain!, p.lang)}` : k === 'wind' ? `${p.t('Wind')} ${windText(windOf(w)!, p.lang)}` : `${p.t('Lowest')} ${coldText(w.low!, p.lang)}`)).join(' · ')

export function weatherLane(p: P, f: Forecast | null, limits: Limits, first: string, last: string, open: () => void, now = Date.now()): Lane | null {
  if (!f || now - Date.parse(f.at) > FRESH) return null
  const over = f.days.filter((w) => w.day >= first && w.day <= last && overOf(w, limits).length > 0)
  return over.length ? { id: 'weather', label: p.t('Weather'), kind: 'weather', marks: over.map((w) => ({ id: `weather:${w.day}`, day: w.day, tone: 'open' as const, label: `${overText(p, w, limits)} · ${p.t('Forecast of {{day}}', { day: dayText(f.at.slice(0, 10), p.lang) })}`, onPress: open })) } : null
}

export interface Weather { limits: Limits; /** Undefined: it is being looked for. */ place: World | 'doubt' | null | undefined; forecast: Forecast | null; asking: boolean; failed: NoForecast | null; ask(): void }
/** `open`: its side is open. Closed, and with nothing written to compare with, nothing is read. */
export function useWeather(project: Project | undefined, rows: readonly Row[] | null, open: boolean): Weather {
  const limits = useMemo(() => limitsOf(rows ?? []), [rows]), wants = !!project && !!rows && (open || Object.keys(limits).length > 0)
  const [place, setPlace] = useState<World | 'doubt' | null | undefined>(undefined), [forecast, setForecast] = useState<Forecast | null>(null), [asking, setAsking] = useState(false), [failed, setFailed] = useState<NoForecast | null>(null)
  useEffect(() => {
    if (!wants) return; let live = true
    void weatherPlace(project!, rows!).catch(() => null).then((w) => { if (live) { setPlace(w); setForecast(w && w !== 'doubt' ? keptForecast(w) : null) } })
    return () => { live = false }
  }, [wants, project, rows])
  const ask = useCallback((): void => {
    if (!place || place === 'doubt' || asking) return; setAsking(true); setFailed(null)
    void askForecast(place).then((r) => { if (typeof r === 'string') setFailed(r); else setForecast(r) }).finally(() => setAsking(false))
  }, [place, asking])
  return { limits, place, forecast, asking, failed, ask }
}
