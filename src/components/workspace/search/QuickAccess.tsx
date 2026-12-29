// ─── Quick access ─────────────────────────────────────────────────────────────
// Favourites (pinned first) and recents in the desktop sidebar. Everything lives in this browser (lib/workspace/quick-access).

import { Bookmark, Star, Clock, FileText, FolderKanban } from 'lucide-react'
import Sign from '../signs/Sign'
import { useRoundOn } from '../sections/round/on'
import { MAIN_NAV, ROUND_NAV, SECTIONS, TOOLS, forOwn, forRound } from '../registry'
import { useTx, type Tx } from '../i18n'
import type { QuickEntry, QuickRef } from '../../../lib/workspace/quick-access'
import { useProjects } from '../../../lib/workspace/projects/store'
import type { QuickState } from './useQuickAccess'
import { entryTarget, runTarget, type Runner } from './run'

/** The label a person reads for a stored entry (sections follow the language, and what they are called next to one's own projects). */
export function entryLabel(e: QuickEntry, tx: Tx, round = false, own = false): string {
  if (e.kind === 'section') { const s = [...SECTIONS, TOOLS].find((x) => x.id === e.id); return s ? tx((round ? (own ? forOwn(forRound(s), true)[0] ?? forRound(s) : forRound(s)) : s).label) : e.label }
  return e.label
}

export function EntryIcon({ e, size = 14 }: { e: Pick<QuickEntry, 'kind' | 'id'>; size?: number }) {
  const round = useRoundOn()
  if (e.kind === 'section') { const at = [...SECTIONS, TOOLS].find((x) => x.id === e.id), S = (at && round ? forRound(at) : at)?.icon ?? Clock; return <S aria-hidden className="shrink-0" size={size} /> }
  if (e.kind === 'view') return <Bookmark aria-hidden className="shrink-0" size={size} />
  if (round) return <Sign of={e.kind === 'project' ? 'project' : 'document'} />
  return e.kind === 'project' ? <FolderKanban aria-hidden className="shrink-0" size={size} /> : <FileText aria-hidden className="shrink-0" size={size} />
}

/** Drop entries whose section no longer exists or is not open to this person, and projects that were deleted. */
const usable = (e: QuickEntry, allowed: ReadonlySet<string>, real: readonly { id: string }[]) => (e.kind === 'section' ? allowed.has(e.id) : e.kind !== 'project' || !e.id.startsWith('p_') || real.some((p) => p.id === e.id))

/** Star toggle; `ref` is what it stars. */
export function StarButton({ item: target, on, toggle, className = '' }: { item: QuickRef; on: boolean; toggle: (r: QuickRef) => void; className?: string }) {
  const tx = useTx()
  const label = on ? tx('Remove from favourites') : tx('Add to favourites')
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); toggle(target) }}
      className={`grid place-items-center rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] hover:bg-[var(--surface-2)] ${on ? 'text-[var(--accent-text)]' : 'text-[var(--text-faint)] hover:text-[var(--text)]'} ${className}`}>
      <Star aria-hidden size={13} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}

/**
 * What the recents say. With the short menu a tool opened yesterday has no line
 * of its own, so it belongs here; but one at the most, or it pushes the projects
 * out, and never the account pages, which are always in sight. Three in all: a
 * list to choose from is the menu, not this.
 */
export function recentOf(list: readonly QuickEntry[], round: boolean): QuickEntry[] {
  const nav: readonly string[] = round ? ROUND_NAV : MAIN_NAV
  let tools = 0
  return list.filter((e) => {
    if (e.kind !== 'section') return true
    // The issues are in Work, that is always in sight.
    if (nav.includes(e.id) || e.id === TOOLS.id || (round && e.id === 'issues')) return false
    return !round || (SECTIONS.find((s) => s.id === e.id)?.group !== 'account' && ++tools <= 1)
  }).slice(0, round ? 3 : 4)
}

/** Desktop sidebar block: favourites, then a few recents not already starred. */
export function QuickAccessNav({ quick, runner, allowed, round }: { quick: QuickState; runner: Runner; allowed: ReadonlySet<string>; round: boolean }) {
  const tx = useTx(), real = useProjects()
  const favs = quick.favourites.filter((e) => usable(e, allowed, real))
  const recent = recentOf(quick.recents.filter((e) => usable(e, allowed, real) && !quick.favKeys.has(e.key)), round)
  if (!favs.length && !recent.length) return null
  const row = (e: QuickEntry) => (
    <li key={e.key} className="group flex items-center">
      <button type="button" onClick={() => runTarget(entryTarget(e), runner)}
        className="flex-1 min-w-0 h-[40px] sm:h-[32px] px-2.5 flex items-center gap-2.5 rounded-[7px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">
        <EntryIcon e={e} size={14} /><span className="truncate">{entryLabel(e, tx, round, real.some((p) => !p.example))}</span>
      </button>
    </li>
  )
  return (
    <div className="mt-4" data-testid="ws-quick-nav">
      {favs.length > 0 && (
        <>
          <p className="mb-1 px-2.5 text-[12px] font-medium text-[var(--text-faint)]">{tx('Favourites')}</p>
          <ul className="flex flex-col gap-0.5">{favs.map(row)}</ul>
        </>
      )}
      {recent.length > 0 && (
        <>
          <p className={`${favs.length ? 'mt-3 ' : ''}mb-1 px-2.5 text-[12px] font-medium text-[var(--text-faint)]`}>{tx('Recent')}</p>
          <ul className="flex flex-col gap-0.5">{recent.map(row)}</ul>
        </>
      )}
    </div>
  )
}
