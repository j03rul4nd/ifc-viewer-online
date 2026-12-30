// Things by their name, as many as a person reads: thousands of rows would stop
// a phone, and the whole list is in the copy.

import { fmtBytes } from '../../../../../lib/workspace/cde/model'
import { SORTS, type Named, type Sort } from '../../../../../lib/workspace/projects/copy/things'
import { wsLocale } from '../../../i18n'
import { fmtInt } from '../../../ui'
import { useC, type Ct } from './strings'

const MOST = 100
export const sortText = (c: Ct, s: Sort): string => (s === 'model' ? c('Models') : s === 'photo' ? c('Photos') : s === 'document' ? c('Documents') : s === 'heavy' ? c('Videos and scans') : c('Everything else'))
/** "Models: 2 · Photos: 40". */
export const countText = (c: Ct, l: readonly Named[]): string => SORTS.flatMap((s) => { const n = l.filter((x) => x.sort === s).length; return n ? [`${sortText(c, s)}: ${fmtInt(n)}`] : [] }).join(' · ')

export function Names({ of, open = false }: { of: readonly Named[]; open?: boolean }) {
  const c = useC()
  return (
    <details open={open} className="mt-1 text-[13px]">
      <summary className="cursor-pointer min-h-[var(--tap,28px)] py-1 rounded-[6px] text-[var(--text-dim)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{countText(c, of)}</summary>
      <ul className="mt-1 max-h-[180px] overflow-y-auto pl-3 border-l border-[var(--border)]">
        {of.slice(0, MOST).map((x, i) => <li key={i} className="flex gap-3 py-0.5"><span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{x.name}</span>{x.size > 0 && <span className="shrink-0 text-[var(--text-dim)] tabular-nums">{fmtBytes(x.size, wsLocale())}</span>}</li>)}
        {of.length > MOST && <li className="py-0.5 text-[var(--text-dim)]">{c('and {{n}} more', { n: fmtInt(of.length - MOST) })}</li>}
      </ul>
    </details>
  )
}
