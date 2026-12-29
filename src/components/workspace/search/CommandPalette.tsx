// ─── Workspace command palette ────────────────────────────────────────────────
// Ctrl/Cmd+K or the header button. One box to find a section, project, file,
// person, feature or help page, or to run an action. Empty query: favourites
// and recents. Keyboard: ↑/↓ move, Enter opens, Esc closes. ARIA combobox
// with a grouped listbox; the input keeps focus, the active row is announced
// through aria-activedescendant.

import { Suspense, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, CornerDownLeft, MoreHorizontal, Zap, LifeBuoy, User, Sparkles, X, ListTodo, CircleCheck, Clapperboard, Globe, Box, Paperclip, Building2, MessageCircle } from 'lucide-react'
import Sign from '../signs/Sign'
import { useTranslation } from 'react-i18next'
import { useTx } from '../i18n'
import type { SectionId } from '../registry'
import type { WorkspaceData } from '../sample-data'
import { pinFavourites, type QuickRef } from '../../../lib/workspace/quick-access'
import { isSiteOn } from '../../../lib/evidence/flag'
import { useRoundOn } from '../sections/round/on'
import { bestScore, fold } from './fuzzy'
import { newerFile } from '../../../lib/workspace/projects/newer'
import { useG } from '../together/strings'
import { buildItems, hasMenu, KIND_ORDER, kindLabel, searchItems, type ResultGroup, type SearchItem } from './items'
import { runItem, entryTarget, type Runner } from './run'
import { useH } from '../hours/strings'
import { EntryIcon, StarButton, entryLabel } from './QuickAccess'
import { everybodyOpen } from '../sections/all-work/names'
import { useRereads } from '../../../lib/workspace/round/reread'
import { useIssues } from '../../../lib/workspace/issues/store'
import { useProjects } from '../../../lib/workspace/projects/store'
import { loadWork } from '../../../lib/workspace/work/store'
import { loadFileScenes } from '../../../lib/workspace/cde/file-scenes'
import { localCdeStore } from '../../../lib/workspace/cde/store'
import type { CdeState } from '../../../lib/workspace/cde/model'
import { loadPages } from '../../../lib/client-pages/config'
import { projectIdFromPath, type QuickState } from './useQuickAccess'
import { page } from '../page'
import type { PapersSay } from './papers-say'
import type { Found, Piece } from './pieces'
import { useBuilding } from './useBuilding'
import { Avatar } from '../work/People'
import { isKey } from '../../../lib/workspace/acts/keys'
import { useFigureAsked } from './useFigureAsked'
import { useWorkAsked } from './useWorkAsked'
import type { SaidNow } from '../acts/Said'
import { useY } from '../acts/strings'
import { keepLast, lastOnes } from './last'

const PieceFound = page(() => import('./PieceFound')), Said = page(() => import('../acts/Said')), Keys = page(() => import('../acts/Keys'))

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

/** The way out when nothing answers. */
const ASK = 'action:ask'
const isAsk = (i: SearchItem | undefined): boolean => !!i?.key.startsWith(ASK)
/** Said whole, in two lines: a number cut in half says another one. */
/** Of a paper, and not of a photo: where it says it is read whole. */
const PAPER = /tab=documents/
const whole = (i: SearchItem): boolean => i.kind === 'building' || i.kind === 'act' || i.kind === 'talk' || (i.kind === 'document' && PAPER.test(i.target.type === 'path' ? i.target.path : '')) || /^(asked|about):/.test(i.key) || isAsk(i)

/** The kinds of the search that are things of the workspace. */
const SIGN = { building: 'project', task: 'task', issue: 'issue', document: 'document', scene: 'scene', person: 'person', version: 'version', help: 'help' } as const
function ItemIcon({ item }: { item: SearchItem }) {
  const round = useRoundOn()
  if (item.face) return <Avatar id={item.face} size={22} />
  if (item.sign) return <Sign of={item.sign} />
  // In the menu of one thing all the rows are of it.
  if (item.key.startsWith('act:menu:')) return null
  if (item.key.startsWith('view:')) return <EntryIcon e={{ kind: 'view', id: item.key }} />
  if (item.kind === 'section') return <EntryIcon e={{ kind: 'section', id: item.target.type === 'section' ? item.target.id : item.key === 'page:hours' ? 'team' : item.key.startsWith('figure:') ? 'work' : '' }} />
  if (item.kind === 'project' || item.kind === 'file') return <EntryIcon e={{ kind: item.kind, id: item.key }} />
  if (isAsk(item) && item.target.type === 'action') return <MessageCircle aria-hidden size={14} />
  const s = round ? (SIGN as Partial<Record<string, (typeof SIGN)[keyof typeof SIGN]>>)[item.kind] : undefined
  if (s) return <Sign of={s} />
  const I = { act: CornerDownLeft, version: Box, talk: MessageCircle, building: Building2, action: Zap, task: CircleCheck, issue: ListTodo, document: Paperclip, scene: Clapperboard, page: Globe, person: User, piece: Box, feature: Sparkles, help: LifeBuoy }[item.kind]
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
  // Something to do, said in a sentence or chosen of a result. What is done is what was seen: Return waits for the line of what is written now.
  const y = useY(), [said, setSaid] = useState<SaidNow | null>(null), [of, setOf] = useState<SearchItem | null>(null), [early, setEarly] = useState(false), [keys, setKeys] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  /** Whether the press began on the dark part: it closes when it is lifted, so that the same touch does not press what is under it. */
  const outside = useRef(false)
  const list = useRef<HTMLDivElement>(null)
  const issues = useIssues() ?? undefined, projects = useProjects()
  // Read once: the palette is mounted each time it opens.
  const [kept] = useState(() => ({ work: loadWork() ?? [], scenes: loadFileScenes(), pages: loadPages() }))
  const [cde, setCde] = useState<CdeState | null>(null)
  useEffect(() => { let live = true; void localCdeStore.load().then((s) => { if (live) setCde(s) }).catch(() => { /* no files on this device */ }); return () => { live = false } }, [])
  // How it is done: read when somebody writes a question, with the search of the help and not by the letters of its titles.
  const h = useH(), g = useG(), { i18n } = useTranslation(), lang = i18n.language || 'en', [reports, setReports] = useState<SearchItem[]>([]), [help, setHelp] = useState<{ answer: (q: string) => SearchItem[]; asked: (q: string) => boolean; none: (q: string) => ReturnType<typeof import('../help/find').noAnswer> } | null>(null)
  useEffect(() => { if (!round) return; let live = true; void import('../help/find').then((m) => { if (!live) return; setReports(visible.some((s) => s.id === 'projects') ? m.reportItems(projects ?? [], lang) : []); const answer = m.helpAnswers(visible.filter((s) => !('soon' in s && s.soon)), lang, everybodyOpen(issues ?? []).map((p) => p.name)); setHelp({ answer, asked: m.isQuestion, none: (q) => m.noAnswer(q, lang) }) }).catch(() => { /* without it, the rest is found the same */ }); return () => { live = false } }, [round, visible, projects, lang])
  const [called, setCalled] = useState<ReadonlyMap<number, readonly string[]>>()
  useEffect(() => { if (!round || !kept.work.length || !projects) return; let live = true; void import('./on-bar').then((m) => m.wordsOnBar(kept.work, projects.map((p) => p.id), lang)).then((m) => { if (live) setCalled(m) }).catch(() => undefined); return () => { live = false } }, [round, kept, projects, lang])
  const [own, setOwn] = useState<ReadonlyMap<string, readonly string[]>>()
  useEffect(() => { if (!round || !projects) return; let live = true; void import('../theirs/found').then((m) => m.ownFound(projects.map((p) => p.id), issues ?? [], kept.work, lang)).then((m) => { if (live) setOwn(m) }).catch(() => undefined); return () => { live = false } }, [round, kept, projects, issues, lang])
  const items = useMemo(() => [...buildItems(data, tx, { visible, issues, projects, cde, called, own, ...kept, ...(round ? { round, newer: (id: string) => { const x = newerFile(projects, id); return x ? g('There is a newer one: {{label}}', { label: x.last.label }) : '' }, people: everybodyOpen(issues ?? []), ...(isSiteOn() ? { hours: h('Hours') } : {}) } : {}) }), ...reports], [h, g, data, tx, visible, issues, projects, cde, called, own, kept, reports, round])
  const byKey = useMemo(() => new Map(items.map((i) => [i.key, i])), [items])

  // The walls and doors of the models, by their name. Asked for only when somebody writes, and a moment after: there can be many.
  const { ended: read } = useRereads(), [pieces, setPieces] = useState<{ q: string; l: Found[] }>({ q: '', l: [] }), asked = query.trim()
  useEffect(() => {
    if (!round || asked.length < 3 || !projects?.length) return
    let live = true
    const t = setTimeout(() => { void import('./pieces').then(async (m) => { const l = m.findPieces(await m.piecesOf(projects, projectIdFromPath(location.pathname)), asked, i18n.language || 'en'); if (live) setPieces({ q: asked, l }) }).catch(() => undefined) }, 120)
    return () => { live = false; clearTimeout(t) }
  }, [asked, projects, round, i18n.language, read])

  // The papers of the projects, by their name, their folder and where they are attached. Read once, when somebody writes.
  const [papers, setPapers] = useState<SearchItem[]>([]), writes = asked.length > 1 && !!projects?.length
  useEffect(() => { if (!round || !isSiteOn() || !writes) return; let live = true; void import('./papers').then((m) => m.paperItems(projects, issues ?? [], i18n.language || 'en')).then((l) => { if (live) setPapers(l) }).catch(() => undefined); return () => { live = false } }, [writes, projects, issues, round, i18n.language])

  // What they say inside, looked for as their page does. It is read again as more of them are.
  const [say, setSay] = useState<PapersSay | null>(null)
  useEffect(() => {
    if (!round || !isSiteOn() || !writes) return
    let live = true, off = (): void => undefined, busy = false, again = false
    void import('./papers-say').then((m) => {
      const read = async (): Promise<void> => { if (busy) { again = true; return } busy = true; try { const s = await m.papersSay(projects, issues ?? [], lang); if (live) setSay(s) } finally { busy = false; if (again && live) { again = false; void read().catch(() => undefined) } } }
      if (!live) return
      off = m.onTexts(() => void read().catch(() => undefined)); void read().catch(() => undefined)
    }).catch(() => undefined)
    return () => { live = false; off() }
  }, [writes, projects, issues, round, lang])
  const ofPapers = useMemo(() => (say && asked.length > 1 && !of ? say.find(asked) : null), [say, asked, of])

  // The versions, and what was written in the conversations.
  const [inside, setInside] = useState<{ versions: SearchItem[]; saying: (q: string) => SearchItem[] } | null>(null)
  useEffect(() => { if (!round || !writes) return; let live = true; void import('./inside').then(async (m) => { const x = await m.insideOf(projects, issues ?? [], kept.work); if (live) setInside({ versions: x.versions, saying: (q) => m.saying(x.written, q) }) }).catch(() => undefined); return () => { live = false } }, [writes, projects, issues, round, kept])

  const built = useBuilding(query, projects, lang, round, true), none = round && asked && help && !built.wait ? help.none(asked) : null
  const graphs = useFigureAsked(asked, projects, lang, round && isSiteOn() && visible.some((s) => s.id === 'work')), workAsked = useWorkAsked(asked, issues, projects, lang, round && visible.some((s) => s.id === 'work')), ofWork = graphs?.asked ? null : workAsked
  const groups: Array<ResultGroup & { title: string }> = useMemo(() => {
    if (of) return [{ kind: 'act', title: said?.told?.title ?? '', items: said?.told?.items ?? [] }]
    if (query.trim()) {
      // While the new ones are looked for, the ones of the letters before stay only if they still fit.
      const mine: SearchItem[] = round && asked.length >= 3 && asked.startsWith(pieces.q) && pieces.q ? pieces.l.filter((x) => bestScore(asked, x.label, [x.hint]) !== null).map(({ label, hint, also: _, ...piece }) => ({ key: `piece:${piece.delivery.id}|${piece.el.g}`, kind: 'piece', label, hint, target: { type: 'piece', piece } })) : []
      const found = searchItems([...items, ...(ofPapers?.items.length ? papers.filter((x) => !PAPER.test(x.target.type === 'path' ? x.target.path : '')) : papers), ...(inside?.versions ?? []), ...mine], said?.q === asked && said.rest ? said.rest : query, 6, round), told = built.asks || ofWork ? [] : help?.answer(query) ?? []
      if (ofPapers?.items.length) { const at = found.findIndex((g) => g.kind === 'document'), its: ResultGroup = { kind: 'document', items: [...ofPapers.items, ...(at < 0 ? [] : found[at].items)] }; if (at >= 0) found[at] = its; else { const n = found.findIndex((g) => KIND_ORDER.indexOf(g.kind) > KIND_ORDER.indexOf('document')); found.splice(n < 0 ? found.length : n, 0, its) } }
      const wrote = inside?.saying(asked) ?? []; if (wrote.length) found.push({ kind: 'talk', items: wrote })
      // Under what has that name; over it when it is a question.
      if (told.length) { const tours = found.find((g) => g.kind === 'help'), rest = found.filter((g) => g !== tours), its: ResultGroup = { kind: 'help', items: [...told, ...(tours?.items ?? []).slice(0, 2)] }; found.splice(0, found.length, ...(help!.asked(query) ? [its, ...rest] : [...rest, its])) }
      const shown = found.map((g) => ({ ...g, title: g.kind === 'version' ? y('Versions') : g.kind === 'talk' ? y('In conversations') : kindLabel(g.kind, tx), items: g.kind === 'action' ? g.items : pinFavourites(g.items, quick.favKeys) }))
      const act = said?.q === asked && said.told && !(said.bare && (built.asks || ofWork || help?.asked(query))) ? said.told : null
      if (graphs) { const its = { kind: 'section' as const, title: graphs.title, items: graphs.items }; if (graphs.asked) return [its, ...shown]; shown.unshift(its) }
      // Something is called like that: it is looked for, and writing a new one comes after.
      const under = !!act && (!!act.after || (!!said?.bare && shown.some((g) => g.items.some((i) => fold(i.label).includes(fold(asked)))))), does = act?.items.length ? [{ kind: 'act' as const, title: under && said?.bare && !act.note ? y('Or write it as a new one') : act.title, items: act.items }] : [], named = under ? [...shown, ...does] : [...does, ...shown]
      if (built.asks) return [...(built.items.length ? [{ kind: 'building' as const, title: built.title, items: built.items }] : []), ...named]
      // The work that was asked for is the answer; the same tasks are not said twice under it.
      if (ofWork) return [{ kind: 'task' as const, title: ofWork.title, items: ofWork.items }, ...named.filter((g) => g.kind !== 'task' && g.kind !== 'issue')]
      return named.length || !none ? named : [{ kind: 'action', title: '', items: none.ways.map((w, i) => ({ key: `${ASK}:${i}`, kind: 'action' as const, label: w.label, target: w.path ? { type: 'path' as const, path: w.path } : { type: 'action' as const, id: w.ask ?? 'question' } })) }]
    }
    // Nothing typed: favourites, recents, then the actions.
    const fromEntry = (e: QuickState['recents'][number]): SearchItem | null => {
      const known = byKey.get(e.key)
      if (known) return known
      if (e.kind === 'section') return null // not open to this person any more
      return { key: e.key, kind: e.kind === 'view' ? 'section' : e.kind, label: entryLabel(e, tx, round), target: entryTarget(e), starrable: true }
    }
    const favs = quick.favourites.map(fromEntry).filter((x): x is SearchItem => !!x)
    const visited = quick.recents.filter((e) => !quick.favKeys.has(e.key)).map(fromEntry).filter((x): x is SearchItem => !!x), chosen = round ? lastOnes().flatMap((k) => (quick.favKeys.has(k) ? [] : byKey.get(k) ?? [])).slice(0, 4) : []
    const recent = [...new Map([...chosen, ...visited].map((i) => [i.key, i])).values()].slice(0, 6)
    const out: Array<ResultGroup & { title: string }> = []
    if (favs.length) out.push({ kind: 'section', title: tx('Favourites'), items: favs })
    if (recent.length) out.push({ kind: 'section', title: tx('Recent'), items: recent })
    out.push({ kind: 'action', title: kindLabel('action', tx), items: items.filter((i) => i.kind === 'action') })
    // With the short menu, here is all the rest: nobody has to know the name of a tool to find it.
    if (round) { const said = new Set([...favs, ...recent].map((i) => i.key)); out.push({ kind: 'section', title: tx('All tools'), items: items.filter((i) => i.kind === 'section' && !i.later && !said.has(i.key)) }) }
    return out
  }, [query, items, byKey, quick, tx, round, pieces, papers, ofPapers, asked, help, built, ofWork, graphs, none?.said, said, of, asked, inside, y])

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups])
  useEffect(() => { setActive(0) }, [query, of, said?.told])
  useEffect(() => { input.current?.focus() }, [])
  const optId = (i: number) => `${uid}-opt-${i}`
  useEffect(() => { document.getElementById(optId(active))?.scrollIntoView?.({ block: 'nearest' }) })

  const write = (text: string, at = text.length): void => { setOf(null); setQuery(text); setTimeout(() => { input.current?.focus(); input.current?.setSelectionRange(at, at) }, 0) }
  const choose = (item: SearchItem | undefined) => {
    if (!item) return
    if (item.target.type === 'pick') { said?.pick(item.target.id); input.current?.focus(); return }
    if (item.target.type === 'fill') { write(item.target.text, item.target.at); return }
    if (round) keepLast(item.key)
    onClose()
    runItem(item, runner)
  }
  // Return before the line was read: it waits for it, and what it opens then is only what was found. Something to do is seen first.
  const reads = round && asked.length > 2 && !of, unread = reads && said?.q !== asked
  useEffect(() => { if (!early || unread) return; setEarly(false); if (flat[0] && flat[0].kind !== 'act' && !said?.told) choose(flat[0]) }, [early, unread]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setEarly(false) }, [query])
  const menu = (item: SearchItem): void => { setSaid(null); setOf(item) }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (flat.length ? (a + 1) % flat.length : 0)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (flat.length ? (a - 1 + flat.length) % flat.length : 0)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(Math.max(0, flat.length - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); if (e.nativeEvent.isComposing || e.repeat) return; if (unread) setEarly(true); else choose(flat[active]) }
    else if (e.key === 'Escape') { e.preventDefault(); if (of) setOf(null); else onClose() }
    // The focus stays in the dialog: Tab opens what can be done with the row, and Shift+Tab goes back.
    else if (e.key === 'Tab') { e.preventDefault(); if (!round) return; if (of) setOf(null); else if (!e.shiftKey && hasMenu(flat[active])) menu(flat[active]) }
    else if (e.key === 'Backspace' && of) { e.preventDefault(); setOf(null) }
  }

  const listId = `${uid}-list`, act2 = said?.q === asked ? said.told?.note : undefined
  let n = -1
  const node = (
    <div className="fixed inset-0 !m-0 z-[55] bg-[var(--overlay)] flex items-start justify-center sm:px-3 sm:pt-[12vh]" onPointerDown={(e) => { outside.current = e.target === e.currentTarget }} onClick={(e) => { if (outside.current && e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={tx('Search the workspace')}
        className="w-full h-[100dvh] sm:h-auto max-w-[600px] sm:rounded-[12px] sm:border border-[var(--border)] bg-[var(--surface)] shadow-xl overflow-hidden flex flex-col" data-testid="ws-palette">
        <div className="flex items-center gap-2.5 px-4 h-[56px] sm:h-[50px] shrink-0 border-b border-[var(--border)]">
          <Search aria-hidden size={16} className="text-[var(--text-faint)] shrink-0" />
          <input ref={input} value={query} onChange={(e) => { setOf(null); setQuery(e.target.value) }} onKeyDown={onKey}
            role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={flat.length ? optId(active) : undefined}
            aria-label={tx('Search the workspace')} placeholder={tx('Search sections, projects, files, people, help…')}
            className="flex-1 min-w-0 bg-transparent outline-none text-[14.5px] text-[var(--text)] placeholder:text-[var(--text-faint)]" />
          <kbd className="hidden sm:inline text-[12px] px-1.5 py-0.5 rounded-[5px] border border-[var(--border)] text-[var(--text-faint)]">Esc</kbd>
          <button type="button" onClick={onClose} aria-label={tx('Close')} className="sm:hidden -mr-2 grid place-items-center w-[40px] h-[40px] rounded-[8px] text-[var(--text-dim)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><X size={18} aria-hidden /></button>
        </div>
        {(reads || of) && <Suspense fallback={null}><Said query={query} of={of} onSaid={setSaid} /></Suspense>}
        <div ref={list} id={listId} role="listbox" aria-label={tx('Results')} className="flex-1 sm:flex-none sm:max-h-[min(60vh,440px)] overflow-y-auto py-1.5">
          {act2 && <p className="px-4 pt-2.5 pb-1.5 text-[13px] text-[var(--text)] [overflow-wrap:anywhere]" role="status" data-testid="ws-said">{act2}</p>}
          {built.wait ? <p className="px-4 py-3 text-[13px] text-[var(--text-dim)]" role="status">{built.wait}</p>
            : (flat.length === 0 || isAsk(flat[0])) && !act2 && !of && !unread && <p className={`px-4 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere] ${flat.length ? 'pt-4 pb-1' : 'py-6 text-center'}`} role="status">{none?.said ?? tx('Nothing matches “{{q}}”.', { q: query.trim() })}</p>}
          {groups.map((g, gi) => (
            <div key={g.title} role="group" aria-labelledby={g.title ? `${uid}-g${gi}` : undefined}>
              {g.title && <p id={`${uid}-g${gi}`} role="presentation" className="px-4 pt-2 pb-1 text-[12px] font-medium uppercase tracking-[0.04em] text-[var(--text-faint)]">{g.title}</p>}
              {g.items.map((item) => {
                const i = ++n
                const on = i === active
                const starred = quick.favKeys.has(item.key)
                const ref: QuickRef | null = item.starrable
                  ? item.key.startsWith('view:') ? { kind: 'view', id: item.key.slice(5), label: item.label }
                  : item.target.type === 'section' ? { kind: 'section', id: item.target.id, label: item.label }
                  : item.target.type === 'project' ? { kind: 'project', id: item.target.id, label: item.label }
                  : { kind: 'file', id: item.label, label: item.label, parent: item.target.type === 'file' ? item.target.project ?? undefined : undefined }
                  : null
                return (
                  <div key={item.key} id={optId(i)} role="option" aria-selected={on}
                    onMouseMove={() => { if (!on) setActive(i) }} onClick={() => choose(item)}
                    className={`mx-1.5 px-2.5 ${whole(item) ? 'min-h-[44px] py-1.5' : 'h-[44px] sm:h-[38px]'} flex items-center gap-2.5 rounded-[7px] cursor-pointer ${on ? 'bg-[var(--chosen,var(--surface-2))] text-[var(--text)]' : 'text-[var(--text-dim)]'}`}>
                    <span className="text-[var(--text-faint)] shrink-0"><ItemIcon item={item} /></span>
                    {whole(item) ? <span className="flex-1 min-w-0 text-[13.5px] leading-[1.4] text-[var(--text)] [overflow-wrap:anywhere]">{item.label}{item.hint && <span className="block text-[12.5px] text-[var(--text-dim)]">{item.hint}</span>}</span> : <span className="truncate text-[13.5px] text-[var(--text)]">{item.label}</span>}
                    {!whole(item) && item.hint && <span className="truncate text-[12px] text-[var(--text-faint)] min-w-0 flex-1">{item.hint}</span>}
                    {!item.hint && !whole(item) && <span className="flex-1" />}
                    {ref && (starred || on) && <StarButton item={ref} on={starred} toggle={quick.toggle} className="w-10 h-10 sm:w-6 sm:h-6 shrink-0" />}
                    {round && !of && hasMenu(item) && <button type="button" tabIndex={-1} onClick={(e) => { e.stopPropagation(); menu(item); input.current?.focus() }} aria-label={y('What can be done with it')} title={`${y('What can be done with it')} (Tab)`} className={`${on ? '' : 'sm:hidden'} shrink-0 grid place-items-center w-[44px] h-[44px] sm:w-6 sm:h-6 -mr-2 sm:mr-0 rounded-[6px] text-[var(--text-faint)] hover:text-[var(--text)]`}><MoreHorizontal aria-hidden size={15} /></button>}
                    {on && item.kind !== 'act' && <CornerDownLeft aria-hidden size={13} className="shrink-0 text-[var(--text-faint)]" />}
                  </div>
                )
              })}
            </div>
          ))}
          {!!ofPapers?.notes.length && <div role="status" data-testid="ws-papers-missed" className="px-4 pt-2 pb-1.5 text-[12px] text-[var(--text-dim)]">{ofPapers.notes.map((x) => <p key={x} className="[overflow-wrap:anywhere]">{x}</p>)}</div>}
        </div>
        <div className="hidden sm:flex items-center gap-4 px-4 h-[34px] border-t border-[var(--border)] text-[12px] text-[var(--text-faint)]">
          <span>↑↓ {tx('to move')}</span><span>↵ {tx('to open')}</span><span>Esc {of ? y('back') : tx('to close')}</span>{round && <><span>{!of && hasMenu(flat[active]) && <>Tab {y('what can be done')}</>}</span><button type="button" onClick={() => setKeys(true)} className="ml-auto min-h-[28px] rounded-[6px] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{y('All the shortcuts')}</button></>}
        </div>
      </div>
    </div>
  )
  if (keys) return <Suspense fallback={null}><Keys onClose={onClose} /></Suspense>
  return inline ? node : createPortal(node, document.body)
}

/** Header search button + Ctrl/Cmd+K, and the star for the page being shown (with the round on, only in the results: a page has fewer things to press). */
export function WorkspaceSearch({ data, visible, runner, quick, current }: Omit<PaletteProps, 'onClose'> & { current: QuickRef }) {
  const tx = useTx(), round = useRoundOn()
  const [open, setOpen] = useState(false), [keys, setKeys] = useState(false), [piece, setPiece] = useState<Piece | null>(null)
  const opener = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o) }
      // Where a page has its own list of keys, it answers first.
      if (round && isKey('keys', e) && !(e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable], [role=dialog]')) setTimeout(() => { if (!e.defaultPrevented) setKeys(true) }, 0)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [round])
  const close = () => { setOpen(false); setTimeout(() => opener.current?.focus(), 0) }
  const shortcut = isMac() ? '⌘K' : 'Ctrl K'
  return (
    <>
      {!round && <StarButton item={current} on={quick.favKeys.has(`${current.kind}:${current.id}`)} toggle={quick.toggle} className="hidden sm:grid sm:w-8 sm:h-8" />}
      <button ref={opener} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K"
        aria-label={tx('Search')} title={`${tx('Search')} (${shortcut})`} data-testid="ws-search-button"
        className={`h-[var(--tap,40px)] ${round ? 'sm:h-[34px]' : 'sm:h-8'} min-w-[var(--tap,40px)] sm:min-w-[40px] justify-center sm:justify-start flex items-center gap-2 rounded-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] px-2 sm:pl-2.5 sm:pr-1.5 text-[var(--text-dim)] hover:text-[var(--text)] ${round ? 'sm:bg-[var(--soft)] hover:bg-[var(--soft-2)]' : 'sm:border sm:border-[var(--border)] hover:bg-[var(--surface-2)]'}`}>
        <Search aria-hidden size={15} />
        <span className="hidden md:inline text-[12.5px]">{tx('Search')}</span>
        <kbd className={`hidden md:inline text-[12px] px-1.5 py-px rounded-[4px] ${round ? '' : 'bg-[var(--surface-2)]'} text-[var(--text-faint)]`}>{shortcut}</kbd>
      </button>
      {open && <CommandPalette data={data} visible={visible} runner={{ ...runner, piece: setPiece }} quick={quick} onClose={close} />}
      {keys && <Suspense fallback={null}><Keys onClose={() => setKeys(false)} /></Suspense>}
      {piece && <Suspense fallback={null}><PieceFound of={piece} onClose={() => { setPiece(null); opener.current?.focus() }} /></Suspense>}
    </>
  )
}
