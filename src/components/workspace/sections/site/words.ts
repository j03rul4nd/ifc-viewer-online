// How a date, a place and how far to trust them are said. Dates are on the
// clock of the camera: they are written as they are, without any zone.

import { hasHour } from '../../../../lib/evidence/facts'
import type { Fact } from '../../../../lib/evidence/types'
import { nightOf } from '../../../../lib/evidence/report'
import type { Visit } from '../../../../lib/evidence/visits'

type T = (text: string, vars?: Record<string, unknown>) => string
const when = (at: string): Date => new Date(`${hasHour(at) ? at : `${at}T12:00:00`}Z`)
/** Making one takes a tenth of a millisecond or more, and a page has hundreds of dates. */
const made = new Map<string, Intl.DateTimeFormat>()
const as = (lang: string, o: Intl.DateTimeFormatOptions) => (at: string): string => {
  const k = `${lang}|${JSON.stringify(o)}`; let f = made.get(k)
  if (!f) { f = new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' }); made.set(k, f) }
  return f.format(when(at))
}

export const dayText = (at: string, lang: string): string => { const s = as(lang, { weekday: 'long', day: 'numeric', month: 'long', ...(at.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' }) })(at); return s.charAt(0).toLocaleUpperCase(lang) + s.slice(1) }
export const shortText = (at: string, lang: string): string => as(lang, { day: 'numeric', month: 'short', year: 'numeric', ...(hasHour(at) ? { hour: '2-digit', minute: '2-digit' } : {}) })(at)
export const hourText = (at: string, lang: string): string => as(lang, { hour: '2-digit', minute: '2-digit' })(at)
/** With its seconds: in a walk there are several in a minute. */
export const momentText = (at: string, lang: string): string => (at && hasHour(at) ? as(lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' })(at) : '')
export const hoursOf = (v: Visit, lang: string): string => (!v.from || !v.to ? '' : v.from === v.to ? hourText(v.from, lang) : `${hourText(v.from, lang)} – ${hourText(v.to, lang)}`)

/** What is on a canvas now, as a photo. */
export const canvasOf = (c: HTMLCanvasElement | null): Promise<Blob | null> => new Promise((r) => { if (c && c.width > 1) c.toBlob(r, 'image/jpeg', 0.92); else r(null) })
export const metres = (n: number, lang: string): string => new Intl.NumberFormat(lang, n < 1000 ? { style: 'unit', unit: 'meter', maximumFractionDigits: n < 10 ? 1 : 0 } : { style: 'unit', unit: 'kilometer', maximumFractionDigits: n < 10_000 ? 1 : 0 }).format(n < 1000 ? n : n / 1000)

/** A visit by its day; one of the night by its two days, whatever its first photo is. */
export function visitText(v: Pick<Visit, 'day' | 'from' | 'to'>, t: T, lang: string): string {
  const n = nightOf(v.from, v.to); if (!n) return dayText(v.day, lang)
  const [a, b] = n.map(when), year = n[1].slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' as const }, name = as(lang, { weekday: 'long' })
  /** Not in the types of this project, nor in browsers from before 2021. */
  const f = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', ...year, timeZone: 'UTC' }) as Intl.DateTimeFormat & { formatRange?: (a: Date, b: Date) => string }
  return t('Night from {{a}} to {{b}}, {{days}}', { a: name(n[0]), b: name(n[1]), days: f.formatRange?.(a, b) ?? `${f.format(a)} – ${f.format(b)}` })
}

/** A step between two models: under a metre, in centimetres. */
export const distance = (n: number, lang: string): string => (Math.abs(n) < 0.995 ? new Intl.NumberFormat(lang, { style: 'unit', unit: 'centimeter', maximumFractionDigits: 1 }).format(Math.abs(n) * 100) : Math.abs(n) < 1000 ? new Intl.NumberFormat(lang, { style: 'unit', unit: 'meter', maximumFractionDigits: 1 }).format(Math.abs(n)) : metres(Math.abs(n), lang))

/** "23 min", "2 h", "3 days". */
export const spanText = (s: number, lang: string): string => { const [n, unit] = s < 5400 ? [s / 60, 'minute'] : s < 129_600 ? [s / 3600, 'hour'] : [s / 86_400, 'day']; return new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'long', maximumFractionDigits: 0 }).format(Math.round(n)) }

/** Where a fact comes from and how far to trust it, in one line. */
export function sourceText(f: Fact<unknown>, t: T, lang: string): string {
  switch (f.how) {
    case 'camera-clock': return t('By the clock of the camera')
    case 'clock-corrected': return t('With the clock of the camera put right')
    case 'file-name': return t('Probably, by the name of the file')
    case 'device-place': return f.margin === null ? t('As the phone says. Nobody knows how exact it is') : f.atLeast ? t('As the phone says, {{m}} off or more: the model does not say how well it is placed on the map', { m: metres(f.margin, lang) }) : t('As the phone says, give or take {{m}}', { m: metres(f.margin, lang) })
    case 'device-compass': return t('By the compass of the phone: take it as a hint')
    case 'drone-camera': return t('As the drone says')
    case 'only-storey': return (f.value as { made?: true }).made ? t('The only level of the project') : t('The only floor of the model')
    case 'whole-visit': return t('Said for the whole visit')
    case 'walk': return f.margin === null ? t('By its hour, along the walk that was drawn') : t('By its hour, along the walk that was drawn. It may be off by {{m}}', { m: metres(f.margin ?? 0, lang) })
    case 'at-connector': return t('Somebody said that it was just beside it. We allow for {{m}}', { m: metres(f.margin ?? 0, lang) })
    case 'repeated': return t('Framed like another one that was already in its place')
    case 'over-model': return f.margin === null ? t('From the height it has over the model') : typeof f.value === 'number' ? t('Laid over the model by its corners. It may be off by {{n}}°', { n: Math.max(1, Math.ceil(f.margin)) }) : t('Laid over the model by its corners. It may be off by {{m}}', { m: metres(Math.max(0.1, Math.ceil(f.margin * 10) / 10), lang) })
    case 'in-scan': return f.margin === null ? t('The scan that has it inside says it') : typeof f.value === 'number' ? t('The scan that has it inside says it. It may be off by {{n}}°', { n: Math.max(1, Math.ceil(f.margin ?? 1)) }) : t('The scan that has it inside says it. It may be off by {{m}}', { m: metres(f.margin ?? 0, lang) })
    case 'by-hand': return t('Put by hand')
  }
}

/** Which way a photo looks, for who has the plan before them. `deg`: clockwise from the top of it. */
export function towardsText(t: T, deg: number): string {
  switch (((Math.round(deg / 45) % 8) + 8) % 8) {
    case 0: return t('Towards the top of the plan')
    case 1: return t('Towards the top right of the plan')
    case 2: return t('Towards the right of the plan')
    case 3: return t('Towards the bottom right of the plan')
    case 4: return t('Towards the bottom of the plan')
    case 5: return t('Towards the bottom left of the plan')
    case 6: return t('Towards the left of the plan')
    default: return t('Towards the top left of the plan')
  }
}
/** Of this computer, as the cameras write it. */
export const localNow = (): string => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 19) }
