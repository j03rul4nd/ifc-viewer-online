// Searching and filtering in one line: what is typed looks in the names and in
// what the papers say, and proposes the filters it could be. Each filter is a
// word that is taken off with one press.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Search as Lens, X } from 'lucide-react'
import { fold } from '../search/fuzzy'
import { EMPTY, groupsOf, hasTerm, isEmpty, readFilter, toCheck, withTerm, without, wrote, type Filter, type Item, type Term } from '../../../lib/workspace/papers/items'
import type { Order } from '../../../lib/workspace/papers/order'
import { DayField, TextField } from '../kit/Fields'
import { fmtInt, Quiet } from '../ui'
import { useY } from './strings'
import type { Note } from './looked'
import { shapeName, termName } from './words'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const keyOf = (t: Term): string => `${t.k}|${'v' in t ? t.v : ''}`
const num = (s: string): number | null => { const n = Number(s.trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null }

export default function Search({ list, order, f, onF, shown, notes, onKeep, onDrop }: { list: readonly Item[]; order: Order; f: Filter; onF: (f: Filter) => void; shown: number; /** What could not be compared or looked in, with how many. */ notes: readonly Note[]; onKeep: (name: string) => void; onDrop: (id: string, name: string) => void }) {
  const y = useY(), [open, setOpen] = useState(false), [naming, setNaming] = useState<string | null>(null), [min, setMin] = useState(''), [max, setMax] = useState(''), box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null)
  const t = fold(f.text.trim()), day = (k: 'from' | 'to'): string => { const x = f.terms.find((q) => q.k === k); return x && 'v' in x ? String(x.v) : '' }
  const all = useMemo(() => {
    const n = (test: (i: Item) => boolean): number => list.filter(test).length, out: Array<{ head: string; l: Array<{ t: Term; name: string; n: number }> }> = []
    const one = (k: Term, count: number): { t: Term; name: string; n: number } => ({ t: k, name: termName(y, k, order), n: count })
    out.push({ head: y('Only'), l: [one({ k: 'star' }, n((i) => i.star)), one({ k: 'mine' }, -1), one({ k: 'loose' }, n((i) => !i.places.length)), one({ k: 'check' }, n(toCheck))].filter((x) => x.n) })
    out.push({ head: y('What paper it is'), l: (['note', 'invoice', 'credit'] as const).map((v) => one({ k: 'paper', v }, n((i) => i.data.kind === v))).filter((x) => x.n) })
    out.push({ head: y('Labels'), l: order.labels.map((l) => ({ t: { k: 'label', v: l.id } as Term, name: l.name, n: n((i) => i.labels.includes(l.id)) })) })
    out.push({ head: y('Supplier'), l: groupsOf(list, 'supplier', order).filter((g) => g.v || list.some((i) => i.data.supplier)).map((g) => ({ t: { k: 'supplier', v: g.name } as Term, name: g.v ? g.name : y('Without supplier'), n: g.n })) })
    out.push({ head: y('Kind of file'), l: groupsOf(list, 'kind', order).map((g) => ({ t: { k: 'kind', v: g.v } as Term, name: shapeName(y, g.v as Item['shape']), n: g.n })) })
    return out
  }, [list, order, y])
  const near = all.map((g) => ({ ...g, l: g.l.filter((x) => !hasTerm(f, x.t) && (!t || fold(x.name).includes(t))) })).filter((g) => g.l.length), kept = order.filters.filter((k) => !t || fold(k.name).includes(t))
  useEffect(() => { if (!open) return; const out = (e: Event): void => { if (!box.current?.contains(e.target as Node)) setOpen(false) }; document.addEventListener('pointerdown', out); document.addEventListener('focusin', out); return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('focusin', out) } }, [open])
  // Typed to find the filter: once it is chosen, it is not a word to look for too.
  const add = (x: Term): void => { onF({ ...withTerm(f, x), text: t ? '' : f.text }); input.current?.focus() }
  const move = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); input.current?.focus(); return }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    if (!open) { setOpen(true); return }
    const l = [...box.current?.querySelectorAll<HTMLElement>('[data-choice]') ?? []], at = l.indexOf(document.activeElement as HTMLElement); e.preventDefault(); (e.key === 'ArrowDown' ? l[at + 1] ?? l[0] : at <= 0 ? input.current : l[at - 1])?.focus()
  }
  const limit = (k: 'min' | 'max', s: string): void => { const v = num(s); if (v !== null) onF(withTerm(f, { k, v })); else if (!s.trim()) onF({ ...f, terms: f.terms.filter((x) => x.k !== k) }) }
  const older = list.filter((i) => i.old).length
  return (
    <div ref={box} className="relative min-w-0 flex-1 basis-[260px] max-sm:order-last max-sm:basis-full" onKeyDown={move} data-testid="papers-search">
      <div className="flex min-h-[44px] sm:min-h-[34px] flex-wrap items-center gap-1 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2 py-[3px] focus-within:outline focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-[var(--focus-ring)]" onClick={(e) => { if (e.target === e.currentTarget) input.current?.focus() }}>
        <Lens aria-hidden size={14} className="shrink-0 text-[var(--text-faint)]" />
        {f.terms.map((x) => { const l = x.k === 'label' ? order.labels.find((q) => q.id === x.v) : undefined, name = termName(y, x, order); return (
          <button key={keyOf(x)} type="button" data-term={x.k} data-tint={l?.tint} onClick={() => { onF(without(f, x)); if (x.k === 'min') setMin(''); if (x.k === 'max') setMax(''); input.current?.focus() }} aria-label={y('Take off the filter {{name}}', { name })} className={`inline-flex max-w-[240px] items-center gap-1 rounded-[6px] px-1.5 min-h-[34px] sm:min-h-0 text-[12px] leading-[24px] ${l ? 'bg-[var(--tint-soft)] text-[var(--tint)]' : 'bg-[var(--soft-2)]'} ${ring}`}><span className="truncate">{name}</span><X aria-hidden size={12} className="shrink-0" /></button>) })}
        <input ref={input} value={f.text} onChange={(e) => { onF({ ...f, text: e.target.value }); setOpen(true) }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === 'Backspace' && !f.text && f.terms.length) onF({ ...f, terms: f.terms.slice(0, -1) }); if (e.key === 'Enter') setOpen(false) }}
          role="combobox" aria-expanded={open} aria-controls="papers-choices" aria-label={y('Search and filter the papers')} placeholder={f.terms.length ? '' : innerWidth < 640 ? y('Search or filter') : y('Search or filter: a name, a supplier, a number, an amount')} className="min-w-[120px] flex-1 bg-transparent px-1 h-[28px] text-[13px] placeholder:text-[var(--hint)] focus:outline-none" />
        {!isEmpty(f) && <button type="button" onClick={() => { onF(EMPTY); setMin(''); setMax(''); input.current?.focus() }} aria-label={y('Take all the filters off')} title={y('Take all the filters off')} className={`grid h-[28px] w-[28px] shrink-0 place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X aria-hidden size={14} /></button>}
      </div>
      {!isEmpty(f) && <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]" >
        <span role="status" data-testid="papers-count">{older ? y('{{n}} of {{of}} papers, counting older versions: {{old}}', { n: fmtInt(shown), of: fmtInt(list.length), old: fmtInt(older) }) : y('{{n}} of {{of}} papers', { n: fmtInt(shown), of: fmtInt(list.length) })}</span>
        {notes.map((x) => <span key={x.text} data-testid="papers-left-out" className="text-[var(--text-dim)]">{x.show ? <button type="button" onClick={() => { onF(x.show!(f)); setMin(''); setMax(''); setOpen(false) }} className={`rounded-[6px] text-left text-[var(--accent-text)] hover:underline min-h-[44px] sm:min-h-[28px] ${ring}`}>{x.text}</button> : x.text}</span>)}
        {naming === null ? !order.filters.some((k) => k.filter === wrote(f)) && <button type="button" onClick={() => { setNaming(''); setOpen(false) }} className={`rounded-[6px] text-[var(--accent-text)] hover:underline min-h-[44px] sm:min-h-[28px] ${ring}`}>{y('Keep this filter')}</button>
          : <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (naming.trim()) { onKeep(naming.trim()); setNaming(null) } }}><TextField label={y('Its name')} size="name" value={naming} onChange={setNaming} autoFocus maxLength={60} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setNaming(null) } }} /><Quiet type="submit" disabled={!naming.trim()}>{y('Keep it')}</Quiet></form>}
      </div>}
      {open && (!t || near.length > 0 || kept.length > 0) && (
        <div id="papers-choices" data-testid="papers-choices" className="absolute left-0 right-0 z-30 mt-1 max-h-[min(460px,60dvh)] overflow-y-auto rounded-[12px] bg-[var(--surface)] p-2 shadow-[var(--float)]">
          {!t && <div className="flex flex-wrap items-start gap-x-3 gap-y-2 px-2 pb-2 pt-1">
            <DayField label={y('From the day')} value={day('from')} onChange={(d) => onF(d ? withTerm(f, { k: 'from', v: d }) : { ...f, terms: f.terms.filter((x) => x.k !== 'from') })} />
            <DayField label={y('Until the day')} value={day('to')} onChange={(d) => onF(d ? withTerm(f, { k: 'to', v: d }) : { ...f, terms: f.terms.filter((x) => x.k !== 'to') })} />
            <TextField label={y('Amount from')} size="number" inputMode="decimal" value={min} onChange={(v) => { setMin(v); limit('min', v) }} /><TextField label={y('Amount up to')} size="number" inputMode="decimal" value={max} onChange={(v) => { setMax(v); limit('max', v) }} />
          </div>}
          {kept.length > 0 && <div role="group" aria-label={y('Kept filters')}><p className="px-2 pt-1 text-[12px] text-[var(--text-dim)]">{y('Kept filters')}</p>{kept.map((k) => <div key={k.id} className="flex items-center"><button type="button" data-choice onClick={() => { const x = readFilter(k.filter); if (x) onF(x); setOpen(false) }} className={`k-row min-w-0 flex-1 truncate rounded-[6px] px-2 min-h-[44px] sm:min-h-[28px] text-left text-[13px] hover:bg-[var(--point)] ${ring}`}>{k.name}</button><button type="button" aria-label={y('Forget the filter {{name}}', { name: k.name })} onClick={() => onDrop(k.id, k.name)} className={`grid h-[44px] w-[44px] sm:h-[28px] sm:w-[28px] place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X aria-hidden size={13} /></button></div>)}</div>}
          {near.map((g) => <div key={g.head} role="group" aria-label={g.head} className="pt-1"><p className="px-2 text-[12px] text-[var(--text-dim)]">{g.head}</p><div className="flex flex-wrap gap-1 px-1 py-1">{g.l.slice(0, t ? 12 : 9).map((x) => (
            <button key={keyOf(x.t)} type="button" data-choice onClick={() => add(x.t)} className={`k-row inline-flex max-w-full items-center gap-1.5 rounded-[6px] bg-[var(--soft)] px-2 min-h-[44px] sm:min-h-[28px] text-[13px] hover:bg-[var(--soft-2)] ${ring}`}><span className="truncate">{x.name}</span>{x.n >= 0 && <span className="shrink-0 text-[12px] text-[var(--text-dim)] tabular-nums">{fmtInt(x.n)}</span>}</button>))}</div></div>)}
        </div>)}
    </div>
  )
}
