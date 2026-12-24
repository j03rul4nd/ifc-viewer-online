// ─── Workspace command palette ────────────────────────────────────────────────
// Ctrl/Cmd+K or the header button. One box to find a section, project, file,
// person, feature or help page, or to run an action. Empty query: favourites
// and recents. Keyboard: ↑/↓ move, Enter opens, Esc closes. ARIA combobox
// with a grouped listbox; the input keeps focus, the active row is announced
// through aria-activedescendant.

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, CornerDownLeft, Zap, LifeBuoy, User, Sparkles, X, ListTodo, CircleCheck, Clapperboard, Globe } from 'lucide-react'
import { useTx } from '../i18n'
import type { SectionId } from '../registry'
import type { WorkspaceData } from '../sample-data'
import { pinFavourites, type QuickRef } from '../../../lib/workspace/quick-access'
import { useRoundOn } from '../sections/round/on'
import { buildItems, kindLabel, searchItems, type ResultGroup, type SearchItem } from './items'
import { runItem, entryTarget, type Runner } from './run'
import { EntryIcon, StarButton, entryLabel } from './QuickAccess'
import { useIssues } from '../../../lib/workspace/issues/store'
import { useProjects } from '../../../lib/workspace/projects/store'
import { loadWork } from '../../../lib/workspace/work/store'
import { loadFileScenes } from '../../../lib/workspace/cde/file-scenes'
import { localCdeStore } from '../../../lib/workspace/cde/store'
import type { CdeState } from '../../../lib/workspace/cde/model'
import { loadPages } from '../../../lib/client-pages/config'
import type { QuickState } from './useQuickAccess'

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

function ItemIcon({ item }: { item: SearchItem }) {
  if (item.kind === 'section') return <EntryIcon e={{ kind: 'section', id: item.target.type === 'section' ? item.target.id : '' }} />
  if (item.kind === 'project' || item.kind === 'file') return <EntryIcon e={{ kind: item.kind, id: item.key }} />
  const I = { action: Zap, task: CircleCheck, issue: ListTodo, scene: Clapperboard, page: Globe, person: User, feature: Sparkles, help: LifeBuoy }[item.kind]
  return <I aria-hidden size={14} />
}

interface PaletteProps {
  data: WorkspaceData
  visible: ReadonlyArray<{ id: SectionId; label?: string }>
  runner: Runner
  quick: QuickState
  onClose: () => void
}

export function CommandPalette({ data, visible, runner, quick, onClose, inline = false }: PaletteProps & { /** Render in place (server render in tests); the app portals it to <body> so the phone nav can't cover it. */ inline?: boolean }) {
  const tx = useTx()
  const uid = useId(), round = useRoundOn()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const issues = useIssues() ?? undefined, projects = useProjects()
  // Read once: the palette is mounted each time it opens.
  const [kept] = useState(() => ({ work: loadWork() ?? [], scenes: loadFileScenes(), pages: loadPages() }))
  const [cde, setCde] = useState<CdeState | null>(null)
  useEffect(() => { let live = true; void localCdeStore.load().then((s) => { if (live) setCde(s) }).catch(() => { /* no files on this device */ }); return () => { live = false } }, [])
  const items = useMemo(() => buildItems(data, tx, { visible, issues, projects, cde, ...kept }), [data, tx, visible, issues, projects, cde, kept])
  const byKey = useMemo(() => new Map(items.map((i) => [i.key, i])), [items])

  const groups: Array<ResultGroup & { title: string }> = useMemo(() => {
    if (query.trim()) {
      return searchItems(items, query).map((g) => ({ ...g, title: kindLabel(g.kind, tx), items: g.kind === 'action' ? g.items : pinFavourites(g.items, quick.favKeys) }))
    }
    // Nothing typed: favourites, recents, then the actions.
    const fromEntry = (e: QuickState['recents'][number]): SearchItem | null => {
      const known = byKey.get(e.key)
      if (known) return known
      if (e.kind === 'section') return null // not open to this person any more
      return { key: e.key, kind: e.kind, label: entryLabel(e, tx, round), target: entryTarget(e), starrable: true }
    }
    const favs = quick.favourites.map(fromEntry).filter((x): x is SearchItem => !!x)
    const recent = quick.recents.filter((e) => !quick.favKeys.has(e.key)).map(fromEntry).filter((x): x is SearchItem => !!x).slice(0, 6)
    const out: Array<ResultGroup & { title: string }> = []
    if (favs.length) out.push({ kind: 'section', title: tx('Favourites'), items: favs })
    if (recent.length) out.push({ kind: 'section', title: tx('Recent'), items: recent })
    out.push({ kind: 'action', title: kindLabel('action', tx), items: items.filter((i) => i.kind === 'action') })
    // With the short menu, here is all the rest: nobody has to know the name of a tool to find it.
    if (round) { const said = new Set([...favs, ...recent].map((i) => i.key)); out.push({ kind: 'section', title: tx('All tools'), items: items.filter((i) => i.kind === 'section' && !said.has(i.key)) }) }
    return out
  }, [query, items, byKey, quick, tx, round])

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups])
  useEffect(() => { setActive(0) }, [query])
  useEffect(() => { input.current?.focus() }, [])
  const optId = (i: number) => `${uid}-opt-${i}`
  useEffect(() => { document.getElementById(optId(active))?.scrollIntoView?.({ block: 'nearest' }) })

  const choose = (item: SearchItem | undefined) => {
    if (!item) return
    onClose()
    runItem(item, runner)
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (flat.length ? (a + 1) % flat.length : 0)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (flat.length ? (a - 1 + flat.length) % flat.length : 0)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(Math.max(0, flat.length - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); choose(flat[active]) }
    else if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'Tab') e.preventDefault() // focus stays in the dialog
  }

  const listId = `${uid}-list`
  let n = -1
  const node = (
    <div className="fixed inset-0 z-[55] bg-[var(--overlay)] flex items-start justify-center sm:px-3 sm:pt-[12vh]" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={tx('Search the workspace')} onMouseDown={(e) => e.stopPropagation()}
        className="w-full h-[100dvh] sm:h-auto max-w-[600px] sm:rounded-[12px] sm:border border-[var(--border)] bg-[var(--surface)] shadow-xl overflow-hidden flex flex-col" data-testid="ws-palette">
        <div className="flex items-center gap-2.5 px-4 h-[56px] sm:h-[50px] shrink-0 border-b border-[var(--border)]">
          <Search aria-hidden size={16} className="text-[var(--text-faint)] shrink-0" />
          <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey}
            role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={flat.length ? optId(active) : undefined}
            aria-label={tx('Search the workspace')} placeholder={tx('Search sections, projects, files, people, help…')}
            className="flex-1 min-w-0 bg-transparent outline-none text-[14.5px] text-[var(--text)] placeholder:text-[var(--text-faint)]" />
          <kbd className="hidden sm:inline text-[12px] px-1.5 py-0.5 rounded-[5px] border border-[var(--border)] text-[var(--text-faint)]">Esc</kbd>
          <button type="button" onClick={onClose} aria-label={tx('Close')} className="sm:hidden -mr-2 grid place-items-center w-[40px] h-[40px] rounded-[8px] text-[var(--text-dim)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><X size={18} aria-hidden /></button>
        </div>
        <div ref={list} id={listId} role="listbox" aria-label={tx('Results')} className="flex-1 sm:flex-none sm:max-h-[min(60vh,440px)] overflow-y-auto py-1.5">
          {flat.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-[var(--text-dim)]" role="status">{tx('Nothing matches “{{q}}”.', { q: query.trim() })}</p>}
          {groups.map((g, gi) => (
            <div key={g.title} role="group" aria-labelledby={`${uid}-g${gi}`}>
              <p id={`${uid}-g${gi}`} role="presentation" className="px-4 pt-2 pb-1 text-[12px] font-medium uppercase tracking-[0.04em] text-[var(--text-faint)]">{g.title}</p>
              {g.items.map((item) => {
                const i = ++n
                const on = i === active
                const starred = quick.favKeys.has(item.key)
                const ref: QuickRef | null = item.starrable
                  ? item.target.type === 'section' ? { kind: 'section', id: item.target.id, label: item.label }
                  : item.target.type === 'project' ? { kind: 'project', id: item.target.id, label: item.label }
                  : { kind: 'file', id: item.label, label: item.label, parent: item.target.type === 'file' ? item.target.project ?? undefined : undefined }
                  : null
                return (
                  <div key={item.key} id={optId(i)} role="option" aria-selected={on}
                    onMouseMove={() => { if (!on) setActive(i) }} onClick={() => choose(item)}
                    className={`mx-1.5 px-2.5 h-[44px] sm:h-[38px] flex items-center gap-2.5 rounded-[7px] cursor-pointer ${on ? 'bg-[var(--surface-2)] text-[var(--text)]' : 'text-[var(--text-dim)]'}`}>
                    <span className="text-[var(--text-faint)] shrink-0"><ItemIcon item={item} /></span>
                    <span className="truncate text-[13.5px] text-[var(--text)]">{item.label}</span>
                    {item.hint && <span className="truncate text-[12px] text-[var(--text-faint)] min-w-0 flex-1">{item.hint}</span>}
                    {!item.hint && <span className="flex-1" />}
                    {ref && (starred || on) && <StarButton item={ref} on={starred} toggle={quick.toggle} className="w-10 h-10 sm:w-6 sm:h-6 shrink-0" />}
                    {on && <CornerDownLeft aria-hidden size={13} className="shrink-0 text-[var(--text-faint)]" />}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        <div className="hidden sm:flex items-center gap-4 px-4 h-[34px] border-t border-[var(--border)] text-[12px] text-[var(--text-faint)]">
          <span>↑↓ {tx('to move')}</span><span>↵ {tx('to open')}</span><span>Esc {tx('to close')}</span>
        </div>
      </div>
    </div>
  )
  return inline ? node : createPortal(node, document.body)
}

/** Header search button + Ctrl/Cmd+K, and the star for the page being shown. */
export function WorkspaceSearch({ data, visible, runner, quick, current }: Omit<PaletteProps, 'onClose'> & { current: QuickRef }) {
  const tx = useTx()
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o) }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  const close = () => { setOpen(false); setTimeout(() => opener.current?.focus(), 0) }
  const shortcut = isMac() ? '⌘K' : 'Ctrl K'
  return (
    <>
      <StarButton item={current} on={quick.favKeys.has(`${current.kind}:${current.id}`)} toggle={quick.toggle} className="hidden sm:grid sm:w-8 sm:h-8" />
      <button ref={opener} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K"
        aria-label={tx('Search')} title={`${tx('Search')} (${shortcut})`} data-testid="ws-search-button"
        className="h-[var(--tap,40px)] sm:h-8 min-w-[var(--tap,40px)] sm:min-w-[40px] justify-center sm:justify-start flex items-center gap-2 rounded-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] sm:border sm:border-[var(--border)] px-2 sm:pl-2.5 sm:pr-1.5 text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">
        <Search aria-hidden size={15} />
        <span className="hidden md:inline text-[12.5px]">{tx('Search')}</span>
        <kbd className="hidden md:inline text-[12px] px-1.5 py-px rounded-[4px] bg-[var(--surface-2)] text-[var(--text-faint)]">{shortcut}</kbd>
      </button>
      {open && <CommandPalette data={data} visible={visible} runner={runner} quick={quick} onClose={close} />}
    </>
  )
}
