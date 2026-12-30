// Labels, colours and icons: small sets, told apart in light and in dark, and
// always with their name for who does not see the colour.

import { useState } from 'react'
import { Check, Drill, Droplet, FileSignature, Folder, Image, Map as Plan, Plus, Receipt, Ruler, ShieldCheck, Tag, Truck, Users, Zap } from 'lucide-react'
import { fold } from '../search/fuzzy'
import { nextTint, SIGNS, TINTS, type Label, type Sign, type Tint } from '../../../lib/workspace/papers/order'
import { TextField } from '../kit/Fields'
import { useY, type Yt } from './strings'
import './papers.css'

const SIGN: Record<Sign, typeof Folder> = { folder: Folder, truck: Truck, receipt: Receipt, contract: FileSignature, plan: Plan, photo: Image, ruler: Ruler, shield: ShieldCheck, wrench: Drill, bolt: Zap, drop: Droplet, people: Users }
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export const signName = (y: Yt, s: Sign): string => ({ folder: y('Folder'), truck: y('Lorry'), receipt: y('Bill'), contract: y('Contract'), plan: y('Plan'), photo: y('Picture'), ruler: y('Measurements'), shield: y('Safety'), wrench: y('Tools'), bolt: y('Electricity'), drop: y('Water'), people: y('People') })[s]
export const tintName = (y: Yt, t: Tint): string => ({ blue: y('Blue'), teal: y('Teal'), green: y('Green'), amber: y('Yellow'), orange: y('Orange'), red: y('Red'), violet: y('Violet'), grey: y('Grey') })[t]

export function SignIcon({ sign, tint, size = 16, className = '' }: { sign: Sign | ''; tint: Tint | ''; size?: number; className?: string }) { const I = SIGN[sign || 'folder'] ?? Folder; return <span aria-hidden data-tint={tint || 'grey'} className={`shrink-0 text-[var(--tint)] ${className}`}><I size={size} strokeWidth={1.8} /></span> }
export function LabelMark({ l, onOff, y }: { l: Label; /** Takes it off. */ onOff?: () => void; y?: Yt }) {
  return (
    <span data-tint={l.tint} data-label className="inline-flex max-w-full items-center gap-1 rounded-[6px] bg-[var(--tint-soft)] px-1.5 text-[12px] leading-[20px] text-[var(--tint)]"><span className="truncate">{l.name}</span>
      {onOff && y && <button type="button" aria-label={y('Take off {{name}}', { name: l.name })} onClick={onOff} className={`relative -mr-1 grid h-[20px] w-[20px] place-items-center rounded-[6px] before:absolute before:-inset-3 before:content-[''] sm:before:inset-0 ${ring}`}>×</button>}</span>)
}

/** Which labels they have: pressing one puts it on or takes it off, and typing a new one makes it. */
export function LabelPick({ labels, on, some, onSay, onNew, onEdit }: { labels: readonly Label[]; on: ReadonlySet<string>; /** Some of the papers have it and not all. */ some?: ReadonlySet<string>; onSay: (id: string, on: boolean) => void; onNew: (name: string, tint: Tint) => void; onEdit?: (l: Label) => void }) {
  const y = useY(), [text, setText] = useState(''), t = text.trim(), shown = labels.filter((l) => fold(l.name).includes(fold(t))), is = labels.some((l) => fold(l.name) === fold(t)), [tint, setTint] = useState<Tint | null>(null), mine = tint ?? nextTint(labels)
  const make = (): void => { if (!t || is) return; onNew(t.slice(0, 60), mine); setText(''); setTint(null) }
  return (
    <div className="p-2" data-testid="label-pick">
      <TextField label={y('Labels')} value={text} onChange={setText} placeholder={labels.length ? y('Search or make one') : y('Name of the first label')} clear icon={<Tag size={14} />} onKeyDown={(e) => { if (e.key !== 'Enter') return; e.preventDefault(); if (shown.length === 1 && t) onSay(shown[0].id, !on.has(shown[0].id)); else make() }} />
      <ul className="m-0 mt-1 max-h-[260px] list-none overflow-y-auto p-0">{shown.map((l) => (
        <li key={l.id} className="flex items-center">
          <button type="button" aria-pressed={on.has(l.id)} onClick={() => onSay(l.id, !on.has(l.id))} className={`k-row flex min-w-0 flex-1 items-center gap-2 rounded-[6px] px-2 min-h-[44px] sm:min-h-[34px] text-left text-[13px] hover:bg-[var(--point)] ${ring}`}>
            <span className="grid w-[16px] shrink-0 place-items-center">{on.has(l.id) ? <Check aria-hidden size={14} strokeWidth={2.4} /> : some?.has(l.id) ? <span aria-hidden className="h-[2px] w-[9px] bg-[var(--text-dim)]" /> : null}</span><LabelMark l={l} /></button>
          {onEdit && <button type="button" onClick={() => onEdit(l)} className={`rounded-[6px] px-2 min-h-[44px] sm:min-h-[28px] text-[12px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}>{y('Change')}</button>}</li>))}</ul>
      {t && !is && <div className="mt-1 border-t border-[var(--hair)] pt-2"><Tints value={mine} onPick={(x) => setTint(x || null)} /><button type="button" onClick={make} className={`k-row mt-1 flex w-full items-center gap-2 rounded-[6px] px-2 min-h-[44px] sm:min-h-[34px] text-left text-[13px] font-medium hover:bg-[var(--point)] ${ring}`}><Plus aria-hidden size={14} />{y('Make the label “{{name}}”', { name: t })}</button></div>}
    </div>
  )
}
export function Tints({ value, onPick, none }: { value: Tint | ''; onPick: (t: Tint | '') => void; none?: boolean }) {
  const y = useY()
  return <div role="group" aria-label={y('Colour')} className="flex flex-wrap gap-1">{[...(none ? ['' as const] : []), ...TINTS].map((t) => (
    <button key={t || 'no'} type="button" aria-label={t ? tintName(y, t) : y('No colour')} title={t ? tintName(y, t) : y('No colour')} aria-pressed={value === t} data-tint={t || 'grey'} onClick={() => onPick(t)} className={`grid h-[44px] w-[44px] sm:h-[28px] sm:w-[28px] place-items-center rounded-[6px] hover:bg-[var(--point)] ${value === t ? 'bg-[var(--chosen)]' : ''} ${ring}`}>
      {t ? <span aria-hidden className={`h-[16px] w-[16px] rounded-full bg-[var(--tint)] ${value === t ? 'outline outline-2 outline-offset-2 outline-[var(--tint)]' : ''}`} /> : <span aria-hidden className="h-[16px] w-[16px] rounded-full border border-dashed border-[var(--text-faint)]" />}</button>))}</div>
}
/** Colour and icon of a folder or of a paper. */
export function LookPick({ tint, sign, onPick }: { tint: Tint | ''; sign: Sign | ''; onPick: (l: { tint: Tint | ''; sign: Sign | '' }) => void }) {
  const y = useY()
  return (
    <div className="p-3" data-testid="look-pick">
      <p className="mb-1 text-[12px] text-[var(--text-dim)]">{y('Colour')}</p><Tints none value={tint} onPick={(t) => onPick({ tint: t, sign })} />
      <p className="mb-1 mt-3 text-[12px] text-[var(--text-dim)]">{y('Icon')}</p>
      <div role="group" aria-label={y('Icon')} className="grid grid-cols-6 gap-1">{SIGNS.map((s) => <button key={s} type="button" aria-label={signName(y, s)} title={signName(y, s)} aria-pressed={sign === s} onClick={() => onPick({ tint, sign: sign === s ? '' : s })} className={`grid h-[44px] sm:h-[34px] place-items-center rounded-[6px] hover:bg-[var(--point)] ${sign === s ? 'bg-[var(--chosen)]' : ''} ${ring}`}><SignIcon sign={s} tint={tint} size={18} /></button>)}</div>
    </div>
  )
}
