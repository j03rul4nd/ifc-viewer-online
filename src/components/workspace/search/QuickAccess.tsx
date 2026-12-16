// ─── Quick access ─────────────────────────────────────────────────────────────
// Favourites (pinned first), recents and most used, in the desktop sidebar and
// on the overview. Everything lives in this browser (lib/workspace/quick-access).

import { Star, Clock, FileText, FolderKanban, TrendingUp } from 'lucide-react'
import { SECTIONS } from '../registry'
import { useTx, type Tx } from '../i18n'
import type { QuickEntry, QuickRef } from '../../../lib/workspace/quick-access'
import type { QuickState } from './useQuickAccess'
import { entryTarget, runTarget, type Runner } from './run'

/** The label a person reads for a stored entry (sections follow the language). */
export function entryLabel(e: QuickEntry, tx: Tx): string {
  if (e.kind === 'section') { const s = SECTIONS.find((x) => x.id === e.id); return s ? tx(s.label) : e.label }
  return e.label
}

export function EntryIcon({ e, size = 14 }: { e: Pick<QuickEntry, 'kind' | 'id'>; size?: number }) {
  if (e.kind === 'section') { const S = SECTIONS.find((x) => x.id === e.id)?.icon ?? Clock; return <S aria-hidden size={size} /> }
  return e.kind === 'project' ? <FolderKanban aria-hidden size={size} /> : <FileText aria-hidden size={size} />
}

/** Drop entries whose section no longer exists or is not open to this person. */
const usable = (e: QuickEntry, allowed: ReadonlySet<string>) => e.kind !== 'section' || allowed.has(e.id)

/** Star toggle; `ref` is what it stars. */
export function StarButton({ item: target, on, toggle, className = '' }: { item: QuickRef; on: boolean; toggle: (r: QuickRef) => void; className?: string }) {
  const tx = useTx()
  const label = on ? tx('Remove from favourites') : tx('Add to favourites')
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); toggle(target) }}
      className={`grid place-items-center rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] hover:bg-[var(--surface-2)] ${on ? 'text-[var(--accent)]' : 'text-[var(--text-faint)] hover:text-[var(--text)]'} ${className}`}>
      <Star aria-hidden size={13} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}

/** Desktop sidebar block: favourites, then a few recents not already starred. */
export function QuickAccessNav({ quick, runner, allowed }: { quick: QuickState; runner: Runner; allowed: ReadonlySet<string> }) {
  const tx = useTx()
  const favs = quick.favourites.filter((e) => usable(e, allowed))
  const recent = quick.recents.filter((e) => usable(e, allowed) && !quick.favKeys.has(e.key)).slice(0, 4)
  if (!favs.length && !recent.length) return null
  const row = (e: QuickEntry) => (
    <li key={e.key} className="group flex items-center">
      <button type="button" onClick={() => runTarget(entryTarget(e), runner)}
        className="flex-1 min-w-0 h-[40px] sm:h-[28px] px-2.5 flex items-center gap-2.5 rounded-[7px] text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">
        <EntryIcon e={e} size={14} /><span className="truncate">{entryLabel(e, tx)}</span>
      </button>
    </li>
  )
  return (
    <div className="mt-4" data-testid="ws-quick-nav">
      {favs.length > 0 && (
        <>
          <p className="mb-1 px-2.5 text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--text-faint)]">{tx('Favourites')}</p>
          <ul className="flex flex-col gap-0.5">{favs.map(row)}</ul>
        </>
      )}
      {recent.length > 0 && (
        <>
          <p className={`${favs.length ? 'mt-3 ' : ''}mb-1 px-2.5 text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--text-faint)]`}>{tx('Recent')}</p>
          <ul className="flex flex-col gap-0.5">{recent.map(row)}</ul>
        </>
      )}
    </div>
  )
}

/** Overview panel: three short columns. Hidden until there is something to show. */
export function QuickAccessPanel({ quick, runner, allowed }: { quick: QuickState; runner: Runner; allowed: ReadonlySet<string> }) {
  const tx = useTx()
  const cols: Array<{ id: string; title: string; Icon: typeof Star; items: QuickEntry[]; empty: string }> = [
    { id: 'favourites', title: tx('Favourites'), Icon: Star, items: quick.favourites.filter((e) => usable(e, allowed)).slice(0, 6), empty: tx('Star a section, project or file to pin it here.') },
    { id: 'recent', title: tx('Recent'), Icon: Clock, items: quick.recents.filter((e) => usable(e, allowed) && e.key !== 'section:overview').slice(0, 6), empty: tx('The pages you open show up here.') },
    { id: 'most-used', title: tx('Most used'), Icon: TrendingUp, items: quick.mostUsed.filter((e) => usable(e, allowed) && e.key !== 'section:overview').slice(0, 6), empty: tx('What you open most, once you have used the workspace a while.') },
  ]
  if (cols.every((c) => !c.items.length)) return null
  return (
    <section aria-labelledby="ws-quick" className="mb-6" data-tour="quick-access" data-testid="ws-quick-panel">
      <h2 id="ws-quick" className="mb-2 text-[12px] font-medium uppercase tracking-[0.04em] text-[var(--text-faint)]">{tx('Quick access')}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {cols.map(({ id, title, Icon, items, empty }) => (
          <div key={id} className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3 min-w-0">
            <p className="mb-1.5 flex items-center gap-1.5 text-[12px] text-[var(--text-dim)]"><Icon aria-hidden size={13} />{title}</p>
            {items.length === 0 ? <p className="text-[12px] text-[var(--text-faint)]">{empty}</p> : (
              <ul className="flex flex-col">
                {items.map((e) => (
                  <li key={e.key} className="flex items-center gap-1 min-w-0">
                    <button type="button" onClick={() => runTarget(entryTarget(e), runner)}
                      className="flex-1 min-w-0 h-[40px] sm:h-[30px] px-1.5 flex items-center gap-2 rounded-[6px] text-[13px] text-left hover:bg-[var(--surface-2)]">
                      <span className="text-[var(--text-faint)]"><EntryIcon e={e} /></span>
                      <span className="truncate">{entryLabel(e, tx)}</span>
                      {id === 'most-used' && <span className="ml-auto text-[11px] tabular-nums text-[var(--text-faint)]">×{e.count}</span>}
                    </button>
                    <StarButton item={e} on={quick.favKeys.has(e.key)} toggle={quick.toggle} className="w-10 h-10 sm:w-7 sm:h-7 shrink-0" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
