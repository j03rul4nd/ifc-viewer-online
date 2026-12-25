// Stairs, escalators and lifts: the form to mark one, and what hangs from it.
// It is marked by pressing where it stops on each level.

import { useState } from 'react'
import { CONNECTOR_TYPES, type Connector, type ConnectorType, type Found, type Joined } from '../../../../lib/evidence/connectors'
import type { LevelFloor } from '../../../../lib/evidence/levels'
import { wsLocale } from '../../i18n'
import { inputClass, Primary, Quiet } from '../../ui'
import { shortText } from './words'
import { useS } from './strings'

type T = ReturnType<typeof useS>['t']
const field = `${inputClass} !h-[44px] sm:!h-[36px]`, tap = '!h-[44px] sm:!h-[34px]'
export const typeText = (x: ConnectorType, t: T): string => (x === 'stair' ? t('Stair') : x === 'escalator' ? t('Escalator') : x === 'lift' ? t('Lift') : x === 'ramp' ? t('Ramp') : t('Way in'))

export interface Joining extends Pick<Connector, 'code' | 'runs' | 'stops' | 'from'> { /** Null: a new one. */ id: string | null; type: ConnectorType | null }
export const joiningOf = (f: Found): Joining => ({ id: f.id, code: f.code, type: f.type, runs: null, stops: f.at.map((s) => ({ ...s })), from: { stream: f.stream, g: f.g } })

/** `floor`: the one that is seen, where pressing leaves a stop. */
export function JoinForm({ v, floors, floor, onChange, onFloor, onKeep, onOff, onLeave }: { v: Joining; floors: readonly LevelFloor[]; floor: LevelFloor | undefined; onChange: (v: Joining) => void; onFloor: (key: string) => void; onKeep: () => void; onOff?: () => void; onLeave: () => void }) {
  const { t } = useS(), on = (f: LevelFloor): boolean => v.stops.some((s) => f.ids.includes(s.level)), least = v.type === 'access' ? 1 : 2, done = v.stops.length >= least
  return (
    <form data-testid="site-joining" onSubmit={(e) => { e.preventDefault(); if (done && v.type && v.code.trim()) onKeep() }} className="grid gap-4">
      <p className="text-[16px] font-medium">{done || !floor || on(floor) ? (done ? t('Check it and keep it') : t('Now choose the other level, and press where it arrives')) : t('Press on the plan where it is on {{floor}}', { floor: floor.name || floor.key })}</p>
      <div role="group" aria-label={t('What is it?')} className="flex flex-wrap gap-1.5">{CONNECTOR_TYPES.map((x) => <button key={x} type="button" aria-pressed={v.type === x} onClick={() => onChange({ ...v, type: x, ...(x === 'escalator' ? {} : { runs: null }) })} className={`min-h-[44px] sm:min-h-[34px] px-3 rounded-[8px] text-[13.5px] border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${v.type === x ? 'border-[var(--accent)] font-medium' : 'border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'}`}>{typeText(x, t)}</button>)}</div>
      <label className="block text-[14px]">{t('Its name or code')}<input value={v.code} maxLength={80} onChange={(e) => onChange({ ...v, code: e.target.value })} className={`${field} mt-1 max-w-[320px]`} /></label>
      {v.type === 'escalator' && <label className="block text-[14px]">{t('Which way does it go?')}<select value={v.runs ?? ''} onChange={(e) => onChange({ ...v, runs: (e.target.value || null) as Joining['runs'] })} className={`${field} mt-1 block !w-auto`}><option value="">{t('Not known')}</option><option value="up">{t('Up')}</option><option value="down">{t('Down')}</option><option value="both">{t('Both ways')}</option></select></label>}
      <div><p className="text-[14px]">{t('Levels where it stops')}</p><ul className="mt-1.5 flex flex-wrap gap-1.5">{[...floors].reverse().map((f) => <li key={f.key} className="flex"><button type="button" aria-pressed={f.key === floor?.key} onClick={() => onFloor(f.key)} className={`min-h-[44px] sm:min-h-[34px] px-3 rounded-[8px] text-[13.5px] border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${f.key === floor?.key ? 'border-[var(--accent)]' : 'border-[var(--border)]'} ${on(f) ? 'font-medium' : 'text-[var(--text-dim)]'}`}>{f.name || f.key}{on(f) && <span aria-label={t('marked')}> ✓</span>}</button>{on(f) && <button type="button" aria-label={t('Take its stop off {{floor}}', { floor: f.name || f.key })} onClick={() => onChange({ ...v, stops: v.stops.filter((s) => !f.ids.includes(s.level)) })} className="min-w-[44px] sm:min-w-[30px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">×</button>}</li>)}</ul></div>
      <div className="flex flex-wrap gap-2"><Primary type="submit" className={tap} disabled={!done || !v.type || !v.code.trim()}>{t('Keep it')}</Primary>{onOff && <Quiet className={tap} onClick={onOff}>{t('Take it off the list')}</Quiet>}<Quiet className={tap} onClick={onLeave}>{t('Leave it')}</Quiet></div>
    </form>
  )
}

/** Its state, over the photos that hang from it. */
export function JoinHead({ c, floor, onFloor, onOut, onEdit }: { c: Joined; floor: LevelFloor | undefined; onFloor: (key: string) => void; /** `since`: the day it stopped, that may be before the one when it is said. */ onOut: (out: { since: string; why: string } | null, /** With null: the day it worked again. */ back?: string) => Promise<boolean>; onEdit: () => void }) {
  const { t } = useS(), lang = wsLocale(), [why, setWhy0] = useState<string | null>(() => draftOf(c.id)), setWhy = (x: string | null): void => { setWhy0(x); keepDraft(c.id, x) }, [since, setSince] = useState(() => localOf(new Date().toISOString()).slice(0, 10)), [back, setBack] = useState<string | null>(null), past = c.outages.filter((o) => o.until !== null).reverse(), today = localOf(new Date().toISOString()).slice(0, 10), way = c.runs === 'up' ? t('Up') : c.runs === 'down' ? t('Down') : c.runs === 'both' ? t('Both ways') : ''
  return (
    <div data-testid="site-join">
      <h2 className="text-[18px] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">{c.code}</h2>
      <p className="mt-1 text-[14px] text-[var(--text-dim)]">{[typeText(c.type, t), way].filter(Boolean).join(' · ')}</p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-1 text-[14px]">{[...c.at].reverse().map((s, i) => <span key={s.floor.key} className="inline-flex items-center gap-1">{i > 0 && <span aria-hidden className="text-[var(--text-faint)]">–</span>}{s.floor.key === floor?.key ? <span className="font-medium">{s.floor.name || s.floor.key}</span> : <button type="button" onClick={() => onFloor(s.floor.key)} className="min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{s.floor.name || s.floor.key}</button>}</span>)}</p>
      {c.out && <p data-testid="site-out" className="mt-3 text-[15px] font-medium text-[var(--danger)]">{t('Out of service')}{c.out.why && <span className="font-normal text-[var(--text)]">: {c.out.why}</span>}<span className="block mt-0.5 text-[14px] font-normal text-[var(--text)]">{t('since {{day}}', { day: shortText(c.out.since, lang) })} {why === null && <button type="button" onClick={() => { setSince(c.out!.since.slice(0, 10)); setWhy(c.out!.why) }} className="min-h-[44px] sm:min-h-[28px] px-1 text-[13.5px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('Correct')}</button>}</span>{c.told && <span className="block text-[13px] font-normal text-[var(--text-dim)]">{[c.told.by, t('said on {{when}}', { when: shortText(localOf(c.told.at), lang) })].filter(Boolean).join(' · ')}</span>}</p>}
      {why !== null ? <form onSubmit={(e) => { e.preventDefault(); void onOut({ since, why: why.trim() }).then((ok) => { if (ok) setWhy(null) }) }} className="mt-3"><label className="block text-[14px]">{t('What happens to it? You can leave it empty.')}<input autoFocus value={why} maxLength={200} onChange={(e) => setWhy(e.target.value)} className={`${field} mt-1 max-w-[380px]`} /></label><label className="mt-2.5 block text-[14px]">{t('Since which day?')}<input type="date" required value={since} max={today} onChange={(e) => setSince(e.target.value)} data-testid="site-out-since" className={`${field} mt-1 block !w-auto`} /></label><div className="mt-2.5 flex gap-2"><Primary type="submit" className={tap}>{c.out ? t('Save') : t('Out of service')}</Primary><Quiet className={tap} onClick={() => setWhy(null)}>{t('Leave it')}</Quiet></div></form>
        : <div className="mt-3 flex flex-wrap gap-2">{c.out ? <Primary className={tap} onClick={() => void onOut(null, today)}>{t('It works again')}</Primary> : c.type !== 'access' && <Quiet className={tap} onClick={() => { setSince(today); setWhy('') }}>{t('Out of service')}</Quiet>}<Quiet className={tap} onClick={onEdit}>{t('Change it')}</Quiet></div>}
      {past.length > 0 && <div data-testid="site-past" className="mt-4 text-[14px]"><h3 className="font-medium">{t('Times it was out of service')}</h3><ul className="mt-1 grid gap-1">{past.map((o, i) => <li key={`${o.since}${i}`} className="[overflow-wrap:anywhere]">{shortText(o.since.slice(0, 10), lang)} – {i === 0 && back !== null
        ? <form className="inline-flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void onOut(null, back).then((ok) => { if (ok) setBack(null) }) }}><input type="date" required autoFocus aria-label={t('Since which day does it work?')} value={back} min={o.since.slice(0, 10)} max={today} onChange={(e) => setBack(e.target.value)} className={`${field} !w-auto`} /><Primary type="submit" className={tap}>{t('Save')}</Primary><Quiet className={tap} onClick={() => setBack(null)}>{t('Leave it')}</Quiet></form>
        : shortText(o.until!, lang)}{o.why && <span className="text-[var(--text-dim)]"> · {o.why}</span>}{i === 0 && back === null && !c.out && <> <button type="button" onClick={() => setBack(o.until)} className="min-h-[44px] sm:min-h-[28px] px-1 text-[13.5px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('Correct')}</button></>}</li>)}</ul></div>}
    </div>
  )
}
/** What was being written when the page was reloaded or closed. Of this tab, and gone once it is saved. */
const draftKey = (id: string): string => `ifc-site-out:${id}`
const draftOf = (id: string): string | null => { try { return sessionStorage.getItem(draftKey(id)) } catch { return null } }
const keepDraft = (id: string, x: string | null): void => { try { if (x) sessionStorage.setItem(draftKey(id), x); else sessionStorage.removeItem(draftKey(id)) } catch { /* it is only a help */ } }

/** An hour of now, on the clock of here, as the ones of the photos are written. */
export const localOf = (iso: string): string => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 19) }
