// Days, or only an order, from a property that the pieces have. The ones that look
// like it are proposed, with how many pieces have each. A phase is not a day, and
// its order is of the person: it is seen, and it can be changed.

import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { howMany, inOrder } from '../../../../lib/workspace/build/given'
import { shownOf, type DaysSaid } from '../../../../lib/workspace/build/said'
import { orderOf, sayDay, type Order } from '../../../../lib/workspace/build/say-day'
import type { BuildFile, Clue } from '../../../../lib/workspace/build/types'
import { Banner, Choose, fmtInt, Primary, Quiet } from '../../ui'
import { longDay } from './say'
import { useB } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
export default function FromProperty({ f, onSave, onClose }: { f: BuildFile; onSave: (set: Partial<DaysSaid>, text: string) => Promise<boolean>; onClose: () => void }) {
  const { t, many, lang } = useB(), [at, setAt] = useState(0), c: Clue = f.clues[at], [steps, setSteps] = useState<number[] | null>(null), [days, setDays] = useState<Order | null>(null), [bad, setBad] = useState(false)
  const order = steps ?? (c.what === 'phase' ? inOrder(c.values) : []), of = useMemo(() => { const n = new Array<number>(c.values.length).fill(0); for (const v of c.of) if (v >= 0) n[v]++; return n }, [c])
  const guess = useMemo(() => orderOf(c.values, 'dmy'), [c]), use = days ?? guess.order, sample = guess.sure ? undefined : c.values.find((v) => { const a = sayDay(v, 'dmy'), b = sayDay(v, 'mdy'); return a !== null && b !== null && a !== b })
  const move = (i: number, by: number): void => { const l = [...order], [x] = l.splice(i, 1); l.splice(i + by, 0, x); setSteps(l) }
  const save = async (): Promise<void> => { setBad(false); const set: Partial<DaysSaid> = { from: 'property', set: c.set, name: c.name, order: order.map((i) => c.values[i]), days: use }, n = shownOf(f, set), k = n && n !== 'ask' ? n.build.pieces.length : 0
    if (!await onSave(set, c.what === 'day' ? many('{{n}} piece has its days./{{n}} pieces have their days.', k) : many('{{n}} piece has its place in the order./{{n}} pieces have their place in the order.', k))) setBad(true) }
  return (
    <section data-testid="build-property" aria-label={t('Take them from a property')} className="max-w-[620px]">
      <h2 className="text-[15px] font-semibold">{t('Take them from a property')}</h2>
      <fieldset className="mt-3"><legend className="mb-1 text-[13px] text-[var(--text-dim)]">{t('These look like a day or a phase')}</legend>
        <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">{f.clues.map((x, i) => <li key={`${x.set}|${x.name}`}><label className="flex items-center gap-3 min-h-[44px] py-1.5 cursor-pointer"><input type="radio" name="build-clue" checked={i === at} onChange={() => { setAt(i); setSteps(null); setDays(null) }} className={`shrink-0 w-[17px] h-[17px] accent-[var(--accent)] ${ring}`} />
          <span className="min-w-0"><span className="block text-[13px] font-medium [overflow-wrap:anywhere]">{x.name}</span><span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{x.values.slice(0, 4).join(', ')}{x.values.length > 4 ? '…' : ''} · {many('{{n}} piece/{{n}} pieces', howMany(x))}</span></span></label></li>)}</ul>
      </fieldset>
      {c.what === 'phase' ? <div className="mt-4">
        <h3 className="text-[13px] font-medium">{t('In what order are they built?')}</h3>
        <ol className="mt-1 max-h-[340px] overflow-y-auto">{order.map((v, i) => <li key={v} className="flex items-center gap-2 min-h-[44px] sm:min-h-[34px] text-[13px]"><span className="w-6 shrink-0 text-right tabular-nums text-[var(--text-dim)]">{i + 1}</span><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{c.values[v]} <span className="text-[12px] text-[var(--text-dim)] tabular-nums">{fmtInt(of[v])}</span></span>
          {([[-1, ArrowUp, t('Before')], [1, ArrowDown, t('After')]] as const).map(([by, I, label]) => <button key={by} type="button" disabled={i + by < 0 || i + by >= order.length} aria-label={`${label}: ${c.values[v]}`} title={label} onClick={() => move(i, by)} className={`grid place-items-center w-11 h-11 sm:w-8 sm:h-8 rounded-[8px] text-[var(--text-dim)] enabled:hover:text-[var(--text)] enabled:hover:bg-[var(--surface-2)] disabled:opacity-30 ${ring}`}><I aria-hidden size={15} /></button>)}</li>)}</ol>
      </div> : sample !== undefined && <div className="mt-4"><Choose label={t('What day is {{x}}?', { x: sample })} value={use} onChange={setDays} options={(['dmy', 'mdy'] as const).map((id) => ({ id, label: longDay(sayDay(sample, id)!, lang) }))} /></div>}
      {bad && <div role="alert" className="mt-3"><Banner tone="danger" title={t('It could not be kept: this browser has no room left.')} /></div>}
      <div className="mt-4 flex flex-wrap gap-2"><Primary onClick={() => void save()}>{t('See how it gets built')}</Primary><Quiet onClick={onClose}>{t('Cancel')}</Quiet></div>
    </section>
  )
}
