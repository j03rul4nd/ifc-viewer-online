// What do I do with this one? One decision after another, with its proof beside
// it. /workspace/round/<project>/<delivery>/review

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import What, { Told } from '../../../what/What'
import { aboutCheck } from '../../../../../lib/workspace/what/about'
import { dataOf } from './data-of'
import { page } from '../../../page'
import { ChevronLeft, ChevronRight, Keyboard, List } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Banner, Primary, Quiet, Skeleton, fmtInt } from '../../../ui'
import { alikeOf } from '../../../../../lib/workspace/decide/matter'
import { atOnce } from '../../../../../lib/workspace/decide/review'
import { PLACES, type Decision, type ReviewAction, type ReviewItem } from '../../../../../lib/workspace/decide/types'
import { useProjects } from '../../../../../lib/workspace/projects/store'
import { people, type Issue } from '../../../../../lib/workspace/issues/model'
import { useTogether } from '../../../../../lib/workspace/live/together'
import { everybody } from '../../all-work/names'
import { personKey } from '../../../../../lib/workspace/round-send/person'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import { latestIn, streamOf, type Project } from '../../../../../lib/workspace/projects/model'
import { singleKeys } from '../../../../../lib/workspace/single-keys'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import { fmtBytes, type CdeFile } from '../../../../../lib/workspace/cde/model'
import { openWorkspace, replaceWorkspace } from '../../MyChecklist'
import { isSiteOn } from '../../../../../lib/evidence/flag'
import { fitsPath } from '../../site/path'
import AffectedLine from '../clash/AffectedLine'
import { lostOnly } from '../clash/affected'
import { clashSaid } from '../clash/issue-words'
import { clashes, useClashRun } from '../clash/session'
import { useC } from '../clash/strings'
import { commentText } from '../IssuesBlock'
import { sendPath } from '../send/SendBar'
import { session } from '../session'
import { saidText } from '../send/said'
import { useS } from '../send/strings'
import { many, useR } from '../strings'
import { isFirst, roundPath } from '../view'
import type { ReviewViewerHandle } from '../viewer/ReviewViewer'
import { chainText } from '../words'
import * as act from './act'
import Failed from '../Failed'
import { LookOnly, useMay } from '../../../together/may'
import { Far } from '../../../together/ShareAsk'
import { NewerLine } from '../../../together/Newer'
import Actions, { actionText, type ActionsHandle, type Answer, type Asking } from './Actions'
import { byText, doneText, givenTo, untilText, whatText } from './decided'
import Detail from './Detail'
import End, { Gaps } from './End'
import KeyHelp from './KeyHelp'
import { afterDoing, isLater, nextLeft, startAt, tallyOf } from './list'
import { useNext } from './next'
import { listAsked, draftOf, keepDraft, keepPlace, placeOf, reviewPath, useDraftsBack } from './place'
import Proof from './Proof'
import Queue, { type Tab } from './Queue'
import { behindIt, maybeText, gapsOf, groupText, becauseText, scaleSentence, sentenceOf, forWhoGetsIt, looksText, whyNow, wordsOf, type Gap, type Words } from './say'
import { useFiles } from './files'
import Moment, { Opening, pictureOf } from './Moment'
import { beforeLabel, hasBefore, momentOf, onlyBefore, sceneOf, signsOf } from './scene-of'
import { useReview, type Review } from './useReview'
import CopyLink from '../../../links/CopyLink'

const ReviewViewer = page(() => import('../viewer/ReviewViewer'), true)
const Pictures = page(() => import('../viewer/Pictures'))
/** Bigger than this, the 3D waits to be asked for. */
const SELF_3D = 80 * 1024 * 1024, SELF_3D_PHONE = 30 * 1024 * 1024
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
const link = `inline-flex items-center gap-1.5 min-h-[44px] md:min-h-[32px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`
const icon = `w-[44px] h-[44px] md:w-[34px] md:h-[34px] grid place-items-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40 ${ring}`

function useWide(): boolean {
  const media = '(min-width: 1024px)', [wide, set] = useState(() => matchMedia(media).matches)
  useEffect(() => { const m = matchMedia(media), on = (): void => set(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on) }, [])
  return wide
}
const words = (lang: string): Words => wordsOf(lang)
/** A window that is not tall, as at 200 % on a laptop: the words and the picture side by side, or the picture would be under the bar. */
const LOW = {
  grid: '[@media(min-width:560px)_and_(max-height:520px)]:grid [@media(min-width:560px)_and_(max-height:520px)]:grid-cols-2 [@media(min-width:560px)_and_(max-height:520px)]:gap-5 [@media(min-width:560px)_and_(max-height:520px)]:items-start',
  words: '[@media(min-width:560px)_and_(max-height:520px)]:block [@media(min-width:560px)_and_(max-height:520px)]:min-w-0',
  picture: '[@media(min-width:560px)_and_(max-height:520px)]:mt-0',
  tall: '[@media(min-width:560px)_and_(max-height:520px)]:h-[calc(100dvh-280px)] [@media(min-width:560px)_and_(max-height:520px)]:min-h-[150px]',
}

/** How tall the bar of the actions is on a phone, for what goes under it: the keyboard never stops at something it hides. */
function useBar(): (el: HTMLElement | null) => void {
  const watch = useRef<ResizeObserver | null>(null)
  return useCallback((el) => {
    const root = document.documentElement
    watch.current?.disconnect(); watch.current = null
    if (!el || typeof ResizeObserver === 'undefined') { root.style.removeProperty('--bar'); return }
    watch.current = new ResizeObserver(() => { if (getComputedStyle(el).position === 'fixed') root.style.setProperty('--bar', `${Math.ceil(el.getBoundingClientRect().height)}px`); else root.style.removeProperty('--bar') })
    watch.current.observe(el)
  }, [])
}

function Top({ project, deliveryId, children }: { project: Project | undefined; deliveryId: string; children?: ReactNode }) {
  const { i18n } = useTranslation(), r = useR(), w = words(i18n?.language || 'en'), d = project?.deliveries.find((x) => x.id === deliveryId)
  return (
    <header className="mb-4 md:mb-6 [@media(max-height:520px)]:!mb-1.5 flex items-center gap-x-4 gap-y-1">
      <button type="button" className={`${link} min-w-[44px]`} onClick={() => openWorkspace(project ? roundPath(project.id, deliveryId) : 'projects')}><ChevronLeft aria-hidden size={16} className="shrink-0" /><span className="truncate">{project && d ? <><span className="sr-only sm:not-sr-only">{project.name} · </span>{[chainText(r, project, d), d.label].filter(Boolean).join(' · ')}</> : w.t('Back to the version')}</span></button>
      <span className="flex-1" />
      {children}
      {project && d && <CopyLink of={{ kind: 'review', project: project.id, id: d.id }} name={[project.name, chainText(r, project, d), d.label].filter(Boolean).join(' · ')} />}
    </header>
  )
}

function Stop({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return <div className="max-w-[60ch] py-6"><h1 tabIndex={-1} className="text-[20px] sm:text-[20px] leading-tight font-semibold tracking-[-0.015em]">{title}</h1><p className="mt-2 text-[15px] leading-relaxed text-[var(--text-dim)]">{body}</p>{action && <div className="mt-5 flex flex-wrap gap-2">{action}</div>}</div>
}

export default function ReviewPage({ project, deliveryId }: { project: Project | undefined; deliveryId: string }) {
  const { i18n } = useTranslation(), lang = i18n?.language || 'en', w = useMemo(() => words(lang), [lang])
  const home = useProjects().find((p) => p.deliveries.some((d) => d.id === deliveryId)), to = home && home.id !== project?.id ? reviewPath(home.id, deliveryId) : ''
  // It went to another project, or came back: an old link still finds it.
  useEffect(() => { if (to) replaceWorkspace(to) }, [to])
  const state = useReview(project, deliveryId), d = project?.deliveries.find((x) => x.id === deliveryId)
  if (to || state.is === 'loading') return <><Top project={project} deliveryId={deliveryId} /><Skeleton rows={4} /></>
  if (state.is === 'none') return (
    <><Top project={project} deliveryId={deliveryId} />
      {state.why === 'gone' ? <Stop title={w.t('This version is not in this browser')} body={w.t('It was deleted, or it was added in another browser.')} action={<Primary onClick={() => openWorkspace('projects')}>{w.t('Go to the projects')}</Primary>} />
        : state.why === 'no-round' ? <Stop title={w.t('This version has not been compared yet')} body={w.t('To review it, its problems have to be compared with the ones of the version before. What was already decided is kept.')} action={project && d && <Primary onClick={() => { session.make(project.id, d.id, d.fileName, `${project.name} · ${d.label}`); openWorkspace(roundPath(project.id, d.id)) }}>{w.t('Compare it')}</Primary>} />
          : <Stop title={w.t('What was decided before cannot be read')} body={w.t('This browser does not let us read it, and without it everything would be asked again. Nothing was lost. Close the other tabs of this page and try again.')} action={<Primary onClick={() => location.reload()}>{w.t('Try again')}</Primary>} />}
    </>
  )
  return <Desk key={deliveryId} project={project!} review={state.review} w={w} />
}

function Desk({ project, review, w }: { project: Project; review: Review; w: Words }) {
  const { input, checked } = review
  // What was just pressed counts now: reading everything again takes a moment.
  const [mark, setMark] = useState<{ of: Review; done: ReadonlyMap<string, ReviewItem['done']> } | null>(null)
  const items = useMemo(() => (mark?.of === review ? review.items.map((x) => (mark.done.has(x.id) ? { ...x, done: mark.done.get(x.id) } : x)) : review.items), [review, mark])
  const d = input.delivery, c = useC(), r = useR(), { s } = useS(), wide = useWide()
  // Where one is, by its name and not by its number: the list can change under it.
  const [id, setId] = useState(() => { const k = startAt(items, placeOf(d.id)); return items[k]?.id ?? '' })
  const found = items.findIndex((x) => x.id === id), was = useRef(0)
  if (found >= 0) was.current = found
  const gone = id !== '' && found < 0, at = id === '' ? items.length : gone ? Math.min(was.current, items.length) : found, item: ReviewItem | undefined = items[at], behind = useMemo(() => (item && input ? behindIt(item, input, w.lang).why : ''), [item, input, w.lang])
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(''), [last, setLast] = useState<Last | null>(null)
  const [list, setList] = useState(() => listAsked(d.id)), [tab, setTab] = useState<Tab>('open'), [help, setHelp] = useState(false), [open, setOpen] = useState(false), [before, setBefore] = useState(false), [ask3d, setAsk3d] = useState(false)
  // The picture first. Who asked for the 3D keeps it for the decisions that follow; one that has no picture shows its 3D.
  const [three, setThree] = useState(false), [blind, setBlind] = useState<ReadonlySet<string>>(new Set()), [seen3d, setSeen3d] = useState('')
  const [together, setTogether] = useState<ReadonlySet<string> | undefined>(undefined), alike = useMemo(() => (item && !item.done ? alikeOf(item, items, input.clashes) : []), [item, items, input.clashes])
  const bar = useBar()
  const back = useDraftsBack(), actions = useRef<ActionsHandle>(null), viewer = useRef<ReviewViewerHandle>(null), top = useRef<HTMLDivElement>(null), { job, jobId, run: found3 } = useClashRun(project, d.id), tally = tallyOf(items, d.label), live = useIssues() ?? input.issues
  const newer = latestIn(project, streamOf(d)), old = newer && newer.id !== d.id ? newer : null
  const following = useNext(project, d.id, !item && !old && tally.left === 0)
  // What came and went is news until the person goes on; then it is only the list.
  const [told, setTold] = useState({ came: 0, went: 0 }), came = review.came - told.came, went = review.went - told.went
  const signs = useMemo(() => signsOf(input), [input])
  // What lost its support crosses nothing, so it is not in the list: at the end it is said.
  const lost = useMemo(() => (isSiteOn() ? lostOnly(input.clashes, d.id, project.id, input.issues) : null), [input.clashes, input.issues, d.id, project.id])
  const gaps = useMemo(() => gapsOf(checked, input.clashes, project, review.unread, w.lang), [checked, input.clashes, project, review.unread, w.lang])

  const arrive = useRef(false), title = (): void => { top.current?.querySelector<HTMLElement>('[data-review-title]')?.focus({ preventScroll: true }) }
  const go = useCallback((k: number, focus = true): void => {
    const next = items[k]
    setId(next?.id ?? ''); setBefore(false); setFailed(''); setList(false); setTold({ came: review.came, went: review.went })
    keepPlace(d.id, next?.id ?? '')
    arrive.current = focus
  }, [items, d.id, review.came, review.went])
  // Once the new sentence is there: before, the focus would go away with the old one.
  useLayoutEffect(() => {
    if (!arrive.current) return
    arrive.current = false; title()
    if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({ block: 'start' })
  }, [id])
  useLayoutEffect(() => { if (gone && items[at]) { setId(items[at].id); keepPlace(d.id, items[at].id) } }, [gone, items, at, d.id])
  // Opened with nothing in it while the clashes were looked for: nobody has got to the end.
  const empty = useRef(!items.length)
  useLayoutEffect(() => { if (!empty.current || !items.length) return; empty.current = false; if (id === '') setId(items[startAt(items, undefined)]?.id ?? '') }, [items, id])
  useEffect(() => { title() }, [])

  const { change: may } = useMay(project.id)
  // ── What it does ──────────────────────────────────────────────────────────
  const save = async (a: ReviewAction, l: readonly ReviewItem[], x: Answer): Promise<act.Done | null> => {
    if (!l.length || busy || !may) return null
    setBusy(true); setFailed('')
    const by = loadPerson(), at_ = new Date().toISOString()
    let done: act.Result | 'taken' = null
    try {
      done = a === 'accept' ? await act.accept(l, input, by, x.why ?? '') : a === 'later' ? await act.later(l, input, by, x.day)
        : a === 'assign' ? await act.assign(l.map((i) => ({ i, title: sentenceOf(i, input, w.lang), description: forWhoGetsIt(i, input, w.lang) })), input, by, { who: x.who ?? '', ...(x.day ? { due: x.day } : {}) })
          : await act.settleIssue(l[0], input, a, (p) => commentText(r, p, d.label, p.clash && clashSaid(c, p)))
    } catch { /* the same as not saved */ }
    setBusy(false)
    if (done === 'taken') { setFailed(w.t('Somebody had just decided this issue, here or in another tab. That is the one that counts, and nothing changed now.')); return null }
    if (!done) { setFailed(old && l[0].about === 'issue' ? w.t('{{label}} has arrived, and the issues are decided there. Nothing changed.', { label: old.label }) : w.t('It could not be saved, and nothing changed. What you wrote is still here. If this browser is full, delete a project you do not need and try again.')); return null }
    for (const i of l) keepDraft(d.id, i.id, '')
    const lines = 'lines' in done.back ? done.back.lines : [], was = new Map(l.map((i) => [i.id, i.done]))
    setLast({ ...done, was, said: l.length === 1 ? (/* “Closed: it looks fixed: …” says two things of the same. */ l[0].issue?.title ?? sentenceOf(l[0], input, w.lang)) : w.n('{{n}} decision/{{n}} decisions', l.length) })
    setMark({ of: review, done: new Map([...(mark?.of === review ? mark.done : []), ...l.map((i, k) => [i.id, { what: a, at: at_, by, ...(lines[k] ? { decision: lines[k].log } : {}) }] as const)]) })
    return done
  }
  // Given from the list nobody has them on the screen: their pictures are made behind it, one lot after another.
  const [drawing, setDrawing] = useState<Array<{ id: string; of: string[] }>>([]), [drawAt, setDrawAt] = useState<{ n: number; of: number } | null>(null)
  const lot = drawing[0], toDraw = lot && live.filter((i: Issue) => lot.of.includes(i.guid))
  const doIt = async (a: ReviewAction, x: Answer): Promise<void> => {
    if (!item || busy) return
    const scene = sceneOf(item, input, before), picture = a !== 'assign' || !scene ? undefined : pictured ? pictureOf(shot!) : viewer.current?.picture(), done = await save(a, [item], x)
    if (!done) return
    const given = 'lines' in done.back ? done.back.lines[0]?.issue : undefined
    if (picture && given) void picture.then((url) => { if (url) void act.addPicture(given.guid, url, item.els.map((e) => e.g)) })
    go(afterDoing(items.map((y) => (y.id === item.id ? { ...y, done: { what: a, at: '', by: '' } } : y)), at, isLater(item)))
  }
  /** `to`: the decision to go back to; '' stays in the list. */
  const undo = async (what: act.Back | null, of: ReadonlyMap<string, ReviewItem['done']>, to_: string): Promise<void> => {
    if (!what || busy) return
    setBusy(true); setFailed('')
    const ok = await act.takeBack(what, input).catch(() => false)
    setBusy(false)
    if (!ok) { setFailed(w.t('It could not be undone. It stays as it was.')); return }
    setLast(null); setMark({ of: review, done: new Map([...(mark?.of === review ? mark.done : []), ...of]) })
    const k = to_ ? items.findIndex((x) => x.id === to_) : -1
    if (k >= 0) go(k)
  }
  const undoLast = (): void => { if (last) void undo(last.back, last.was, last.ids.length === 1 ? last.ids[0] : '') }
  const see = (t: Tab, of?: readonly ReviewItem[]): void => { setTogether(of ? new Set(of.map((x) => x.id)) : undefined); setTab(t); setList(true) }
  const fix = (what: NonNullable<Gap['do']>): void => { if (what === 'search') clashes.start(project, d.id); else if (what === 'seats') openWorkspace(fitsPath(project.id)); else { session.make(project.id, d.id, d.fileName, `${project.name} · ${d.label}`); openWorkspace(roundPath(project.id, d.id)) } }
  // Found but not read yet: for a moment it would say that nobody has looked.
  const going = job ? job.state !== 'failed' : !!found3 && review.run !== found3
  const searching = job?.state === 'failed' ? { text: w.t('The clashes could not be looked for. Close other tabs and try again.') }
    : going ? { text: w.t('Looking for clashes… You can go on meanwhile.'), pct: !job || job.step === 'group' ? 100 : job.pct, ...(job ? { stop: () => clashes.stop(jobId) } : {}) } : null

  // ── The keys ──────────────────────────────────────────────────────────────
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined)
  keys.current = (e) => {
    const t = e.target as HTMLElement | null
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || help) return
    if (e.key === 'Escape') { if (actions.current?.close() || list) { e.preventDefault(); setList(false) } return }
    if (t?.closest?.('input, textarea, select, [role=dialog], [contenteditable]')) return
    // Something is being answered: no other key does anything until it is, or until Escape.
    if (actions.current?.open()) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const k = at + (e.key === 'ArrowRight' ? 1 : -1); if (!list && k >= 0 && k <= items.length) go(k); return }
    if (e.key.length !== 1 || !singleKeys()) return
    const k = e.key.toLowerCase(), hit = k === 'j' && !list ? () => at < items.length && go(at + 1) : k === 'k' && !list ? () => at > 0 && go(at - 1) : k === 'u' ? undoLast : k === 'l' ? () => (list ? setList(false) : see('open')) : k === '?' ? () => setHelp(true) : /^[1-3]$/.test(k) && item && (!item.done || isLater(item)) && !list ? () => actions.current?.press(Number(k) - 1) : null
    if (hit) { e.preventDefault(); hit() }
  }
  useEffect(() => { const on = (e: KeyboardEvent): void => keys.current(e); addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [])

  // ── The 3D ────────────────────────────────────────────────────────────────
  const next = items[nextLeft(items, at)], scene = useMemo(() => (item ? sceneOf(item, input, before) : null), [item, input, before]), coming = useMemo(() => (next && next !== item ? sceneOf(next, input, false) : null), [next, item, input])
  const ids = useMemo(() => [...new Set([...(scene?.parts ?? []), ...(coming?.parts ?? [])].map((x) => x.d))].sort(), [scene, coming]), files = useFiles(project, ids)
  const shot = useMemo(() => (item && scene ? momentOf(item, input, scene, sentenceOf(item, input, w.lang), signs) : null), [item, input, scene, signs, w.lang]), after = useMemo(() => (next && coming ? momentOf(next, input, coming, sentenceOf(next, input, w.lang), signs) : null), [next, input, coming, signs, w.lang])
  const size = Math.max(0, ...(scene?.show ?? []).map((x) => files[x]?.size ?? 0)), known = !!scene && scene.show.every((x) => files[x] !== undefined), none = known && scene.show.every((x) => files[x] === null)
  const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData, proves = !!item && (item.proof.kind === 'views' || item.proof.kind === 'clash' || item.proof.kind === 'gone')
  const alone = !saves && size <= (wide ? SELF_3D : SELF_3D_PHONE) && (wide || proves)
  // That two pieces do not cross any more is seen from where they did: no picture is taken from there.
  const pictured = !!shot && !!item && !three && !blind.has(item.id) && !(scene?.stand && known && !none && alone)
  // The way back to the picture, only where there is one to go back to, and under both versions: without it one of the two would be drawn taller.
  const pictures = useMemo(() => { const now = item ? sceneOf(item, input, false) : null; return now && momentOf(item!, input, now, '', signs) ? { fixed: !!now.stand } : null }, [item, input, signs]), toPicture = !!pictures && !!item && !blind.has(item.id) && !(pictures.fixed && alone)
  const [mounted, setMounted] = useState(false)
  // The words are on the screen first: the 3D starts once they are.
  useEffect(() => {
    if (pictured || mounted || !known || none || (!ask3d && !alone)) return
    const t = setTimeout(() => setMounted(true), ask3d ? 0 : 250)
    return () => clearTimeout(t)
  }, [pictured, mounted, known, none, ask3d, alone])
  const name = (id_: string): string => { const x = project.deliveries.find((y) => y.id === id_); return x ? [chainText(r, project, x), x.label].filter(Boolean).join(' ') : '' }

  // ── Two at the same time ──────────────────────────────────────────────────
  const line = item?.done?.decision ? input.decisions.find((x) => x.id === item.done!.decision) : undefined, both = useMemo(() => (line ? atOnce(line, input.decisions) : []), [line, input.decisions])
  const sayAll = (l: readonly Decision[]): string => l.slice(0, 3).map((x) => [whatText(x.what as ReviewAction, live.find((i: Issue) => i.guid === x.issue)?.assignee ?? '', w), x.by, x.why && `“${x.why}”`].filter(Boolean).join(' · ')).join(' / ')
  // The person has gone on to the next one already: what another tab said of the last one is told where it says that it was saved.
  const twice = useMemo(() => {
    const mine = last && 'lines' in last.back ? last.back.lines.flatMap((x) => input.decisions.find((y) => y.id === x.log) ?? []) : [], other = [...new Set(mine.flatMap((x) => atOnce(x, input.decisions)))], end = mine.reduce((m, x) => (x.at > m ? x.at : m), ''), later = other.filter((x) => x.at > end)
    return later.length ? { later: true, list: later } : { later: false, list: other }
  }, [last, input.decisions])
  // The same thing given to two people by the same person in two tabs is one issue, and it has one name: the last one written.
  const has = last?.what === 'assign' && last.who && 'lines' in last.back ? last.back.lines.flatMap((x) => live.find((i: Issue) => i.guid === x.issue?.guid) ?? []).find((i) => i.assignee && i.assignee !== last.who) : undefined
  const said2 = has ? w.t('Right after, in another tab, it was given to {{who}}, and that is what counts.', { who: has.assignee }) : !twice.list.length ? '' : twice.later ? w.t('It was decided again right after, here or in another tab, and that one is the one that counts: {{list}}', { list: sayAll(twice.list) }) : w.t('It was decided twice at the same time, here or in another tab. This one, the last, is the one that counts. The other: {{list}}', { list: sayAll(twice.list) })

  // ── What is proposed ──────────────────────────────────────────────────────
  const { people: company } = useTogether()
  const place = (stream: string): string => chainText(r, project, { stream }), names = useMemo(() => { const here = people(live.filter((x) => x.projectId === project.id && x.assignee), loadPerson()), has = new Set(here.map(personKey)); return [...here, ...everybody(live).filter((n) => !has.has(personKey(n)))] }, [live, project.id, company])
  const suggest = (i: ReviewItem): Asking['suggest'] => { const x = i.actions.includes('assign') ? act.suggestFor(i, input, live) : null; return x && { who: x.who, because: becauseText(x, w, place) } }
  const reasons = (l: readonly ReviewItem[]): string[] => [...new Set(l.flatMap((i) => act.reasonsOf(input.decisions, act.sameThing(i, input), i.was?.by.what === 'accept' ? i.was.by.why : i.about === 'built' ? onlyBefore(i, input) ? w.t('It has been taken down on the site too') : w.t('The model now says what was built') : undefined)))].slice(0, 3)
  const ask: Asking | null = item ? { slots: item.about === 'issue' ? PLACES.issue.filter((a) => item.actions.includes(a)) : PLACES.decide, can: item.actions, propose: item.propose ?? 'assign', suggest: suggest(item), names, reasons: reasons([item]) } : null

  const show3d = !!scene && !list, nav = items.length > 0 && (
    <div className="flex items-center" role="group" aria-label={w.t('Go from one to another')}>
      <button type="button" className={icon} disabled={at <= 0 || list} aria-label={w.t('Previous')} onClick={() => go(at - 1, false)}><ChevronLeft aria-hidden size={18} /></button>
      {/* In the list there is no place where one is. */}{!list && <span data-testid="review-at" className="min-w-[52px] text-center text-[13px] tabular-nums whitespace-nowrap text-[var(--text-dim)]">{item ? w.t('{{n}} of {{of}}', { n: fmtInt(at + 1), of: fmtInt(items.length) }) : w.t('The end')}</span>}
      <button type="button" className={icon} disabled={at >= items.length || list} aria-label={w.t('Next')} onClick={() => go(at + 1, false)}><ChevronRight aria-hidden size={18} /></button>
      <button type="button" className={`${icon} ${list ? '!text-[var(--text)] bg-[var(--surface-2)]' : ''}`} aria-pressed={list} aria-label={w.t('See them all')} title={w.t('See them all')} onClick={() => (list ? setList(false) : see('open'))}><List aria-hidden size={17} /></button>
      <button type="button" className={`${icon} !hidden [@media(any-pointer:fine)_and_(min-width:480px)]:!grid`} aria-label={w.t('Keys')} title={w.t('Keys')} onClick={() => setHelp(true)}><Keyboard aria-hidden size={17} /></button>
    </div>
  )
  // How they fit is said over what it touches, and then not again under the list.
  const above = gaps.filter((g) => g.do === 'seats' && !!item && (!g.clash || item.about === 'cause')), below = gaps.filter((g) => !above.includes(g))
  return (
    <div data-testid="review" ref={top} className="scroll-mt-[72px]">
      <Top project={project} deliveryId={d.id}>{nav}</Top>
      <h1 className="sr-only">{w.t('Review of {{label}}', { label: d.label })}</h1>
      {items.length > 0 && (
        <div className="mb-5 md:mb-8 [@media(max-height:520px)]:!mb-3" data-testid="review-progress">
          <div aria-hidden className="h-[3px] rounded-full bg-[var(--border)] overflow-hidden flex">{([[tally.decided, ''], [tally.later, 'opacity-40']] as const).map(([n, dim], k) => <div key={k} className={`h-full bg-[var(--text)] motion-safe:transition-[width] duration-300 ${dim}`} style={{ width: `${(n / Math.max(1, tally.of)) * 100}%` }} />)}</div>
          <p className="mt-2 text-[13px] tabular-nums text-[var(--text-dim)] [@media(max-height:520px)]:mt-1">{[tally.decided > 0 && w.n('{{n}} decided/{{n}} decided', tally.decided), tally.later > 0 && w.n('{{n}} for later/{{n}} for later', tally.later), tally.left > 0 && tally.left < tally.of && w.n('{{n}} not decided/{{n}} not decided', tally.left), going && w.t('Looking for clashes…')].filter(Boolean).join(' · ')}</p>
        </div>
      )}
      {old && <Banner tone="info" title={w.t('{{label}} has arrived', { label: old.label })} action={<Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(reviewPath(project.id, old.id))}>{w.t('Review {{label}}', { label: old.label })}</Quiet>}>{w.t('What has not changed counts there too. What has changed is asked again there: look at it before you go on.')}</Banner>}
      {(came > 0 || went > 0) && <p role="status" className="mb-4 text-[13px] text-[var(--text-dim)]">{[came > 0 && w.n('{{n}} more decision has come./{{n}} more decisions have come.', came), went > 0 && w.n('{{n}} is not needed any more./{{n}} are not needed any more.', went)].filter(Boolean).join(' ')}</p>}
      {!old && <NewerLine thing={{ kind: 'review', project: project.id, id: d.id }} className="mb-4" />}
      {above.map((g) => <div key={g.text} data-testid="review-seats" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[8px] border border-[var(--border)] px-3 py-2 text-[15px] leading-relaxed"><p className="flex-1 min-w-[240px] [overflow-wrap:anywhere]">{g.text}</p><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => fix('seats')}>{w.t('See how they fit')}</Quiet></div>)}
      {checked.scale !== undefined && <p role="status" data-testid="review-scale" className="mb-4 rounded-[8px] border border-[var(--border)] px-3 py-2 text-[15px] leading-relaxed">{scaleSentence(checked.scale, w)}</p>}
      {checked.turned !== undefined && <p className="mb-4 text-[13px] text-[var(--text-dim)]">{w.t('The whole building has turned {{n}}° since some of this was accepted. Nothing changed inside it, so it is still accepted.', { n: Math.abs(checked.turned).toLocaleString(w.lang) })}</p>}

      {/* On a phone the picture goes right after the sentence it proves; the data does when it is the data that proves it. */}
      <div className={show3d ? `flex flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10 ${LOW.grid}` : ''}>
        <div className={show3d ? `contents lg:block lg:min-w-0 ${LOW.words}` : 'min-w-0'}>
          {list ? <>{drawing[0] && drawAt && <p role="status" data-testid="drawing-pictures" className="mb-3 text-[13px] text-[var(--text-dim)]">{w.t('Making the pictures of what you gave: {{n}} of {{of}}. You can go on.', { n: drawAt.n, of: drawAt.of })}</p>}<LookOnly project={project.id} className="mb-4" /><Queue may={may} start={together} bar={actions} saved={last && <Saved project={project.id} twice={said2} last={last} w={w} busy={busy} onUndo={undoLast} />} items={items} at={at} input={input} held={review.held} w={w} busy={busy} failed={failed} tab={tab} onTab={setTab} names={names} suggest={suggest} reasons={reasons} onGo={(k) => go(k)} onDo={(a, l, x) => save(a, l, x).then((y) => { if (y && a === 'assign' && 'lines' in y.back) { const of = y.back.lines.flatMap((g) => (g.issue ? [g.issue.guid] : [])); setDrawing((b) => [...b, { id: of[0] ?? '', of }]) } return !!y })}
            onUndo={(x) => void (x.item ? act.backOf(x.item, input) : act.backOfLine(x.line!)).then((b) => undo(b, new Map(x.item ? [[x.item.id, undefined]] : []), ''))} />{below.length > 0 && <section className="mt-8"><h2 className="mb-1 text-[15px] font-semibold">{w.t('What was not checked')}</h2><Gaps gaps={below} w={w} onDo={fix} searching={searching} /></section>}</>
            : !item ? <End aside={lost && <AffectedLine run={input.clashes!} a={lost} than={input.round.fromId} onSee={() => openWorkspace(`${roundPath(project.id, d.id)}?view=affected`)} />} label={d.label} tally={tally} any={tally.decided > 0 || review.held.length > 0} checked={checked} gaps={gaps} w={w} searching={searching} next={following} onNext={() => following && openWorkspace(reviewPath(project.id, following.id))} onGap={fix} onBack={() => go(Math.max(0, nextLeft(items, -1)))} onLater={() => (tally.later === 1 ? go(items.findIndex(isLater)) : see('later'))} onList={() => see('decided')} onSend={() => openWorkspace(sendPath(project.id, d.id))} />
              : (
                <article key={item.id} data-testid="review-item" data-item={item.id} aria-label={sentenceOf(item, input, w.lang)}>
                  {/* Of what is new, the line below the sentence says it better; of an issue that looks fixed or is failing again, its title. */}
                  {item.group !== 'new' && !(item.about === 'issue' && (item.group === 'close' || item.group === 'back')) && <p className="mb-2 text-[13px] text-[var(--text-dim)]">{groupText(item, w)}</p>}
                  <h2 tabIndex={-1} data-review-title className="text-[20px] sm:text-[20px] [@media(max-height:520px)]:!text-[20px] leading-[1.18] font-semibold tracking-[-0.02em] outline-none [overflow-wrap:anywhere] [text-wrap:balance] [&:lang(th)]:leading-[1.4]"><Told text={sentenceOf(item, input, w.lang)} things={dataOf(item, input, sentenceOf(item, input, w.lang))} />{((of) => of && <What of={of} mark={sentenceOf(item, input, w.lang)} className="ml-1.5" />)(aboutCheck(item.rule ?? '', project, d))}</h2>
                  {whyNow(item, input, w.lang) && <p data-testid="review-why" className="mt-3 max-w-[58ch] text-[15px] leading-relaxed text-[var(--text-dim)]">{whyNow(item, input, w.lang)}</p>}
                  {behind && <p data-testid="review-behind" className="mt-1 max-w-[58ch] text-[15px] leading-relaxed">{behind}</p>}
                  {!behind && maybeText(item, input, w.lang) && <p data-testid="review-maybe" className="mt-1 max-w-[58ch] text-[15px] leading-relaxed">{maybeText(item, input, w.lang)}</p>}
                  {looksText(item, w) && <p data-testid="review-looks" className="mt-1 max-w-[58ch] text-[13px] leading-relaxed text-[var(--text-dim)]">{looksText(item, w)}</p>}
                  {may && alike.length > 0 && <p data-testid="review-alike" className="mt-2 text-[13px] leading-relaxed text-[var(--text-dim)]">{w.n('{{n}} more is about the same: the same two kinds of elements./{{n}} more are about the same: the same two kinds of elements.', alike.length - 1)}{' '}<button type="button" onClick={() => see('open', alike)} className={`min-h-[44px] md:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{w.t('Decide the {{n}} together', { n: fmtInt(alike.length) })}</button></p>}
                  {item.issue?.said && !(item.group === 'close' && item.issue.said.what === 'done') && <p data-testid="review-said" className="mt-2 max-w-[58ch] text-[15px] leading-relaxed">{saidText(s, item.issue.said, item.group === 'back' ? d.label : undefined)}</p>}
                </article>
              )}
          {item && !list && <div className={`mt-6 empty:hidden ${proves ? 'order-2' : 'order-1'}`}><Proof key={item.id} i={item} input={input} w={w} /></div>}
          {item && !list && (
            <>
              <div ref={bar} className="fixed inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] z-[6] max-h-[50dvh] overflow-y-auto border-t border-[var(--border)] bg-[var(--bg)] px-4 pt-2.5 pb-1.5 md:static md:max-h-none md:overflow-visible md:border-0 md:p-0 md:mt-8">
                {item.done && (
                  <div data-testid="review-done" className="mb-3 last:mb-0 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <p className="text-[15px]">{[doneText(item, input, w), untilText(line, w), byText(item, input), line?.why && `“${line.why}”`].filter(Boolean).join(' · ')}</p>
                    {may && <Quiet className="!h-[44px] md:!h-[34px]" disabled={busy} onClick={() => void act.backOf(item, input).then((b) => undo(b, new Map([[item.id, undefined]]), item.id))}>{w.t('Undo')}</Quiet>}
                    {!isLater(item) && at < items.length && <Quiet className="!h-[44px] md:!h-[34px]" onClick={() => go(at + 1)}>{w.t('Next')}</Quiet>}
                    {!isLater(item) && item.done.what === 'assign' && <Far className="basis-full" project={project.id} who={[givenTo(item, input)]} />}
                    {draftOf(d.id, item.id) && <p className="basis-full text-[13px] leading-relaxed text-[var(--text-dim)]" data-testid="review-draft">{w.t('It was decided somewhere else while you were writing “{{why}}”. Undo it to go on with yours.', { why: draftOf(d.id, item.id) })}</p>}
                    {both.length > 0 && <p className="basis-full text-[13px] leading-relaxed text-[var(--text-dim)]" data-testid="review-both">{w.t('It was decided twice at the same time, here or in another tab. This one, the last, is the one that counts. The other: {{list}}', { list: sayAll(both) })}</p>}
                    {failed && !isLater(item) && <Failed className="basis-full text-[13px]">{failed}</Failed>}
                  </div>
                )}
                <LookOnly project={project.id} className="mt-4" />
                {/* Put off is not decided: it can be now, without undoing anything first. */}
                {may && ask && (!item.done || isLater(item)) ? <Actions key={`${item.id}|${back}`} ref={actions} projectId={project.id} ask={ask} w={w} busy={busy} failed={failed} draft={item.actions.includes('accept') ? draftOf(d.id, item.id) : ''} onDraft={(why) => keepDraft(d.id, item.id, why)} onDo={(a, x) => void doIt(a, x)}><Saved project={project.id} twice={said2} className="md:basis-full md:mt-3" last={last?.ids.includes(item.id) ? null : last} w={w} busy={busy} onUndo={undoLast} /></Actions>
                  : <Saved project={project.id} twice={said2} className="md:mt-4" last={last?.ids.includes(item.id) ? null : last} w={w} busy={busy} onUndo={undoLast} />}
              </div>
              <div className="order-3 mt-6"><Detail key={item.id} i={item} input={input} w={w} open={open} onOpen={setOpen} /></div>
            </>
          )}
          {!item && !list && <div className="mt-6"><Saved project={project.id} twice={said2} last={last} w={w} busy={busy} onUndo={undoLast} />{failed && <Failed className="mt-2 text-[13px]">{failed}</Failed>}</div>}
        </div>
        <div className={show3d ? `order-1 min-w-0 mt-5 lg:mt-0 ${LOW.picture}` : 'hidden'}>
          <div className={`flex flex-col h-[28dvh] min-h-[200px] ${LOW.tall} lg:sticky lg:top-[72px] lg:h-[min(680px,calc(100dvh-150px))] ${pictured ? '!h-auto !min-h-0' : ''}`} data-testid="review-3d">
            {item && mounted && !pictured && onlyBefore(item, input) && <p data-testid="review-only-before" className="mb-2 text-[13px] text-[var(--text-dim)]">{w.t('Seen as it was in {{label}}', { label: onlyBefore(item, input) })}</p>}
            {item && hasBefore(item, input) && (mounted || pictured) && (
              <div role="group" aria-label={w.t('Version shown')} className="mb-2 inline-grid grid-cols-2 self-start rounded-[8px] border border-[var(--border-control)] p-[3px]">
                {[true, false].map((b) => <button key={String(b)} type="button" aria-pressed={before === b} onClick={() => { setBefore(b); if (b && pictured) { setThree(true); setAsk3d(true); setMounted(true) } }} className={`min-h-[44px] md:min-h-[28px] px-4 rounded-[6px] text-[13px] ${before === b ? 'bg-[var(--chosen,var(--surface-2))] shadow-[inset_0_0_0_1px_var(--border-control)] font-semibold' : 'text-[var(--text-dim)]'} ${ring}`}>{b ? beforeLabel(item, input) ?? w.t('Before') : d.label}</button>)}
              </div>
            )}
            {pictured && <Moment key={item!.id} of={shot!} next={after} w={w} onNone={() => setBlind((b) => new Set([...b, item!.id]))} on3d={() => { setThree(true); setAsk3d(true); setMounted(true) }} />}
            {mounted ? <div className={pictured ? 'hidden' : 'relative flex-1 min-h-0 flex flex-col'}>{shot && !pictured && !blind.has(item!.id) && seen3d !== scene?.key && <Opening key={item!.id} of={shot} w={w} />}<Suspense fallback={<div className="flex-1 rounded-[8px] bg-[var(--surface-2)]" aria-busy="true" />}><ReviewViewer ref={viewer} className="flex-1" scene={pictured ? null : scene} next={pictured ? null : coming} files={files} name={name} signs={signs} onShown={setSeen3d} /></Suspense>{toPicture && <Quiet className="mt-1 self-start !h-[44px] md:!h-[34px]" onClick={() => { setThree(false); setBefore(false) }}>{w.t('See the picture')}</Quiet>}</div>
              : !pictured && <div className="flex-1 grid place-items-center rounded-[8px] border border-[var(--border)] p-6 text-center text-[13px] leading-relaxed text-[var(--text-dim)]">{none ? w.t('The file of {{name}} is not in this browser, so it cannot be seen. You can decide all the same.', { name: scene ? name(scene.show[0]) : '' }) : known && <Quiet className="!h-[44px] md:!h-[34px]" onClick={() => { setAsk3d(true); setMounted(true) }}>{w.t('See it in the model')}{size > SELF_3D_PHONE && ` · ${fmtBytes(size, w.lang)}`}</Quiet>}</div>}
          </div>
        </div>
        {item && !list && <div aria-hidden className="order-4 h-[calc(var(--bar,190px)+30px)] md:hidden" />}
      </div>
      {lot && toDraw && toDraw.length >= lot.of.length && <Suspense fallback={null}><Pictures key={lot.id} project={project} run={input.clashes} issues={toDraw} onAt={(n, of) => setDrawAt({ n, of })} onEnd={() => { setDrawAt(null); setDrawing((b) => b.slice(1)) }} /></Suspense>}
      {help && <KeyHelp w={w} actions={(ask?.slots ?? PLACES.decide).map((a) => actionText(a, w, ask?.can))} onClose={() => setHelp(false)} />}
    </div>
  )
}

interface Last extends act.Done { said: string; /** As each one was before. */ was: ReadonlyMap<string, ReviewItem['done']> }
/** What was just decided, and the way back, until something else is. On a phone the sentence stays out: the title of the next one is what has to be read. */
function Saved({ project, last, twice, w, busy, className = '', onUndo }: { project: string; className?: string; /** What another tab decided of the same. */ twice: string; last: Last | null; w: Words; busy: boolean; onUndo: () => void }) {
  return (
    <div role="status" data-testid="review-saved" className={`empty:hidden min-w-0 text-[13px] leading-relaxed text-[var(--text-dim)] ${className}`}>
      {last && <p className="[overflow-wrap:anywhere]">{whatText(last.what, last.who ?? '', w)}{last.ids.length > 1 ? `: ${last.said}` : <span className="max-md:sr-only">: {last.said}</span>}{' '}<button type="button" disabled={busy} onClick={onUndo} className={`min-h-[36px] md:min-h-[28px] px-1.5 text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] disabled:opacity-50 ${ring}`}>{w.t('Undo')}</button></p>}
      {last?.who && last.what === 'assign' && <Far className="mt-1" project={project} who={[last.who]} />}
      {last && twice && <p data-testid="review-twice" className="[overflow-wrap:anywhere]">{twice}</p>}
    </div>
  )
}
