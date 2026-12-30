// The long lists of a round: groups that open, a few rows at a time, and the
// arrow keys to go through them while the 3D follows. Rows that read the same
// are one, with its number (./alike).

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { fmtInt } from '../../ui'
import What from '../../what/What'
import type { About } from '../../../../lib/workspace/what/about'
import { bundles, lookAtAll } from './alike'
import { useR } from './strings'
import type { Look } from './view'

const PAGE = 40, FIRST = 8
export interface RowGroup<T> { id: string; title: ReactNode; /** What the title names, and its word, for who does not know it. */ what?: { of: About; name: string } | null; note?: ReactNode; n: number; rows: T[] }

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]'

/** One at a time, for who wants to see each of them. */
function Steps<T>({ of, look, chosen, onLook }: { of: T[]; look: (x: T) => Look | null; chosen: string | null; onLook: (l: Look) => void }) {
  const r = useR(), each = of.flatMap((x) => look(x) ?? []), all = lookAtAll(of, look), at = each.findIndex((l) => l.key === chosen)
  if (each.length < 2 || !all) return null
  const arrow = `inline-grid place-items-center w-11 h-11 lg:w-8 lg:h-8 rounded-[6px] border border-[var(--border-control)] hover:border-[var(--text-dim)] ${focusRing}`
  return (
    <div className="flex items-center gap-2 pl-[23px] pr-2 pb-2 pt-1 text-[13px] text-[var(--text-dim)] bg-[var(--surface-2)] rounded-b-[6px]">
      <button type="button" aria-label={r('The previous one')} className={arrow} onClick={() => onLook(at < 0 ? each[each.length - 1] : at === 0 ? all : each[at - 1])}><ChevronLeft aria-hidden size={15} /></button>
      <span role="status" className="min-w-0 tabular-nums">{at < 0 ? r('All {{n}} at once', { n: fmtInt(each.length) }) : r('{{n}} of {{of}}', { n: fmtInt(at + 1), of: fmtInt(each.length) })}</span>
      <button type="button" aria-label={r('The next one')} className={arrow} onClick={() => onLook(at === each.length - 1 ? all : each[at + 1])}><ChevronRight aria-hidden size={15} /></button>
    </div>
  )
}

export default function Rows<T>({ groups: given, rowId, row, chosen, look, onLook, alike, last }: {
  groups: ReadonlyArray<RowGroup<T>>; rowId: (x: T) => string; /** `many`: it stands for several. */ row: (x: T, many: boolean) => ReactNode
  chosen: string | null; onLook: (l: Look) => void; /** Null: there is nothing to look at. */ look: (x: T) => Look | null; /** The same for the ones that read the same. */ alike: (x: T) => string; /** Goes after the others. */ last?: (x: T) => boolean
}) {
  const r = useR(), box = useRef<HTMLDivElement>(null)
  // Neither function changes what it says for the same lists.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const groups = useMemo(() => given.map((g) => ({ ...g, rows: bundles(g.rows, alike, last) })), [given])
  // Few problems: every kind open. Many: the first kind, the rest one click away. Of each, its first rows.
  const few = groups.reduce((n, g) => n + g.rows.length, 0) <= PAGE
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [shown, setShown] = useState<Record<string, number>>({})
  const isOpen = (g: { id: string }, i: number): boolean => open[g.id] ?? (few || i === 0)
  /** The row that waits for its group to grow, after an arrow at its end. */
  const next = useRef<string | null>(null)
  useEffect(() => { if (!next.current) return; const el = box.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(next.current)}"]`); if (el) { next.current = null; el.focus() } })

  const onKey = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const all = [...(box.current?.querySelectorAll<HTMLButtonElement>('button[data-row]') ?? [])], at = all.indexOf(document.activeElement as HTMLButtonElement)
    if (at < 0) return
    e.preventDefault()
    const to = all[at + (e.key === 'ArrowDown' ? 1 : -1)], here = all[at]
    const more = here.dataset.more
    if (e.key === 'ArrowDown' && more) {
      const g = groups.find((x) => x.id === more)!, n = shown[more] ?? FIRST
      if (g.rows[n]) { next.current = rowId(g.rows[n][0]); setShown((s) => ({ ...s, [more]: n + PAGE })) }
      return
    }
    if (!to) return
    to.focus(); to.scrollIntoView({ block: 'nearest' }); if (to.getAttribute('aria-disabled') !== 'true') to.click()
  }, [groups, shown, rowId])

  return (
    <div ref={box} onKeyDown={onKey} className="border-t border-[var(--border)]">
      {groups.map((g, i) => {
        const on = isOpen(g, i), n = shown[g.id] ?? FIRST, rows = on ? g.rows.slice(0, n) : []
        return (
          <section key={g.id} className="border-b border-[var(--border)]">
            <h3 className="m-0 flex items-start">
              <button type="button" aria-expanded={on} onClick={() => setOpen((o) => ({ ...o, [g.id]: !on }))} className={`flex-1 min-w-0 flex items-start gap-2 min-h-[44px] py-2.5 text-left rounded-[6px] ${focusRing}`}>
                <ChevronRight aria-hidden size={15} className={`mt-[3px] shrink-0 text-[var(--text-dim)] motion-safe:transition-transform ${on ? 'rotate-90' : ''}`} />
                <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium [overflow-wrap:anywhere]">{g.title}</span>{on && g.note && <span className="block mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{g.note}</span>}</span>
                <span className="shrink-0 mt-px text-[13px] tabular-nums text-[var(--text-dim)]">{fmtInt(g.n)}</span>
              </button>
              {g.what && <What of={g.what.of} mark={g.what.name} className="mt-[9px] ml-1.5" />}
            </h3>
            {on && (
              <ul className="pb-2">
                {rows.map((xs, k) => {
                  const id = rowId(xs[0]), many = xs.length > 1, all = lookAtAll(xs, look), ok = !!all, sel = !!chosen && (all?.key === chosen || (many && xs.some((x) => look(x)?.key === chosen)))
                  return (
                    <li key={id}>
                      <button type="button" data-row={id} data-more={k === rows.length - 1 && g.rows.length > n ? g.id : undefined} aria-pressed={ok ? sel : undefined} aria-disabled={!ok || undefined} onClick={() => { if (all) onLook(all) }}
                        className={`w-full min-h-[44px] lg:min-h-0 pl-[23px] pr-2 py-2 flex items-start gap-3 text-left ${sel && many ? 'rounded-t-[6px]' : 'rounded-[6px]'} text-[13px] ${focusRing} ${sel ? 'bg-[var(--chosen,var(--surface-2))]' : ok ? 'hover:bg-[var(--surface-2)]' : 'cursor-default'}`}><span className="flex-1 min-w-0">{row(xs[0], many)}</span>{many && <span data-testid="alike" className="shrink-0 tabular-nums text-[13px] text-[var(--text-dim)]">×{fmtInt(xs.length)}</span>}</button>
                      {sel && many && <Steps of={xs} look={look} chosen={chosen} onLook={onLook} />}
                    </li>
                  )
                })}
                {g.rows.length > n && <li><button type="button" onClick={() => setShown((s) => ({ ...s, [g.id]: n + PAGE * 5 }))} className={`min-h-[44px] sm:min-h-[34px] pl-[23px] pr-3 text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${focusRing}`}>{r('Show more ({{n}})', { n: fmtInt(g.rows.length - n) })}</button></li>}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
