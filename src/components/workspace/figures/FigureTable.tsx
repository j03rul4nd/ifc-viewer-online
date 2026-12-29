// The table of a graph: the same numbers, one row for each point. Each one is
// the same door as its point.

import { useState } from 'react'
import type { Answer } from '../../../lib/workspace/figures/types'
import { Quiet } from '../ui'
import type { Spot } from './Graph'
import { useFig } from './strings'
import type { Say } from './words'

const FIRST = 60
export interface Column { key: string; name: string; a: Answer; say: Say; /** Its series. */ s: number; /** In which place of it each row is. */ at: (i: number) => number | null; hold: (s: Spot) => void }
/** Every series of one graph, or of the ones that are side by side. */
export const cellOf = (c: Column, i: number): string => { const k = c.at(i), v = k === null ? null : c.a.series[c.s]?.values[k]; return v === null || v === undefined ? '–' : c.say.short(v) }
export default function Figures({ columns, rows, first }: { columns: readonly Column[]; /** What each row is. */ rows: readonly string[]; first: string }) {
  const { t } = useFig(), [n, setN] = useState(FIRST), cell = 'py-1.5 pl-4 text-right tabular-nums'
  return (
    <div data-testid="fig-table">
      <div className="overflow-x-auto"><table className="min-w-full sm:min-w-[420px] text-[13px]">
        <thead><tr className="text-[12px] text-[var(--text-dim)]"><th scope="col" className="py-1.5 pr-4 text-left font-normal">{first}</th>{columns.map((c) => <th key={c.key} scope="col" className="py-1.5 pl-4 text-right font-normal align-bottom">{c.name}</th>)}</tr></thead>
        <tbody>{rows.slice(0, n).map((r, i) => <tr key={i} className="border-t border-[var(--hair)]"><th scope="row" className="py-1.5 pr-4 text-left font-normal whitespace-nowrap">{r}</th>
          {columns.map((c) => { const k = c.at(i), known = k !== null && c.a.series[c.s]?.values[k] !== null; return <td key={c.key} className={cell}>{known ? <button type="button" onClick={() => c.hold({ i: k!, s: c.s })} className="min-h-[34px] sm:min-h-0 min-w-[34px] text-right rounded-[6px] hover:underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{cellOf(c, i)}</button> : <span className="text-[var(--text-faint)]">–</span>}</td> })}</tr>)}</tbody>
      </table></div>
      {rows.length > n && <Quiet className="mt-2 !h-[44px] sm:!h-[34px]" onClick={() => setN(n + 500)}>{t('Show more ({{n}})', { n: rows.length - n })}</Quiet>}
    </div>
  )
}
