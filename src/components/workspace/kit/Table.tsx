// Rows with columns that are compared. The head stays, numbers go to the right,
// a press on the head orders, the arrows go through the rows, and what can be
// done with a row comes when it is pointed at. On a phone each one is a few
// lines: a table that is moved sideways is not read.

import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useTx, wsLocale } from '../i18n'
import type { Column } from '../ui'
import { useK } from './strings'

export interface TableProps<T> {
  tour?: string; rows: T[]; primaryHeader: string; columns: Column<T>[]; rowKey: (row: T) => string; primary: (row: T) => ReactNode
  actions?: (row: T) => ReactNode; rowClassName?: (row: T) => string; /** What the first column is ordered by. */ primarySort?: (row: T) => string | number
}

export default function Table<T>({ rows, columns, rowKey, primary, primaryHeader, actions, rowClassName, tour, primarySort }: TableProps<T>) {
  const tx = useTx(), k = useK(), [by, setBy] = useState<{ key: string; down: boolean } | null>(null)
  const list = useMemo(() => {
    const get = by && (by.key === '' ? primarySort : columns.find((c) => c.key === by.key)?.sort); if (!by || !get) return rows
    const same = new Intl.Collator(wsLocale(), { numeric: true, sensitivity: 'base' }), l = rows.map((r) => [get(r), r] as const)
    return l.sort(([a], [b]) => (typeof a === 'number' && typeof b === 'number' ? a - b : same.compare(String(a), String(b))) * (by.down ? -1 : 1)).map(([, r]) => r)
  }, [rows, by, columns, primarySort])
  const head = (key: string, text: string, can: boolean, right?: boolean): ReactNode => {
    if (!can) return text
    const on = by?.key === key, Arrow = on && by.down ? ArrowDown : ArrowUp
    return <button type="button" title={k(on && !by.down ? 'From the last to the first' : 'From the first to the last')} onClick={() => setBy(on ? (by.down ? null : { key, down: true }) : { key, down: false })} className={`k-still group/h inline-flex items-center gap-1 h-[28px] rounded-[6px] font-medium hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${right ? 'flex-row-reverse' : ''} ${on ? 'text-[var(--text)]' : ''}`}>{text}<Arrow aria-hidden size={12} className={on ? '' : 'opacity-0 group-hover/h:opacity-60 group-focus-visible/h:opacity-60'} /></button>
  }
  // The arrows go from the first button of a row to the one of the next: Enter is then of that button.
  const move = (e: React.KeyboardEvent<HTMLTableSectionElement>): void => {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || (e.target as HTMLElement).closest('input, select, textarea, [role=dialog]')) return
    const tr = (e.target as HTMLElement).closest('tr'), to = e.key === 'ArrowDown' ? tr?.nextElementSibling : tr?.previousElementSibling, b = to?.querySelector<HTMLElement>('button, a[href]')
    if (b) { e.preventDefault(); b.focus() }
  }
  const sorted = (key: string): 'ascending' | 'descending' | undefined => (by?.key === key ? (by.down ? 'descending' : 'ascending') : undefined)
  return (
    <div data-tour={tour}>
      <ul className="md:hidden divide-y divide-[var(--hair)] border-y border-[var(--hair)]">
        {list.map((r) => (
          <li key={rowKey(r)} data-cover-card className={`py-3 ${rowClassName?.(r) ?? ''}`}>
            <div className="text-[13px] font-medium min-w-0 [overflow-wrap:anywhere]">{primary(r)}</div>
            <dl className="mt-1.5 grid grid-cols-2 [&>*:only-child]:col-span-2 gap-x-3 gap-y-1.5 text-[13px]">
              {columns.filter((c) => !c.hideOnPhone).map((c) => (
                <div key={c.key} className={`min-w-0 ${c.wide ? 'col-span-2' : ''}`}><dt className="text-[12px] text-[var(--text-faint)]">{c.header}</dt><dd className="[overflow-wrap:anywhere]">{c.cell(r)}</dd></div>))}
            </dl>
            {actions && <div className="mt-2.5 flex flex-wrap gap-2">{actions(r)}</div>}
          </li>))}
      </ul>
      <table className="hidden md:table w-full text-[13px]">
        <thead className="text-left text-[12px] text-[var(--text-dim)]">
          <tr>
            <th aria-sort={sorted('')} className="sticky top-[48px] z-[5] bg-[var(--bg)] h-[34px] pr-4 font-medium [box-shadow:inset_0_-1px_0_var(--hair)]">{head('', primaryHeader, !!primarySort)}</th>
            {columns.map((c) => <th key={c.key} aria-sort={sorted(c.key)} className={`sticky top-[48px] z-[5] bg-[var(--bg)] h-[34px] pr-4 font-medium [box-shadow:inset_0_-1px_0_var(--hair)] ${c.align === 'right' ? 'text-right' : ''} ${c.desktopOnly ? 'hidden lg:table-cell' : ''}`}>{head(c.key, c.header, !!c.sort, c.align === 'right')}</th>)}
            {actions && <th className="sticky top-[48px] z-[5] bg-[var(--bg)] [box-shadow:inset_0_-1px_0_var(--hair)]"><span className="sr-only">{tx('Actions')}</span></th>}
          </tr>
        </thead>
        <tbody onKeyDown={move} className="divide-y divide-[var(--hair)]">
          {list.map((r) => (
            <tr key={rowKey(r)} data-cover-card className={`group/r hover:bg-[var(--point)] ${rowClassName?.(r) ?? ''}`}>
              <td className="h-[44px] py-1.5 pr-4 min-w-[150px] lg:min-w-[200px] [overflow-wrap:anywhere]">{primary(r)}</td>
              {columns.map((c) => <td key={c.key} className={`h-[44px] py-1.5 pr-4 ${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.desktopOnly ? 'hidden lg:table-cell' : ''} ${c.className ?? ''}`}>{c.cell(r)}</td>)}
              {actions && <td className="h-[44px] py-1 text-right whitespace-nowrap"><div className="k-onrow inline-flex gap-1.5 flex-wrap justify-end">{actions(r)}</div></td>}
            </tr>))}
        </tbody>
      </table>
    </div>
  )
}
