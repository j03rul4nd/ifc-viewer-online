// Under the bar: the last photo, video, panorama and scan of before the day in
// sight, each one with its own day. None is ever of after.

import { memo } from 'react'
import type { Day } from '../../../../lib/workspace/build/days'
import type { Proof } from '../../../../lib/evidence/types'
import type { SeenKind, Taken } from '../../../../lib/workspace/build/was-there'
import { ScanLine } from 'lucide-react'
import Thumb from '../site/Thumb'
import { shortDay } from './say'
import { useB, type BuildWords } from './strings'
import { KINDS, kindName, type There } from './useThere'

/** "7 days before": it is never left out that it is not of that day. */
export const beforeText = ({ t, many }: Pick<BuildWords, 't' | 'many'>, days: number): string => (days === 0 ? t('Of this day') : days > 0 ? many('{{n}} day before/{{n}} days before', days) : many('{{n}} day after/{{n}} days after', -days))
const Tile = memo(function Tile({ kind, x, day, onOpen }: { kind: SeenKind; x: Taken; day: Day; onOpen: (id: string) => void }) {
  const w = useB()
  return <button type="button" onClick={() => onOpen(x.p.id)} className="group flex items-center gap-3 min-w-0 max-w-full rounded-[8px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
    <span className="shrink-0 w-[84px] h-[63px] rounded-[8px] overflow-hidden border border-[var(--border)] group-hover:border-[var(--border-strong)]">{kind === 'scan' ? <span className="grid place-items-center w-full h-full bg-[var(--surface-2)] text-[var(--text-dim)]"><ScanLine aria-hidden size={20} /></span> : <Thumb id={x.p.id} alt="" turn={0} />}</span>
    <span className="min-w-0 text-[13px] leading-snug"><span className="block font-medium">{kindName(w, kind)}</span><span className="block tabular-nums">{shortDay(x.day, w.lang)}</span><span className="block text-[12px] text-[var(--text-dim)]">{beforeText(w, day - x.day)}</span></span>
  </button>
})
export default function ThereStrip({ there, day, onOpen, onUndated }: { there: There; day: Day; onOpen: (id: string) => void; onUndated: (l: readonly Proof[]) => void }) {
  const { t, many } = useB(), l = KINDS.flatMap((k) => { const x = there.on[k].now; return x ? [{ k, x }] : [] }), later = !l.length && KINDS.some((k) => there.of[k].list.length > 0)
  if (!l.length && !later && !there.undated.length) return null
  return <section data-testid="build-there" className="mt-4">
    <h2 className="text-[13px] font-medium">{t('What was really there')}</h2>
    {l.length > 0 && <div className="mt-2 flex flex-wrap gap-x-7 gap-y-3">{l.map(({ k, x }) => <Tile key={k} kind={k} x={x} day={day} onOpen={onOpen} />)}</div>}
    {later && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('Nothing was taken before this day.')}</p>}
    {there.undated.length > 0 && <button type="button" onClick={() => onUndated(there.undated)} className="mt-1 min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--text-dim)] underline underline-offset-4 rounded-[6px] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{many('{{n}} does not say its day/{{n}} do not say their day', there.undated.length)}</button>}
  </section>
}
