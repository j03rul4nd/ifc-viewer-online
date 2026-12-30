// What there is: each thing with a tick, and one of them open with what can be
// done with it. It says where it came from, and how sure its place is.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { broughtId, cutTo, laidOn, NO_CUT, type Cut, type Drawing } from '../../../../lib/evidence/own/said'
import { withKeys, type OwnGround } from '../../../../lib/evidence/own-ground'
import type { Land } from '../../../../lib/evidence/types'
import { DayField, TextField } from '../../kit/Fields'
import { Middle } from '../../kit/Bits'
import { Quiet, SectionLabel } from '../../ui'
import { shortText } from '../site/words'
import { KeyAgain } from '../site/OwnGround'
import { landSaid } from '../site/Lands'
import { useS } from '../site/strings'
import { howFar, strayOf, systemText } from './say'
import { useO } from './strings'
import type { Own } from './useOwn'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', dim = 'text-[13px] leading-snug text-[var(--text-dim)]'
/** Kept when it is let go, and with the keyboard when it stops: not at each step. What was chosen stays until it is what is kept. */
function Slide({ label, value, min = 0, max = 100, onChange }: { label: string; value: number; min?: number; max?: number; onChange: (n: number) => void }) {
  const [now, setNow] = useState<number | null>(null), wait = useRef(0), end = (after = 0): void => { clearTimeout(wait.current); if (now !== null && now !== value) { if (after) wait.current = window.setTimeout(() => onChange(now), after); else onChange(now) } }
  useEffect(() => { setNow((n) => (n === value ? null : n)) }, [value])
  return <label className="flex items-center gap-3 min-h-[44px] sm:min-h-[28px] text-[13px]"><span className="w-[92px] shrink-0 text-[var(--text-dim)]">{label}</span><input type="range" min={min} max={max} step={1} value={now ?? value} onChange={(e) => setNow(Number(e.target.value))} onPointerUp={() => end()} onKeyUp={() => end(400)} onBlur={() => end()} className="flex-1 min-w-0 accent-[var(--accent)]" /><span className="w-[40px] text-right tabular-nums text-[var(--text-dim)]">{now ?? value} %</span></label>
}
function Row({ id, name, on, open, onTurn, onOpen, says, warn, children }: { id: string; name: string; on: boolean; open: boolean; onTurn: (on: boolean) => void; onOpen: () => void; says: string; warn?: string; children: ReactNode }) {
  return (
    <li data-thing={id} className="py-1">
      <div className="flex items-center gap-2.5 min-h-[44px] sm:min-h-[34px]"><input type="checkbox" checked={on} onChange={(e) => onTurn(e.target.checked)} aria-label={name} className="shrink-0" />
        <button type="button" aria-expanded={open} onClick={onOpen} className={`flex-1 min-w-0 flex items-center gap-2 min-h-[44px] sm:min-h-[34px] text-left text-[13px] rounded-[6px] ${ring}`}><Middle text={name} className="flex-1" /><ChevronDown aria-hidden size={14} className={`shrink-0 text-[var(--text-dim)] transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} /></button></div>
      {warn && <p role="alert" className="pl-[26px] text-[13px] leading-snug text-[var(--danger)]">{warn}</p>}
      {says && <p className={`pl-[26px] pb-1 ${dim} [overflow-wrap:anywhere]`}>{says}</p>}
      {open && <div className="pl-[26px] pb-3 pt-1 grid gap-2">{children}</div>}
    </li>
  )
}

export default function Kept({ o, onAgain, onSee }: { o: Own; onAgain: (d: Drawing) => void; onSee: (d: Drawing) => void }) {
  const w = useO(), { t, many, lang } = w, { t: s, many: ms } = useS(), [open, setOpen] = useState<string | null>(null), [, again] = useState(0)
  const m = (n: number): string => `${n.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`, flip = (id: string) => (): void => setOpen(open === id ? null : id)
  /** How sure it is. */
  const seat = (d: Drawing): string => { if (d.corners) return d.guessed ? t('In its place by its own file, read in {{system}}.', { system: systemText(d.system, w) }) : t('In its place by its own file.'); const off = o.frame && laidOn(d.pins, o.frame)?.off; return off ? many('Put by hand: the worst of its {{n}} point is {{m}} off./Put by hand: the worst of its {{n}} points is {{m}} off.', d.pins.length, { m: m(Math.max(...off)) }) : t('Put by hand with two points: nobody knows how far off it is.') }
  const stray = (d: Drawing): string => { const km = d.on ? strayOf(d.corners, o.heart) : null; return km === null ? '' : t('It is {{far}} from the project, so it is not seen beside it.', { far: howFar(km, lang) }) }
  const about = (id: string, day: string, source: string, licence: string, of: 'drawing' | 'map' | 'land'): ReactNode => <>
    {of === 'drawing' && <DayField label={t('Of which day it is')} value={day} onChange={(v) => void o.tell(broughtId(id), { day: v, dayBy: '' })} />}
    <Written label={t('Whose it is')} value={source} onKeep={(v) => void o.tell(broughtId(id), { of, source: v })} /><Written label={t('How it can be used')} value={licence} onKeep={(v) => void o.tell(broughtId(id), { of, licence: v })} /></>
  const drawings = [...o.drawings].reverse(), lift = (d: Drawing): void => void o.tell(broughtId(d.id), { up: Date.now() })
  const nothing = !o.drawings.length && !o.land.length && !o.own.length; if (nothing) return null
  return (
    <div data-testid="own-kept" className="grid gap-5">
      {drawings.length > 0 && <section><SectionLabel>{t('Drawings and photos of the ground')}</SectionLabel><ul className="k-rows">{drawings.map((d, i) => { const c = d.cut ?? NO_CUT, side = (label: string, k: 0 | 1 | 2 | 3) => <Slide label={label} max={95} value={Math.round(c[k] * 100)} onChange={(n) => { const next: Cut = cutTo(c, k, n / 100); void o.tell(broughtId(d.id), { cut: next.some((x) => x > 0) ? next : null }) }} />; return (
        <Row key={d.id} id={d.id} name={d.name} on={d.on} open={open === d.id} onOpen={flip(d.id)} onTurn={(on) => void o.tell(broughtId(d.id), { on })} warn={o.gone.has(d.id) ? t('Its file is not in this browser.') : ''} says={o.coming.has(d.id) ? t('Reading {{name}}…', { name: d.name }) : [stray(d), seat(d), d.day && (d.dayBy ? t('Of {{day}}, by the name of its file.', { day: shortText(d.day, lang) }) : t('Of {{day}}.', { day: shortText(d.day, lang) }))].filter(Boolean).join(' ')}>
          <Slide label={t('Strength')} min={10} value={Math.round(d.opacity * 100)} onChange={(n) => void o.tell(broughtId(d.id), { opacity: n / 100 })} />
          <fieldset><legend className="text-[12px] text-[var(--text-dim)]">{t('Cut its sides')}</legend>{side(t('Left'), 0)}{side(t('Right'), 2)}{side(t('Top'), 1)}{side(t('Bottom'), 3)}</fieldset>
          {about(d.id, d.day, d.source, d.licence, 'drawing')}
          <div className="flex flex-wrap gap-2"><Quiet onClick={() => onSee(d)}>{t('Go to it')}</Quiet>{i > 0 && <Quiet onClick={() => lift(d)}>{t('Put it on top')}</Quiet>}<Quiet onClick={() => onAgain(d)}>{t('Press its points')}</Quiet><Quiet onClick={() => void o.dropDrawing(d, t('{{name}} is not here any more', { name: d.name }))}>{t('Take it away')}</Quiet></div>
        </Row>) })}</ul></section>}
      {o.land.length > 0 && <section><SectionLabel>{t('Plots, limits and pipes')}</SectionLabel><ul className="k-rows">{o.land.map((l: Land) => { const b = o.beside.get(l.id); return (
        <Row key={l.id} id={l.id} name={l.name} on={l.on} open={open === l.id} onOpen={flip(l.id)} onTurn={(on) => void o.turnLand(l, on)} says={landSaid(l, o.lands.find((x) => x.id === l.id), o.badLands.has(l.id), s, ms, lang)}>
          {about(l.id, '', b?.source ?? l.from?.host ?? '', b?.licence ?? '', 'land')}
          <div><Quiet onClick={() => void o.dropLand(l, t('{{name}} is not here any more', { name: l.name }))}>{t('Take it away')}</Quiet></div>
        </Row>) })}</ul></section>}
      {o.own.length > 0 && <section><SectionLabel>{t('Maps')}</SectionLabel><ul className="k-rows">{o.own.map((g: OwnGround) => { const b = o.beside.get(g.id), over = !!b?.over, on = over ? b!.on !== false : o.base?.id === g.id, locked = !withKeys(g.url); return (
        <Row key={g.id} id={g.id} name={g.name} on={on} open={open === g.id || (locked && on)} onOpen={flip(g.id)} onTurn={(x) => void o.turnMap(g, x)} says={over ? t('Over the ground.') : on ? t('It is the ground now.') : t('It can be the ground.')}>
          {locked && <KeyAgain ground={g} onDone={() => { again((n) => n + 1); void o.turnMap(g, true) }} />}
          {on && <Slide label={t('Strength')} min={10} value={Math.round((over ? b!.opacity ?? 1 : o.base?.opacity ?? 1) * 100)} onChange={(n) => void (over ? o.tell(broughtId(g.id), { opacity: n / 100 }) : o.setBase({ id: g.id, opacity: n / 100 }))} />}
          {about(g.id, '', b?.source || g.attribution, b?.licence ?? '', 'map')}
          <div className="flex flex-wrap gap-2"><Quiet onClick={() => void o.liftMap(g, !over)}>{over ? t('Make it the ground') : t('Put it over the ground')}</Quiet><Quiet onClick={() => void o.dropMap(g, t('{{name}} is not here any more', { name: g.name }))}>{t('Take it away')}</Quiet></div>
        </Row>) })}</ul></section>}
    </div>
  )
}
/** A line that is kept on leaving it. */
function Written({ label, value, onKeep }: { label: string; value: string; onKeep: (v: string) => void }) {
  const [text, setText] = useState(value), [was, setWas] = useState(value); if (was !== value) { setWas(value); setText(value) }
  return <TextField label={label} value={text} onChange={setText} maxLength={400} onBlur={() => { if (text.trim() !== value) onKeep(text.trim()) }} />
}
