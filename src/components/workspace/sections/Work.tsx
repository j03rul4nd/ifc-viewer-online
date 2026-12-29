// Tasks: everything someone is waiting for, in one list. Written in one line,
// filtered by typing, and a review is the pull request of a model: named people
// approve it and only then is it published.

import { openWorkspace } from './MyChecklist'
import { isSiteOn } from '../../../lib/evidence/flag'
import { singleKeys } from '../../../lib/workspace/single-keys'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Columns3, Link2, List, Search, X } from 'lucide-react'
import { showsSamples } from '../sample-data'
import type { SectionProps } from '../registry'
import { page } from '../page'
import { Head, inputClass, notifyNav, NAV_EVENT, Primary, Quiet, Skeleton } from '../ui'
import { Pop, MenuItem } from '../Pop'
import { dayText } from '../dates'
import { rich, useTx, type Tx } from '../i18n'
import { byUrgency, comment, isLate, isOpen, needsMyReview, parseQuery, patchWork, runQuery, setAssignees, setDue, setState, WORK_STATES, type WorkEvent, type WorkItem, type WorkLink, type WorkState } from '../../../lib/workspace/work/model'
import { Avatar, Avatars, PeopleList, PeoplePicker } from '../work/People'
import { Due, QuickAdd, ReviewBox, reviewText, StateIcon, stateText } from '../work/parts'
import { actorName, ownPeople } from '../work/roster'
import { PersonField, usePerson } from './issues/shared'
import { personOf, useWork, type Work as WorkStore } from '../work/useWork'
import { tasksCsv } from '../../../lib/workspace/work/csv'
import { useProjects } from '../../../lib/workspace/projects/store'
import { saveBlob } from './issues/shared'
import { useJ } from './projects/strings'
import { useRoundOn } from './round/on'
import { optionsOf } from './round/options/path'

const BASE = `${import.meta.env.BASE_URL ?? '/'}workspace/work`
const VIEW_KEY = 'ifc:workspace-work-view'
const numberFromUrl = () => (typeof location === 'undefined' ? null : Number(location.pathname.split('/workspace/work/')[1]?.split('/')[0]) || null)
const show = (n: number | null) => { history.pushState(null, '', `${n ? `${BASE}/${n}` : BASE}${location.search}`); notifyNav() }

/** The project a task belongs to, or links to, by name. */
const projectOf = (i: WorkItem, projects: ReadonlyArray<{ id: string; name: string }>): string => {
  const id = i.projectId ?? i.links.find((l) => l.type === 'project')?.id
  return id ? projects.find((p) => p.id === id)?.name ?? '' : ''
}

const AllWork = page(() => import('./all-work/AllWork')), Figures = page(() => import('../figures/FiguresPage'))
/** The graphs of all of it have their own address (docs/FIGURES.md). */
const inFigures = (): boolean => isSiteOn() && typeof location !== 'undefined' && /\/workspace\/work\/figures\/?$/.test(location.pathname)
function RoundWork() {
  const [graphs, set] = useState(inFigures)
  useEffect(() => { const on = (): void => { if (/\/workspace\/work(\/|$)/.test(location.pathname)) set(inFigures()) }; on(); addEventListener('popstate', on); addEventListener(NAV_EVENT, on); return () => { removeEventListener('popstate', on); removeEventListener(NAV_EVENT, on) } }, [])
  return <Suspense fallback={<Skeleton rows={6} />}>{graphs ? <Figures /> : <AllWork />}</Suspense>
}
/** With La Ronda on, one list of everything (docs/ONE_WORK_LIST.md). */
export default function Work(p: SectionProps) {
  return useRoundOn() ? <RoundWork /> : <Tasks {...p} />
}

function Tasks({ data, actions }: SectionProps) {
  const tx = useTx(), j = useJ(), projects = useProjects()
  // Asked once, so tasks and their history carry a name instead of "Me".
  const [me, setMe] = usePerson(), [askName] = useState(() => ownPeople() && !me)
  const work = useWork({ sample: showsSamples(data) })
  // ?q= opens the list already filtered, as the overview does for late tasks.
  const [q, setQ] = useState(() => (typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('q')) ?? 'is:open')
  const [board, setBoard] = useState(() => { try { return localStorage.getItem(VIEW_KEY) === 'board' } catch { return false } })
  const [openN, setOpenN] = useState(numberFromUrl)
  const [sel, setSel] = useState<number[]>([])
  const [at, setAt] = useState(-1)
  const add = useRef<HTMLInputElement>(null), find = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const sync = () => {
      setOpenN(numberFromUrl())
      const asked = new URLSearchParams(location.search).get('q')
      if (asked) setQ(asked)
      // /workspace/work/new: the palette's "New task".
      if (!location.pathname.endsWith('/workspace/work/new')) return
      history.replaceState(null, '', BASE + location.search)
      setTimeout(() => add.current?.focus(), 0)
    }
    sync()
    addEventListener('popstate', sync); addEventListener(NAV_EVENT, sync)
    return () => { removeEventListener('popstate', sync); removeEventListener(NAV_EVENT, sync) }
  }, [])
  const setLayout = (b: boolean) => { setBoard(b); try { localStorage.setItem(VIEW_KEY, b ? 'board' : 'list') } catch { /* private mode */ } }

  const rows = useMemo(() => runQuery(work.items, parseQuery(q), { ...work, projects }).sort(byUrgency(work.today)), [work, q, projects])
  const late = work.items.filter((i) => isLate(i, work.today)).length
  const presets = [
    { label: tx('Open tasks'), q: 'is:open', n: work.items.filter(isOpen).length },
    { label: tx('Mine'), q: 'is:open assignee:@me', n: work.items.filter((i) => isOpen(i) && i.assignees.includes(work.me)).length },
    { label: tx('To approve'), q: 'is:review review:needed is:open', n: work.items.filter((i) => needsMyReview(i, work.me)).length, mine: true },
    { label: tx('Without owner'), q: 'is:open assignee:none', n: work.items.filter((i) => isOpen(i) && i.kind === 'task' && !i.assignees.length).length },
    ...(late ? [{ label: j('Overdue'), q: 'is:late', n: late, mine: false, warn: true }] : []),
    { label: tx('Done'), q: 'is:done', n: 0 },
  ]
  const [toApprove, setToApprove] = useState(false)
  const list = toApprove ? work.items.filter((i) => needsMyReview(i, work.me)).sort(byUrgency(work.today)) : rows
  const item = openN ? work.items.find((i) => i.n === openN) : undefined

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t?.closest?.('input, textarea, select, [role=dialog]') || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key.length === 1 && !singleKeys()) return
      if (e.key === 'c') { e.preventDefault(); if (item) show(null); setTimeout(() => add.current?.focus(), 0) }
      else if (e.key === '/') { e.preventDefault(); find.current?.focus() }
      else if (item && e.key === 'Escape') show(null)
      else if (!item && !board) {
        if (e.key === 'j') setAt((i) => Math.min(list.length - 1, i + 1))
        else if (e.key === 'k') setAt((i) => Math.max(0, i - 1))
        else if (e.key === 'Enter' && !t?.closest?.('button, a') && list[at]) show(list[at].n)
        else if (e.key === 'x' && list[at]) { const n = list[at].n; setSel((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n])) }
      }
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [item, board, list, at])

  const csv = (): void => {
    const pri = { high: tx('High'), normal: tx('Normal'), low: tx('Low') }
    saveBlob(`tasks-${work.today}.csv`, new Blob([tasksCsv(list, {
      head: ['#', tx('Title'), tx('Status'), tx('Priority'), tx('Assignee'), tx('Due'), tx('Project'), tx('Labels'), tx('Checklist'), tx('Updated'), j('Description')],
      state: (i) => stateText(tx, i.state), priority: (i) => pri[i.priority], person: (id) => personOf(id).name,
      project: (id) => projects.find((p) => p.id === id)?.name ?? '',
    })], { type: 'text/csv' }))
  }

  if (item) return <Detail key={item.n} item={item} work={work} data={data} actions={actions} />
  return (
    <>
      <Head title={tx('Tasks')} sub={tx('What each person has to do or approve, next to the file or view it is about.')} action={
        <div role="group" aria-label={tx('View')} className="inline-flex rounded-[8px] border border-[var(--border)] overflow-hidden">
          {([[false, tx('List'), List], [true, tx('Board'), Columns3]] as const).map(([b, label, I]) => (
            <button key={label} type="button" aria-pressed={board === b} onClick={() => setLayout(b)} className={`h-[38px] sm:h-[32px] px-3 inline-flex items-center gap-1.5 text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)] ${board === b ? 'bg-[var(--chosen,var(--surface-2))] font-medium' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}><I aria-hidden size={15} />{label}</button>))}
        </div>} />
      {askName && <div className="mb-4 max-w-[320px]"><PersonField me={me} setMe={setMe} /></div>}
      <div data-tour="work-add"><QuickAdd work={work} inputRef={add} /></div>
      <div className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-2" data-tour="work-filter">
        {presets.map((p) => { const on = p.mine ? toApprove : !toApprove && q.trim() === p.q; return (
          <button key={p.q} type="button" aria-pressed={on} onClick={() => { setToApprove(!!p.mine); if (!p.mine) setQ(p.q); setAt(-1); setSel([]) }}
            className={`h-[40px] sm:h-[32px] px-2.5 rounded-[8px] text-[13px] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${on ? 'bg-[var(--chosen,var(--surface-2))] font-medium' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}>{p.label}{p.n > 0 && <span className={`ml-1.5 tabular-nums ${'warn' in p && p.warn ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{p.n}</span>}</button>) })}
        <label className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[220px] sm:max-w-[360px] sm:ml-auto">
          <Search aria-hidden size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" />
          <input ref={find} value={toApprove ? '' : q} onFocus={() => setToApprove(false)} onChange={(e) => { setToApprove(false); setQ(e.target.value); setAt(-1) }} aria-label={tx('Filter tasks')} placeholder="is:late assignee:@me project:obra label:mep" spellCheck={false} className={`${inputClass} !pl-8`} />
        </label>
      </div>
      {sel.length > 0 && <Bulk sel={sel} work={work} clear={() => setSel([])} />}
      <div className="mt-3" data-tour="work-list">
        {board ? <Board rows={toApprove ? list : runQuery(work.items, { ...parseQuery(q), is: parseQuery(q).is === 'open' ? undefined : parseQuery(q).is }, { ...work, projects }).sort(byUrgency(work.today))} work={work} /> : list.length === 0 ? (
          <p className="border-y border-[var(--border)] py-10 text-[13.5px] text-[var(--text-dim)]">{toApprove ? tx('Nobody is waiting for your approval.') : work.items.length ? tx('No task matches. Change the filter or write a new one above.') : tx('Write the first task above. It can name a person, a label and a day in the same line.')}</p>
        ) : (
          <ul className="border-y border-[var(--border)] divide-y divide-[var(--border)]">
            {list.map((i, k) => (
              <li key={i.n} className={`group flex items-center gap-2 sm:gap-3 px-1 sm:px-2 ${k === at ? 'bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)]' : ''} hover:bg-[var(--surface-2)]`} onMouseEnter={() => setAt(k)}>
                <input type="checkbox" checked={sel.includes(i.n)} onChange={() => setSel((s) => (s.includes(i.n) ? s.filter((x) => x !== i.n) : [...s, i.n]))} aria-label={tx('Select {{name}}', { name: i.title })} className="hidden sm:block w-4 h-4 accent-[var(--accent)]" />
                <StateMenu item={i} work={work} />
                <button type="button" onClick={() => show(i.n)} className="flex-1 min-w-0 py-2.5 text-left outline-none focus-visible:underline">
                  <span className={`block text-[14px] [overflow-wrap:anywhere] ${isOpen(i) ? '' : 'text-[var(--text-dim)]'}`}>{i.title}{i.priority === 'high' && isOpen(i) && <span className="ml-2 text-[12px] font-medium text-[var(--danger)] whitespace-nowrap">{tx('High priority')}</span>}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-2.5 text-[12.5px] text-[var(--text-dim)]"><span className="tabular-nums">#{i.n}</span>{projectOf(i, projects) && <span className="truncate max-w-[200px]">{projectOf(i, projects)}</span>}{i.kind === 'review' && <span>{reviewText(tx, i)}</span>}<Due item={i} today={work.today} />{i.labels.map((l) => <span key={l}>{l}</span>)}{i.checklist.length > 0 && <span className="tabular-nums">{i.checklist.filter((c) => c.done).length}/{i.checklist.length}</span>}</span>
                </button>
                {i.kind === 'review' ? <Avatars ids={i.reviewers.map((r) => r.who)} max={3} /> : <PeoplePicker compact label={tx('Assign to')} value={i.assignees} onChange={(ids) => work.commit((x) => setAssignees(x, i.n, ids, work.me))} items={work.items} people={work.people} me={work.me} about={{ text: i.title, labels: i.labels, fileIds: i.links.filter((l) => l.type === 'file').map((l) => l.id) }} />}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <p className="hidden md:block text-[12.5px] text-[var(--text-dim)]">{rich(tx('<0>C</0> new · <0>/</0> filter · <0>J</0> <0>K</0> move · <0>X</0> select · <0>Enter</0> open'), [(c) => <kbd className="px-1.5 py-px rounded-[4px] border border-[var(--border)] font-sans text-[12px]">{c}</kbd>])}</p>
        {!board && list.length > 0 && <Quiet className="sm:ml-auto" onClick={csv}>{j('Download list (CSV)')}</Quiet>}
      </div>
    </>
  )
}

function StateMenu({ item, work, withText }: { item: WorkItem; work: WorkStore; withText?: boolean }) {
  const tx = useTx()
  const states = item.kind === 'review' ? (['review', 'doing', 'done'] as WorkState[]) : WORK_STATES
  return (
    <Pop label={tx('Status')} width={200} button={({ toggle, ref, open }) => (
      <button ref={ref} type="button" onClick={toggle} aria-expanded={open} aria-label={`${tx('Status')}: ${stateText(tx, item.state)}`} title={stateText(tx, item.state)}
        className={withText ? `${inputClass} !bg-transparent flex items-center gap-2 text-left` : 'shrink-0 w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] grid place-items-center rounded-[7px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'}><StateIcon item={item} />{withText && stateText(tx, item.state)}</button>)}>
      {(close) => <div className="py-1">{states.map((s) => <MenuItem key={s} icon={<StateIcon item={{ state: s, kind: 'task' }} />} checked={s === item.state} onClick={() => { close(); work.commit((x) => setState(x, item.n, s, work.me)) }}>{stateText(tx, s)}</MenuItem>)}</div>}
    </Pop>
  )
}

function Bulk({ sel, work, clear }: { sel: number[]; work: WorkStore; clear: () => void }) {
  const tx = useTx()
  const each = (f: (x: WorkItem[], n: number) => WorkItem[]) => { work.commit((x) => sel.reduce(f, x)); clear() }
  const [who, setWho] = useState<string[]>([])
  return (
    <div role="toolbar" aria-label={tx('Selection')} className="mt-3 flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--border-control)] bg-[var(--surface)] px-3 py-2 text-[13px]">
      <span className="mr-1 font-medium tabular-nums">{tx('{{count}} selected', { count: sel.length })}</span>
      <Pop label={tx('Assign to')} width={300} button={({ toggle, ref }) => <button ref={ref} type="button" onClick={toggle} className="h-[38px] sm:h-[32px] px-3 rounded-[8px] border border-[var(--border)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{tx('Assign to')}</button>}>
        {(close) => <><PeopleList value={who} onChange={setWho} items={work.items} people={work.people} me={work.me} about={{ text: work.items.filter((i) => sel.includes(i.n)).map((i) => `${i.title} ${i.labels.join(' ')}`).join(' ') }} /><div className="p-2 border-t border-[var(--border)] flex justify-end"><Primary disabled={!who.length} onClick={() => { close(); each((x, n) => setAssignees(x, n, who, work.me)) }}>{tx('Assign')}</Primary></div></>}
      </Pop>
      <Quiet onClick={() => each((x, n) => setState(x, n, 'done', work.me))}>{tx('Mark as done')}</Quiet>
      <button type="button" onClick={clear} aria-label={tx('Clear selection')} className="ml-auto w-[38px] h-[38px] sm:w-[30px] sm:h-[30px] grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:bg-[var(--surface-2)]"><X aria-hidden size={16} /></button>
    </div>
  )
}

function Board({ rows, work }: { rows: WorkItem[]; work: WorkStore }) {
  const projects = useProjects()
  const tx = useTx()
  const [drag, setDrag] = useState<number | null>(null)
  // A file dropped on a column is a new version, not a card.
  const round = useRoundOn()
  const [over, setOver] = useState<WorkState | null>(null)
  return (
    <div className="flex gap-4 overflow-x-auto snap-x pb-2 lg:grid lg:grid-cols-4">
      {WORK_STATES.map((s) => {
        const col = rows.filter((i) => i.state === s).slice(0, s === 'done' ? 10 : undefined)
        return (
          <section key={s} aria-label={stateText(tx, s)} className="shrink-0 w-[270px] lg:w-auto snap-start min-w-0"
            onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(s) } }} onDragLeave={() => setOver((o) => (o === s ? null : o))}
            onDrop={(e) => { if (round && !drag) return; e.preventDefault(); if (drag) work.commit((x) => setState(x, drag, s, work.me)); setDrag(null); setOver(null) }}>
            <h2 className="flex items-center gap-2 pb-2 border-b border-[var(--border)] text-[13px] font-medium"><StateIcon item={{ state: s, kind: 'task' }} size={15} />{stateText(tx, s)}<span className="tabular-nums font-normal text-[var(--text-dim)]">{col.length || ''}</span></h2>
            <ul className={`mt-2 min-h-[120px] space-y-2 rounded-[8px] ${over === s ? 'outline outline-2 outline-dashed outline-[var(--accent)]' : ''}`}>
              {col.map((i) => (
                <li key={i.n} draggable onDragStart={(e) => { setDrag(i.n); e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setDrag(null)} className={`rounded-[8px] border border-[var(--border)] bg-[var(--surface)] ${drag === i.n ? 'opacity-50' : ''}`}>
                  <button type="button" onClick={() => show(i.n)} className="block w-full px-3 py-2.5 text-left rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                    <span className="block text-[13.5px] leading-snug [overflow-wrap:anywhere]">{i.title}</span>
                    <span className="mt-2 flex items-center gap-2 text-[12px] text-[var(--text-dim)]"><span className="tabular-nums">#{i.n}</span>{projectOf(i, projects) && <span className="truncate max-w-[200px]">{projectOf(i, projects)}</span>}{i.kind === 'review' ? <span className="truncate">{reviewText(tx, i)}</span> : <Due item={i} today={work.today} />}<span className="ml-auto"><Avatars ids={i.kind === 'review' ? i.reviewers.map((r) => r.who) : i.assignees} size={22} max={3} /></span></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function eventText(tx: Tx, e: WorkEvent): string {
  const who = actorName(e.who, e.at), to = e.to ? actorName(e.to, e.at) : ''
  switch (e.what) {
    case 'created': return tx('{{who}} created it', { who })
    case 'assigned': return e.to === e.who ? tx('{{who}} took it', { who }) : tx('{{who}} assigned {{to}}', { who, to })
    case 'unassigned': return tx('{{who}} removed {{to}}', { who, to })
    case 'requested': return tx('{{who}} asked {{to}} for a review', { who, to })
    case 'approved': return tx('{{who}} approved it', { who })
    case 'changes': return tx('{{who}} asked for changes', { who })
    case 'published': return tx('{{who}} published it', { who })
    case 'due': return e.to ? tx('{{who}} set the date to {{date}}', { who, date: dayText(e.to) }) : tx('{{who}} removed the date', { who })
    case 'state': return tx('{{who}} moved it to {{state}}', { who, state: stateText(tx, e.to as WorkState) })
    default: return who
  }
}

function Detail({ item, work, data, actions }: { item: WorkItem; work: WorkStore } & SectionProps) {
  const tx = useTx()
  const [text, setText] = useState('')
  const [labels, setLabels] = useState(item.labels.join(', '))
  const send = (close: boolean) => { work.commit((x) => { const y = comment(x, item.n, text, work.me); return close ? setState(y, item.n, isOpen(item) ? 'done' : 'open', work.me) : y }); setText('') }
  const openLink = (l: WorkLink) => {
    if (l.type === 'scene' || l.type === 'view') { actions.go('scenes'); history.replaceState(null, '', `${BASE.replace(/work$/, 'scenes')}/${l.type === 'view' ? l.parent : l.id}${l.type === 'view' ? `?view=${l.id}` : ''}`); notifyNav() }
    else if (l.type === 'project') actions.openProject(l.id)
    else if (l.type === 'file') openWorkspace(`files/${encodeURIComponent(l.id)}`)
    else if (l.type === 'rules') openWorkspace('rules/library')
    else if (l.type === 'options') openWorkspace(optionsOf(l.parent ?? '', l.id))
    else actions.go('pages')
  }
  const label = 'block mb-1 text-[12px] text-[var(--text-dim)]'
  return (
    <article data-testid="work-detail">
      <button type="button" onClick={() => show(null)} className="mb-3 -ml-2 h-[36px] px-2 inline-flex items-center gap-1.5 rounded-[7px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ArrowLeft aria-hidden size={15} />{tx('Tasks')}</button>
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          <textarea key={item.n} defaultValue={item.title} rows={1} aria-label={tx('Title')} maxLength={200} onBlur={(e) => { const title = e.target.value.replace(/\s+/g, ' ').trim(); if (title && title !== item.title) work.commit((x) => patchWork(x, item.n, { title })) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }}
            className="block w-full -mx-2 px-2 py-1 rounded-[8px] bg-transparent text-[22px] leading-tight font-semibold tracking-[-0.015em] resize-none [field-sizing:content] hover:bg-[var(--surface-2)] focus:bg-[var(--surface-2)] focus:outline focus:outline-2 focus:outline-[var(--accent)]" />
          <p className="mt-1 text-[13px] text-[var(--text-dim)]"><span className="tabular-nums">#{item.n}</span> · {tx('{{who}} created it', { who: actorName(item.author, item.created) })} · {dayText(item.created)}</p>
          {item.body && <p className="mt-4 max-w-[68ch] text-[14px] leading-relaxed whitespace-pre-wrap">{item.body}</p>}
          {item.links.length > 0 && <ul className="mt-4 space-y-1">{item.links.map((l) => <li key={l.id}><button type="button" onClick={() => openLink(l)} className="inline-flex items-center gap-2 min-h-[36px] text-[13.5px] text-[var(--accent-text)] hover:underline underline-offset-2 text-left [overflow-wrap:anywhere]"><Link2 aria-hidden size={15} className="shrink-0" />{l.label}</button></li>)}</ul>}
          {item.checklist.length > 0 && <ul className="mt-4 space-y-1">{item.checklist.map((c, i) => (
            <li key={i}><label className="inline-flex items-start gap-2.5 py-1 text-[14px] cursor-pointer"><input type="checkbox" checked={c.done} onChange={() => work.commit((x) => patchWork(x, item.n, { checklist: item.checklist.map((y, j) => (j === i ? { ...y, done: !y.done } : y)) }))} className="mt-[3px] w-4 h-4 accent-[var(--accent)]" /><span className={c.done ? 'line-through text-[var(--text-dim)]' : ''}>{c.text}</span></label></li>))}</ul>}
          {item.kind === 'review' && <div className="mt-5"><ReviewBox item={item} work={work} /></div>}
          <ol className="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
            {item.events.slice(1).filter((e) => !e.does || e.body).map((e, i) => e.body ? (
              <li key={i} className="flex gap-3"><Avatar id={e.who} size={28} /><div className="min-w-0 flex-1"><p className="text-[12.5px] text-[var(--text-dim)]"><span className="font-medium text-[var(--text)]">{e.what === 'comment' ? personOf(e.who).name : eventText(tx, e)}</span> · {dayText(e.at)}</p><p className="mt-0.5 max-w-[68ch] text-[14px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{e.body}</p></div></li>
            ) : <li key={i} className="pl-[40px] text-[12.5px] text-[var(--text-dim)]">{eventText(tx, e)} · {dayText(e.at)}</li>)}
          </ol>
          <form onSubmit={(e) => { e.preventDefault(); send(false) }} className="mt-5 sm:pl-[40px]">
            <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(false) } }} rows={3} aria-label={tx('Comment')} placeholder={tx('Write a comment')} className={`${inputClass} !h-auto py-2`} />
            <div className="mt-2 flex flex-wrap gap-2"><Primary type="submit" disabled={!text.trim()}>{tx('Comment')}</Primary>
              {item.kind === 'task' && <Quiet onClick={() => send(true)}>{!isOpen(item) ? tx('Open again') : text.trim() ? tx('Comment and finish') : tx('Mark as done')}</Quiet>}</div>
          </form>
        </div>
        <aside className="space-y-4 lg:border-l lg:border-[var(--border)] lg:pl-6">
          <div><span className={label}>{tx('Status')}</span><StateMenu item={item} work={work} withText /></div>
          {item.kind === 'task' && <div><span className={label}>{tx('Assign to')}</span><PeoplePicker label={tx('Assign to')} empty={tx('Nobody yet')} value={item.assignees} onChange={(ids) => work.commit((x) => setAssignees(x, item.n, ids, work.me))} items={work.items} people={work.people} me={work.me} about={{ text: `${item.title} ${item.body}`, labels: item.labels, fileIds: item.links.filter((l) => l.type === 'file').map((l) => l.id) }} /></div>}
          <label className={label}>{tx('Due date')}<input type="date" value={item.due ?? ''} onChange={(e) => work.commit((x) => setDue(x, item.n, e.target.value || undefined, work.me))} className={`${inputClass} mt-1 text-[var(--text)]`} /></label>
          <label className={label}>{tx('Priority')}<select value={item.priority} onChange={(e) => work.commit((x) => patchWork(x, item.n, { priority: e.target.value as WorkItem['priority'] }))} className={`${inputClass} mt-1`}><option value="high">{tx('High')}</option><option value="normal">{tx('Normal')}</option><option value="low">{tx('Low')}</option></select></label>
          <label className={label}>{tx('Labels')}<input value={labels} onChange={(e) => setLabels(e.target.value)} onBlur={() => work.commit((x) => patchWork(x, item.n, { labels: labels.split(/[,\s]+/) }))} placeholder="mep, clash" className={`${inputClass} mt-1`} /></label>
          <label className={label}>{tx('Project')}<select value={item.projectId ?? ''} onChange={(e) => work.commit((x) => patchWork(x, item.n, { projectId: e.target.value || undefined }))} className={`${inputClass} mt-1`}><option value="">{tx('No project')}</option>{data.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        </aside>
      </div>
    </article>
  )
}
