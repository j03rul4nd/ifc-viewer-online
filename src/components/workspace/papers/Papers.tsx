// ─── The papers of a job (docs/PAPERS.md) ────────────────────────────────────
// Each one with its face; folders made by hand or by themselves; one line to
// look for and to filter; and one press to read it without leaving the list.

import { Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { LayoutGrid, List, MoreHorizontal, Paperclip, Pin, Star } from 'lucide-react'
import { putBack, unsay } from '../../../lib/evidence/store'
import type { Spot } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import { groupsOf, EMPTY, isEmpty, keysOf, SORTS, sorted, wrote, type Filter, type Sort, type Way } from '../../../lib/workspace/papers/items'
import { named, newRow, nextTint, PINS, sayLabel, sayPaper, sayStar, type FolderSaid, type Tint } from '../../../lib/workspace/papers/order'
import { useIssues } from '../../../lib/workspace/issues/store'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import type { Project } from '../../../lib/workspace/projects/model'
import { wrongText } from '../attach/Attached'
import { bring, forget, useBringing } from '../attach/bring'
import { bring as bringHeap } from '../attach/heap/bring'
import { downloadFile, openFile } from '../attach/open'
import Places from '../attach/Places'
import { useF } from '../attach/strings'
import CopyLink from '../links/CopyLink'
import { part } from '../kit/Track'
import Track from '../kit/Track'
import { page } from '../page'
import { shortDay } from '../dates'
import { wsLocale } from '../i18n'
import { fmtBytes } from '../../../lib/workspace/cde/model'
import { MenuItem, Pop } from '../Pop'
import { grab, type Grabbed } from '../sections/round/grab'
import { olderSaid } from '../../../lib/evidence/spots'
import { PassButton } from '../together/Pass'
import { Danger, Dialog, Empty, fmtInt, inputClass, Primary, Quiet, Skeleton } from '../ui'
import { useActs } from './acts'
import { useBox } from './box'
import Card, { type CardActs } from './Card'
import { LabelPick, LookPick } from './Marks'
import { useLooked } from './looked'
import { useModel, type Paper } from './model'
import Rail, { DRAG, type Place as Shelf } from './Rail'
import Search from './Search'
import Notice from './Notice'
import { bytesHere, goesText } from '../attach/goes'
import Press from './Press'
import { savePapers } from './save'
import { useY } from './strings'
import { groupName, sortName, wayName } from './words'

const GoneFiles = page(() => import('../attach/GoneFiles')), Reader = page(() => import('./Reader')), Attach = page(() => import('../attach/Place')), Names = page(() => import('./Names')), Same = page(() => import('../attach/heap/Same'))
const STEP = 120, ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', TAP = '!h-[44px] sm:!h-[34px]', icon = `grid h-[44px] w-[34px] sm:h-[28px] sm:w-[28px] shrink-0 place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`
/** How this person likes to see them. It says nothing of the job. */
const SEEN = 'ifc-ws-papers-seen'
interface Liked { row: boolean; way: Way; sort: Sort }
const liked = (): Liked => { const d: Liked = { row: false, way: 'hand', sort: 'came' }; try { return { ...d, ...JSON.parse(localStorage.getItem(SEEN) ?? '{}') as Partial<Liked> } } catch { return d } }
const docInUrl = (): string | null => new URLSearchParams(location.search).get('doc')
const findInUrl = (): string => new URLSearchParams(location.search).get('find') ?? ''
const urlFor = (id: string | null): string => { const q = new URLSearchParams(location.search); q.delete('find'); if (id) q.set('doc', id); else q.delete('doc'); return `${location.pathname}?${q}${location.hash}` }

export default function Papers({ project }: { project: Project }) {
  const y = useY(), f = useF(), m = useModel(project), acts = useActs(project.id), me = loadPerson(), issues = useIssues(), going = useBringing(project.id, null), input = useRef<HTMLInputElement>(null), host = useRef<HTMLDivElement>(null), grid = useRef<HTMLDivElement>(null)
  const [like, setLike] = useState(liked), [at, setAt] = useState<Shelf>(null), [wanted, setFilter] = useState<Filter>(() => ({ ...EMPTY, text: docInUrl() ? '' : findInUrl() })), filter = useDeferredValue(wanted), [n, setN] = useState(STEP), [ticked, setTicked] = useState<ReadonlySet<string>>(new Set()), [choosing, setChoosing] = useState(false), [open, setOpen] = useState<string | null>(docInUrl), [over, setOver] = useState(false)
  const [placing, setPlacing] = useState<readonly Proof[] | null>(null), [gone, setGone] = useState<readonly Paper[] | null>(null), [bin, setBin] = useState(false), [ordering, setOrdering] = useState<readonly Paper[] | null>(null), last = useRef<string | null>(null), pushed = useRef(false), [asked] = useState(docInUrl)
  const prefer = (x: Partial<Liked>): void => setLike((l) => { const v = { ...l, ...x }; try { localStorage.setItem(SEEN, JSON.stringify(v)) } catch { /* only for this time */ } return v })
  useEffect(() => () => forget(project.id, null), [project.id])
  useEffect(() => { const back = (): void => { setOpen(docInUrl()); pushed.current = false; if (!docInUrl() && findInUrl()) { setFilter({ ...EMPTY, text: findInUrl() }); setAt(null) } }; addEventListener('popstate', back); return () => removeEventListener('popstate', back) }, [])
  useEffect(() => { setN(STEP) }, [filter, at, like])

  const names = useMemo(() => new Map(m?.order.labels.map((l) => [l.id, l.name])), [m?.order.labels])
  const look = useLooked(m, filter, me, names)
  const shown = useMemo(() => {
    if (!m) return []
    // An older version is under the newest one, unless it is what is looked for.
    const looking = !isEmpty(filter), l = m.list.filter((x) => (looking || !x.i.old || x.p.id === asked) && (at === null || (at === 'star' ? x.i.star : keysOf(x.i, at.way).includes(at.v))) && look.has(x))
    return sorted(l.map((x) => x.i), like.sort).map((i) => m.by.get(i.id)!)
  }, [m, filter, at, like.sort, look, asked])
  const pinned = useMemo(() => (isEmpty(filter) && at === null ? shown.filter((x) => x.i.pin).sort((a, b) => (a.i.pin < b.i.pin ? 1 : -1)) : []), [shown, filter, at]), rest = pinned.length ? shown.filter((x) => !x.i.pin) : shown
  // By themselves, the folders are seen in the page too, each one with its papers under its name.
  const groups = useMemo(() => (like.way !== 'hand' && at === null && isEmpty(filter) && m ? groupsOf(rest.map((x) => x.i), like.way, m.order) : null), [like.way, at, filter, rest, m])
  const flat = useMemo(() => (groups ? [...pinned, ...groups.flatMap((g) => rest.filter((x) => keysOf(x.i, like.way)[0] === g.v))] : [...pinned, ...rest]), [groups, pinned, rest, like.way])
  const chosen = useMemo(() => m?.list.filter((x) => ticked.has(x.p.id)) ?? [], [m, ticked]), some = choosing || chosen.length > 0

  const openIt = useCallback((id: string): void => { if (docInUrl() === null) { history.pushState(history.state, '', urlFor(id)); pushed.current = true } else history.replaceState(history.state, '', urlFor(id)); setOpen(id) }, [])
  const close = useCallback((): void => { if (pushed.current) { pushed.current = false; history.back() } else history.replaceState(history.state, '', urlFor(null)); setOpen(null) }, [])
  // The same one in every drawing, or no card would be the same as before; what is in it is read when it opens.
  const itemsNow = useRef<(x: Paper, done: () => void) => React.ReactNode>(() => null)
  const ref = useRef({ flat, m, acts }); ref.current = { flat, m, acts }
  const menu = useCallback((x: Paper): React.ReactNode => <Pop label={x.i.name} width={270} align="end" button={({ toggle, ref: b, open: on }) => <button ref={b} type="button" aria-label={y('More of {{name}}', { name: x.i.name })} aria-expanded={on} onClick={toggle} className={`k-onrow ${icon} max-sm:!h-[34px] max-sm:relative max-sm:before:absolute max-sm:before:-inset-[5px] max-sm:before:content-['']`}><MoreHorizontal aria-hidden size={16} /></button>}>{(done) => <div className="py-1">{itemsNow.current(ref.current.m?.by.get(x.p.id) ?? x, done)}</div>}</Pop>, [y])
  const rename = useCallback((id: string, typed: string, was: string): void => {
    const { m: now, acts: a } = ref.current, x = now?.by.get(id); if (!x) return
    const name = named(typed, x.p.name); if (!name || name === x.i.name) return
    void a.tell(sayPaper([id], { name }), x.i.name !== was ? y('Somebody else called it {{other}} meanwhile. Now it is called {{name}}.', { other: x.i.name, name }) : y('Its name is now {{name}}.', { name }))
  }, [y])
  const card = useMemo<CardActs>(() => ({
    open: openIt, name: rename,
    tick: (id, on, range) => {
      const l = ref.current.flat.map((x) => x.p.id), a = last.current ? l.indexOf(last.current) : -1, b = l.indexOf(id), these = range && a >= 0 && b >= 0 ? l.slice(Math.min(a, b), Math.max(a, b) + 1) : [id]; last.current = id
      setTicked((s) => { const next = new Set(s); for (const k of these) if (on) next.add(k); else next.delete(k); return next })
    },
    star: (id, on) => { const x = ref.current.m?.by.get(id); if (x) void ref.current.acts.tell(sayStar([id], loadPerson(), on), on ? y('{{name}} has your star.', { name: x.i.name }) : y('{{name}} has not your star any more.', { name: x.i.name })) },
    drag: (id, e) => { const l = ref.current.flat.map((x) => x.p.id), all = tickedNow.current.has(id) ? l.filter((k) => tickedNow.current.has(k)) : [id]; e.dataTransfer.setData(DRAG, all.join('\n')); e.dataTransfer.effectAllowed = 'move' },
  }), [openIt, rename, y])
  const tickedNow = useRef(ticked); tickedNow.current = ticked
  const base = useRef<ReadonlySet<string>>(new Set())
  useBox(grid, useCallback((ids: string[], add: boolean) => { if (!ids.length && !add) { base.current = new Set(); setTicked(new Set()); return } setTicked(new Set([...(add ? base.current : []), ...ids])); if (!add) base.current = new Set(ids) }, []))
  useEffect(() => {
    const keys = (e: KeyboardEvent): void => { if (open || (e.target as HTMLElement).closest('input, textarea, select, [role="dialog"]')) return; if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && acts.said?.undo) { e.preventDefault(); acts.undo() } else if (e.key === 'Escape' && some) { setTicked(new Set()); setChoosing(false) } }
    addEventListener('keydown', keys); return () => removeEventListener('keydown', keys)
  }, [open, acts, some])
  if (!m) return <Skeleton rows={6} />
  if (!m.ok) return <p role="alert" className="text-[13px]">{f('What this browser keeps could not be read. Nothing is lost: reload the page.')}</p>

  const attach = (): Promise<typeof import('../../../lib/evidence/attach')> => import('../../../lib/evidence/attach')
  const take = (files: File[]): void => { acts.say(null); bring(project.id, null, files) }
  // A folder, a ZIP, or models among them: each thing goes to its place, and not all of them here.
  const sort = (got: Grabbed): void => { if (got.entries.some((e) => e.isDirectory) || got.plain.some((x) => /\.(zip|ifc)$/i.test(x.name))) bringHeap(got, project.id, take); else if (got.plain.length) take(got.plain) }
  const place = (l: readonly Proof[], spots: Spot[], text: string): Promise<boolean> => acts.act(attach().then((q) => q.linkToAll(project.id, me, l.map((p) => p.id), spots)).then((id) => (id === null ? null : { text: l.length > 1 ? f('{{n}} documents are now in: {{place}}', { n: fmtInt(l.length), place: text }) : f('{{name}} is now in: {{place}}', { name: m.by.get(l[0].id)?.i.name ?? l[0].name, place: text }), ...(id ? { undo: () => unsay(project.id, id) } : {}) })))
  const see = async (p: Proof, how: 'tab' | 'save'): Promise<void> => { const is = how === 'tab' ? await openFile(p) : await downloadFile({ ...p, name: m.by.get(p.id)?.i.name ?? p.name }); if (is === 'gone') acts.wrong(f('The file itself is not in this browser: only what is written of it.')); else if (is === 'saved' && how === 'tab') acts.say({ text: f('It cannot be seen in a browser, so it was downloaded: {{name}}.', { name: p.name }) }) }
  const drop = async (l: readonly Paper[]): Promise<void> => {
    const { removeFile } = await import('../attach/remove'), undo: Array<() => Promise<boolean>> = [], tied = new Set(m.papers.flatMap((p) => { const o = olderSaid(p); return o ? [o, p.id] : [] })), free = (x: Paper): boolean => !x.at.length && !tied.has(x.p.id) && !(issues ?? []).some((i) => i.site?.proof === x.p.id); let failed = 0, bare = 0
    // One that is on something writes in its issues and tasks, and one with versions in the others, so those go one by one. The rest do not touch each other.
    const one = async (x: Paper): Promise<void> => { const back = await removeFile(project, x.p, me, f, issues ?? []).catch(() => null); if (!back) { failed++; return } undo.push(back.back); if (!back.kept) bare++ }, loose = l.filter(free)
    for (const x of l) if (!free(x)) await one(x)
    const first = undo.length; for (let i = 0; i < loose.length; i += 8) await Promise.all(loose.slice(i, i + 8).map(one))
    if (!undo.length) { acts.wrong(f('It could not be saved, and nothing changed. Try again.')); return }
    setTicked(new Set()); acts.say({ text: [undo.length === 1 ? f('{{name}} is deleted.', { name: l[0].i.name }) : y('{{n}} papers deleted.', { n: fmtInt(undo.length) }), failed > 0 && y('{{n}} could not be deleted.', { n: fmtInt(failed) }), bare > 0 && f('There was no room for a copy: you can undo it until you leave this page.')].filter(Boolean).join(' '), undo: async () => { let ok = true; for (const u of undo.slice(0, first)) ok = (await u()) && ok; for (let i = first; i < undo.length; i += 8) ok = (await Promise.all(undo.slice(i, i + 8).map((u) => u()))).every(Boolean) && ok; return ok } })
  }
  const move = (ids: readonly string[], folder: string): void => { const l = ids.filter((id) => m.by.has(id) && m.by.get(id)!.i.folder !== folder), to = m.order.folders.find((q) => q.id === folder)?.name; if (l.length) void acts.tell(sayPaper(l, { folder }), to ? (l.length > 1 ? y('{{n}} papers are now in {{folder}}.', { n: fmtInt(l.length), folder: to }) : y('{{name}} is now in {{folder}}.', { name: m.by.get(l[0])!.i.name, folder: to })) : y('{{n}} out of their folder.', { n: fmtInt(l.length) })) }
  const label = (ids: string[], id: string, on: boolean): void => { const name = names.get(id) ?? ''; void acts.tell(sayLabel(ids, id, on), on ? y('{{label}}: put on {{n}}.', { label: name, n: fmtInt(ids.length) }) : y('{{label}}: taken off {{n}}.', { label: name, n: fmtInt(ids.length) })) }
  const newLabel = (ids: string[], name: string, tint: Tint): void => { const id = newRow('paperlabel'); void acts.tell([{ id, kind: 'paperlabel', set: { name, tint } }, ...sayLabel(ids, id, true)], y('{{label}}: put on {{n}}.', { label: name, n: fmtInt(ids.length) })) }
  const folder = (id: string, set: Partial<FolderSaid>, was: string): void => { void acts.tell([{ id, kind: 'paperfolder', set }], set.gone ? y('The folder {{name}} is deleted. Its papers stay.', { name: was }) : y('The folder {{name}} is changed.', { name: set.name ?? was })) }
  const pins = m.list.filter((x) => x.i.pin).length, pin = (x: Paper): void => { if (!x.i.pin && pins >= PINS) { acts.wrong(y('There are {{n}} pinned already. Take one off first.', { n: PINS })); return } void acts.tell(sayPaper([x.p.id], { pin: x.i.pin ? '' : new Date().toISOString() }), x.i.pin ? y('{{name}} is not pinned any more.', { name: x.i.name }) : y('{{name}} is pinned at the top, for everybody.', { name: x.i.name })) }

  const items = (x: Paper, done: () => void, reading = false): React.ReactNode => { const then = (g: () => void) => () => { done(); g() }; return <>
    {!reading && <MenuItem onClick={then(() => openIt(x.p.id))}>{y('Read it')}</MenuItem>}
    <MenuItem onClick={then(() => void see(x.p, 'save'))}>{f('Download')}</MenuItem><MenuItem onClick={then(() => void see(x.p, 'tab'))}>{y('Open it in a tab')}</MenuItem>
    <MenuItem onClick={then(() => card.star(x.p.id, !x.i.star))}>{x.i.star ? y('Take off my star') : y('Put my star')}</MenuItem><MenuItem onClick={then(() => pin(x))}>{x.i.pin ? y('Take the pin off') : y('Pin it at the top, for everybody')}</MenuItem><MenuItem onClick={then(() => setPlacing([x.p]))}>{f('Attach it to something')}</MenuItem>
    {x.at.filter((w) => w.spot).slice(0, 5).map((w) => <MenuItem key={w.key} onClick={then(() => void acts.act(attach().then((q) => q.takeOff(project.id, x.p.id, w.spot!)).then((t) => (t ? { text: f('{{name}} is not in {{place}} any more.', { name: x.i.name, place: w.text }), undo: () => putBack(project.id, x.p.id, t) } : null))))}>{f('Take it off: {{place}}', { place: w.text })}</MenuItem>)}
    {m.order.folders.length > 0 && <div className="px-3 py-1"><select aria-label={y('Move it to a folder')} className={inputClass} value={x.i.folder} onChange={(e) => { const to = e.target.value; done(); move([x.p.id], to) }}><option value="">{y('Without a folder')}</option>{m.order.folders.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</select></div>}
    <LookPick tint={x.i.tint} sign={x.i.sign} onPick={(l) => void acts.tell(sayPaper([x.p.id], l), y('The look of {{name}} is changed.', { name: x.i.name }))} />
    <MenuItem danger onClick={then(() => setGone([x]))}>{f('Delete the file')}</MenuItem></> }
  itemsNow.current = items
  const names2 = new Map<string, number>(); for (const x of m.list) names2.set(x.i.name.toLowerCase(), (names2.get(x.i.name.toLowerCase()) ?? 0) + 1)
  /** Two papers with one name are told apart by when each one came, and by whom. */
  const twin = (x: Paper): string | undefined => { if ((names2.get(x.i.name.toLowerCase()) ?? 0) < 2) return undefined; const at = new Date(x.p.addedAt); return [`${shortDay(x.p.addedAt)}, ${at.toLocaleTimeString(wsLocale(), { hour: '2-digit', minute: '2-digit' })}`, x.p.by, fmtBytes(x.p.bytes, wsLocale())].filter(Boolean).join(' · ') }
  const cards = (l: readonly Paper[]): React.ReactNode => <ul data-testid="papers-list" className={`m-0 list-none p-0 ${like.row ? 'space-y-0.5' : 'grid grid-cols-2 gap-1.5 sm:grid-cols-[repeat(auto-fill,minmax(168px,1fr))] sm:gap-2.5'}`}>{l.map((x) => <Card key={x.p.id} x={x} twin={twin(x)} where={look.where(x)} labels={m.order.labels} ticked={ticked.has(x.p.id)} some={some} acts={card} row={like.row} asked={x.p.id === asked} menu={menu} />)}</ul>
  const looked = open ? m.by.get(open) : undefined, got = going && !going.busy ? going.got : null, wrong = got ? wrongText(f, got) : [], ids = chosen.map((x) => x.p.id), rail = <Rail list={m.list.filter((x) => !x.i.old).map((x) => x.i)} order={m.order} way={like.way} at={at} onWay={(way) => { prefer({ way }); setAt(null) }} onAt={setAt} onNew={(name) => void acts.tell([{ id: newRow('paperfolder'), kind: 'paperfolder', set: { name, tint: nextTint(m.order.folders) } }], y('The folder {{name}} is made.', { name }))} onFolder={folder} onMove={move} />
  const notice = <Notice acts={acts} />
  let left = n

  return (
    <div ref={host} data-testid="documents" className={over ? 'rounded-[12px] outline outline-2 outline-dashed outline-offset-8 outline-[var(--accent)]' : ''}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files') && !e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); e.stopPropagation(); setOver(true) } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
      onDrop={(e) => { if (!e.dataTransfer.files.length || e.dataTransfer.types.includes(DRAG)) return; e.preventDefault(); e.stopPropagation(); setOver(false); sort(grab(e.dataTransfer)) }}>
      <input ref={input} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden data-testid="documents-input" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; sort({ plain: l, entries: [] }) }} />
      {!m.list.length && !going ? <Empty title={f('No documents yet')} body={f('Contracts, delivery notes, lists, certificates: any file. Drop it here and attach it to what it explains.')} action={<><Primary onClick={() => input.current?.click()}><Paperclip aria-hidden size={14} />{f('Add files')}</Primary><Quiet onClick={() => setBin(true)}>{f('Deleted files')}</Quiet></>} /> : <>
        <div className="mb-3 flex flex-wrap items-start gap-2 max-[359px]:gap-1">
          <Primary className={TAP} onClick={() => input.current?.click()}><Paperclip aria-hidden size={14} className="max-[359px]:hidden" />{f('Add files')}</Primary>
          <Search list={m.list.map((x) => x.i)} order={m.order} f={wanted} onF={setFilter} shown={shown.length} notes={look.notes} onKeep={(name) => void acts.tell([{ id: newRow('paperfilter'), kind: 'paperfilter', set: { name, filter: wrote(filter) } }], y('The filter {{name}} is kept.', { name }))} onDrop={(id, name) => void acts.tell([{ id, kind: 'paperfilter', set: { gone: true } }], y('The filter {{name}} is forgotten.', { name }))} />
          <Track aria-label={y('How they are seen')} role="group">{([[false, LayoutGrid, y('With their faces')], [true, List, y('In a list')]] as const).map(([row, I, name]) => <button key={String(row)} type="button" data-on={like.row === row} aria-pressed={like.row === row} aria-label={name} title={name} onClick={() => prefer({ row })} className={part(like.row === row)}><I aria-hidden size={16} /></button>)}</Track>
          <Pop label={y('More of the papers')} width={260} align="end" button={({ toggle, ref: b, open: on }) => <button ref={b} type="button" aria-label={y('More of the papers')} aria-expanded={on} onClick={toggle} className={`grid h-[44px] w-[44px] sm:h-[34px] sm:w-[34px] place-items-center rounded-[8px] bg-[var(--soft)] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><MoreHorizontal aria-hidden size={16} /></button>}>{(done) => <div className="py-1">
            <p className="px-3 pt-1 text-[12px] text-[var(--text-dim)]">{y('Which go first')}</p>{SORTS.map((s) => <MenuItem key={s} checked={like.sort === s} onClick={() => { done(); prefer({ sort: s }) }}>{sortName(y, s)}</MenuItem>)}
            <div className="my-1 border-t border-[var(--hair)]" /><MenuItem onClick={() => { done(); setChoosing(true) }}>{f('Choose several')}</MenuItem><MenuItem onClick={() => { done(); setOrdering(shown) }}>{y('Put the names in order')}</MenuItem><MenuItem onClick={() => { done(); setBin(true) }}>{f('Deleted files')}</MenuItem></div>}</Pop>
        </div>
        <div role="status" className="text-[13px]">
          {going?.busy && <p className="mb-2 text-[var(--text-dim)]">{f('Keeping them: {{n}} of {{of}}', { n: Math.min(going.done + 1, going.of), of: going.of })}</p>}
          {m.left > 0 && !going?.busy && <p data-testid="faces-left" className="mb-2 text-[var(--text-dim)]">{y('Opening them to see what they are: {{n}} left.', { n: fmtInt(m.left) })}</p>}
          {got && got.ids.length > 0 && <p data-testid="documents-done" className="mb-2 flex flex-wrap items-center gap-x-3">{[got.documents > 0 && f('Documents kept: {{n}}', { n: got.documents }), got.photos > 0 && f('Photos, in the page of the site: {{n}}', { n: got.photos })].filter(Boolean).join(' · ')}<button type="button" className={`rounded-[6px] text-[var(--accent-text)] hover:underline min-h-[44px] sm:min-h-[28px] ${ring}`} onClick={() => void attach().then((q) => q.undoBrought(project.id, got)).then((ok) => { if (ok) forget(project.id, null); else acts.wrong(f('It could not be saved, and nothing changed. Try again.')) })}>{f('Undo')}</button></p>}
          {m.full && <p className="mb-2 text-[var(--text-dim)]">{y('This browser has no room to keep the faces of the papers: they are made again each time.')}</p>}
        </div>
        {got && got.documents > 0 && !going?.busy && <Suspense fallback={null}><Same projectId={project.id} ids={got.ids} className="mb-3" /></Suspense>}
        {(wrong.length > 0 || going?.failed) && <div role="alert" className="mb-2 text-[13px] text-[var(--danger)] [overflow-wrap:anywhere]">{going?.failed && <p>{f('Something failed while keeping them. Attach them again: nothing is kept twice.')}</p>}{wrong.map((t) => <p key={t}>{t}</p>)}</div>}
        <div className="lg:grid lg:grid-cols-[212px_minmax(0,1fr)] lg:gap-6">
          <div className="hidden lg:block"><div className="sticky top-[64px] max-h-[calc(100dvh-80px)] overflow-y-auto pb-4 px-0.5">{rail}</div></div>
          <div className="mb-3 lg:hidden"><Pop label={y('Folders')} width={300} button={({ toggle, ref: b, open: on }) => <Press ref={b} open={on} onClick={toggle}>{at === null ? wayName(y, like.way) : at === 'star' ? y('My starred ones') : groupName(y, at.way, { v: at.v, name: groupsOf(m.list.map((x) => x.i), at.way, m.order).find((g) => g.v === at.v)?.name ?? '' })}</Press>}>{() => <div className="p-2">{rail}</div>}</Pop></div>
          <div ref={grid} className="min-h-[50vh] min-w-0" data-testid="papers-ground">
            {some && <div data-testid="papers-some" className="sticky top-[48px] z-[6] mb-2 flex flex-wrap items-center gap-1.5 bg-[var(--bg)] py-2 text-[13px]">
              <span role="status" className="mr-1 font-medium tabular-nums">{y('{{n}} chosen', { n: fmtInt(chosen.length) })}</span>
              {shown.some((x) => !ticked.has(x.p.id)) && <Quiet className={TAP} onClick={() => setTicked(new Set(shown.map((x) => x.p.id)))}>{f('Choose all of these: {{n}}', { n: fmtInt(shown.length) })}</Quiet>}
              {chosen.length > 0 && <><Pop label={y('Labels')} width={280} button={({ toggle, ref: b, open: on }) => <Press ref={b} open={on} onClick={toggle}>{y('Labels')}</Press>}>{() => <LabelPick labels={m.order.labels} on={new Set(m.order.labels.filter((l) => chosen.every((x) => x.i.labels.includes(l.id))).map((l) => l.id))} some={new Set(m.order.labels.filter((l) => chosen.some((x) => x.i.labels.includes(l.id))).map((l) => l.id))} onSay={(id, on) => label(ids, id, on)} onNew={(name, tint) => newLabel(ids, name, tint)} />}</Pop>
                <select aria-label={y('Move them to a folder')} className={`${inputClass} !w-auto max-w-[170px]`} value="-" onChange={(e) => { if (e.target.value === '+') { const id = newRow('paperfolder'), name = y('New folder'); void acts.tell([{ id, kind: 'paperfolder', set: { name, tint: nextTint(m.order.folders) } }, ...sayPaper(ids, { folder: id })], y('{{n}} papers are now in {{folder}}.', { n: fmtInt(ids.length), folder: name })); prefer({ way: 'hand' }) } else move(ids, e.target.value) }}><option value="-" disabled>{y('Move to…')}</option>{m.order.folders.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}<option value="">{y('Without a folder')}</option><option value="+">{y('A new folder')}</option></select>
                <PassButton text list={chosen.map((x) => ({ of: { kind: 'document', project: project.id, id: x.p.id }, name: x.i.name }))} />
                <Quiet className={TAP} onClick={() => setPlacing(chosen.map((x) => x.p))}>{y('Attach')}</Quiet><Quiet className={TAP} onClick={() => setOrdering(chosen)}>{y('Names')}</Quiet><Quiet className={TAP} onClick={() => void savePapers(chosen, project.name, y).then((r) => { if (r.gone) acts.wrong(y('{{n}} are not in this browser and were not downloaded.', { n: fmtInt(r.gone) })) })}>{f('Download')}</Quiet><Quiet className={TAP} onClick={() => setGone(chosen)}>{y('Delete')}</Quiet></>}
              <Quiet className={TAP} onClick={() => { setTicked(new Set()); setChoosing(false) }}>{y('Done')}</Quiet></div>}
            {!shown.length ? <p className="text-[13px] text-[var(--text-dim)]" data-testid="papers-none">{isEmpty(filter) ? y('There is nothing here yet.') : look.why ? y('None of the papers that say it is like that.') : y('No paper is like that. Take a filter off.')}</p> : <>
              {pinned.length > 0 && <section className="mb-5"><h3 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium"><Pin aria-hidden size={14} />{y('Pinned for all')}</h3>{cards(pinned)}</section>}
              {groups ? groups.map((g) => { if (left <= 0) return null; const l = rest.filter((x) => keysOf(x.i, like.way).includes(g.v)), some1 = l.slice(0, left); left -= some1.length; return <section key={g.v || 'none'} className="mb-6" data-testid="papers-group"><h3 className="mb-1.5 flex items-baseline gap-2 text-[13px] font-medium">{groupName(y, like.way, g)}<span className="text-[12px] font-normal text-[var(--text-dim)] tabular-nums">{fmtInt(l.length)}</span></h3>{cards(some1)}</section> }) : cards(rest.slice(0, n))}
              {rest.length > n && <Quiet className={`mt-3 ${TAP}`} onClick={() => setN(n + STEP)}>{f('Show more ({{n}})', { n: fmtInt(rest.length - n) })}</Quiet>}</>}
          </div>
        </div>
      </>}
      {looked && <Suspense fallback={null}><Reader project={project} m={m} x={looked} find={(looked.p.id === docInUrl() && findInUrl()) || look.term(looked)} acts={acts} list={flat.some((q) => q.p.id === looked.p.id) ? flat : [looked, ...flat]} onOpen={openIt} onClose={close} onName={rename} onAttach={(p) => setPlacing([p])} onNewLabel={newLabel}
        tools={(x) => <><button type="button" aria-pressed={x.i.star} aria-label={x.i.star ? y('Take off my star') : y('Put my star')} title={x.i.star ? y('Take off my star') : y('Put my star')} onClick={() => card.star(x.p.id, !x.i.star)} className={`max-sm:hidden ${icon} sm:!h-[34px] sm:!w-[34px]`}><Star aria-hidden size={16} fill={x.i.star ? 'currentColor' : 'none'} /></button><CopyLink of={{ kind: 'document', project: project.id, id: x.p.id }} name={x.i.name} />
          <Pop label={x.i.name} width={270} align="end" button={({ toggle, ref: b, open: on }) => <button ref={b} type="button" aria-label={y('More of {{name}}', { name: x.i.name })} aria-expanded={on} onClick={toggle} className={`${icon} sm:!h-[34px] sm:!w-[34px]`}><MoreHorizontal aria-hidden size={17} /></button>}>{(done) => <div className="py-1">{items(x, done, true)}</div>}</Pop></>}>{notice}</Reader></Suspense>}
      {placing && <Suspense fallback={null}><Attach of={placing} project={project} onClose={() => setPlacing(null)} onPlace={(spots, text) => place(placing, spots, text).then((ok) => { if (ok) { setPlacing(null); setTicked(new Set()); setChoosing(false) } })} /></Suspense>}
      {ordering && <Suspense fallback={null}><Names list={ordering.map((x) => x.i)} all={m.list.map((x) => x.i)} acts={acts} onClose={() => setOrdering(null)} /></Suspense>}
      {/* Out of the list: with the last paper deleted there is no list, and this is the only way back. */}
      {!looked && notice}
      {bin && <Suspense fallback={null}><GoneFiles project={project.id} onClose={() => setBin(false)} /></Suspense>}
      {gone && <Dialog title={gone.length === 1 ? f('Delete {{name}}?', { name: gone[0].i.name }) : y('Delete {{n}} papers?', { n: fmtInt(gone.length) })} onClose={() => setGone(null)} footer={<><Quiet onClick={() => setGone(null)}>{f('Cancel')}</Quiet><Danger onClick={() => { const l = gone; setGone(null); if (open && l.some((x) => x.p.id === open)) close(); void drop(l) }}>{gone.length === 1 ? f('Delete the file') : y('Delete')}</Danger></>}>
        <p className="text-[13px]">{goesText(f, Math.max(...gone.map((x) => bytesHere(x.p))))} {f('If you only want it out of one place, take it off there.')}</p>
        {gone.length === 1 && gone[0].at.length > 0 && <><p className="mt-3 text-[13px] font-medium">{f('These are left without it:')}</p><Places project={project} at={gone[0].at} /></>}
        {gone.length > 1 && gone.some((x) => x.at.length) && <p className="mt-2 text-[13px]">{y('{{n}} of them are attached to something, and that is left without them.', { n: fmtInt(gone.filter((x) => x.at.length).length) })}</p>}
      </Dialog>}
    </div>
  )
}
