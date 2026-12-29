// The first rows of a sheet, as they are in the file, with the number of their
// row. The headings and the numbers stay in sight.

import type { Look } from '../../../../lib/workspace/tables/desk'
import { ring } from './parts'
import type { Words } from './strings'

const cell = 'px-2 py-1.5 text-left align-top border-b border-[var(--border)] max-w-[260px] [overflow-wrap:anywhere]'
export function Grid({ look, words: { t, num }, name, busy }: { look: Look; words: Words; name: string; busy: boolean }) {
  const mark = { in: ['✓', 'var(--ok)', t('in the model')], out: ['✕', 'var(--danger)', t('not in the model')], apart: ['–', 'var(--text-dim)', t('not counted')] } as const, key = look.key?.column
  return (
    <div role="region" tabIndex={0} aria-label={name} aria-busy={busy} data-testid="table-grid" className={`mt-3 max-h-[min(46dvh,420px)] overflow-auto overscroll-contain rounded-[8px] border border-[var(--border)] ${ring} ${busy ? 'opacity-60' : ''}`}>
      <table className="w-max min-w-full border-separate border-spacing-0 text-[12.5px]">
        <thead><tr>
          <th scope="col" className={`${cell} sticky left-0 top-0 z-20 bg-[var(--surface-2)] font-medium text-[var(--text-dim)]`}>{t('Row')}</th>
          {look.names.map((n, c) => <th key={n} scope="col" data-key={c === key || undefined} className={`${cell} sticky top-0 z-10 bg-[var(--surface-2)] font-semibold ${c === key ? 'shadow-[inset_0_-2px_0_var(--accent)]' : ''}`}>{n}</th>)}
        </tr></thead>
        <tbody>{look.rows.map((r) => (
          <tr key={r.row} data-is={r.is ?? undefined}>
            <th scope="row" className={`${cell} sticky left-0 z-10 bg-[var(--surface)] whitespace-nowrap font-normal tabular-nums text-[var(--text-dim)]`}>{num(r.row)}{r.is && <> <span aria-hidden style={{ color: mark[r.is][1] }}>{mark[r.is][0]}</span><span className="sr-only">{mark[r.is][2]}</span></>}</th>
            {look.names.map((n, c) => <td key={n} className={cell}>{r.none.includes(c) ? <em className="text-[var(--text-dim)]">{t('no result saved')}</em> : r.cells[c] ?? ''}</td>)}
          </tr>))}</tbody>
      </table>
    </div>
  )
}

/** Sheets of the book: a few as tabs, and more than that in a list. */
export function Sheets({ look, onPick, words: { t } }: { look: Look; onPick: (i: number) => void; words: Words }) {
  if (look.sheets.length < 2) return null
  if (look.sheets.length > 6) return <select aria-label={t('Sheets')} value={look.sheet} onChange={(e) => onPick(Number(e.target.value))} className={`mt-4 w-full h-[44px] sm:h-[34px] rounded-[8px] border border-[var(--border-control,var(--border))] bg-[var(--surface-2)] px-2.5 text-[13px] text-[var(--text)] ${ring}`}>{look.sheets.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}</select>
  const move = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!by) return
    e.preventDefault(); const i = (look.sheet + by + look.sheets.length) % look.sheets.length; onPick(i); e.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')[i]?.focus()
  }
  return (
    <div role="tablist" aria-label={t('Sheets')} onKeyDown={move} className="mt-4 flex flex-wrap gap-1">
      {look.sheets.map((s, i) => <button key={s.name} type="button" role="tab" aria-selected={i === look.sheet} tabIndex={i === look.sheet ? 0 : -1} onClick={() => onPick(i)} className={`h-[44px] sm:h-[32px] max-w-full truncate rounded-[8px] px-3 text-[13px] ${ring} ${i === look.sheet ? 'bg-[var(--chosen,var(--surface-2))] font-medium text-[var(--text)]' : 'text-[var(--text-dim)] hover:bg-[var(--surface-2)]'}`}>{s.name}</button>)}
    </div>
  )
}
