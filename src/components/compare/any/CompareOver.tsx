// The result, over the page and without touching it: the sentence, the list and
// the 3D. docs/COMPARE_ANYWHERE.md says what is kept and in what order it comes.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowLeftRight, Download, Plus } from 'lucide-react'
import { doubts, isSame, storyOf, sumsOf, type Step } from '../../../lib/compare/any/chain'
import { takeKeys } from '../../../lib/compare/any/gate'
import { askWhat, closeCompare, showCompared, type Shown } from '../../../lib/compare/any/open'
import { keepPicture } from '../../../lib/compare/any/pictures'
import { isHeavy, shapesOf, stopReading } from '../../../lib/compare/any/read'
import { CompareStage, pointAt, type Pointed, type Side } from '../../../lib/compare/any/stage'
import { ofFile, type Version } from '../../../lib/compare/any/version'
import { colourTokens, GROUP_ICON, KIND_GROUP, SHOWN_KINDS, type ShownKind } from '../../../lib/compare/revision-view'
import type { ModelComparison, RoundChange } from '../../../lib/workspace/round/types'
import { useRevisionText } from '../useRevisionText'
import { many, useA, type At } from './strings'
import { useCompared } from './useCompared'
import { hasProjects } from '../../../lib/workspace/together-url'
import SaveCompared from './SaveCompared'
import { dayOf, shortNames, themeOf, useBeside } from './look'
import VersionPicture from './VersionPicture'
import { changeText, truths, unreadText, wayText } from './said'
import { page } from '../../workspace/page'
import { isRoundOn } from '../../../lib/workspace/round/flag'
import type { Look } from '../../workspace/sections/round/view'

// Of the versions of a project, and only in the workspace: the free viewer never loads them.
const CopyLink = page(() => import('../../workspace/links/CopyLink'))
const Between = page(() => import('../../workspace/sections/round/history/Between')), StoryOf = page(() => import('../../workspace/sections/round/history/StoryOf'))

export const MAX_VERSIONS = 6
const PAGE = 60, INSIDE = 30
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]'
const quiet = `inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[13px] text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-50 ${ring}`

/** Everything went together: not a change of each element, and not the same either. */
const moved = (m: ModelComparison): boolean => !m.scale && !!(m.originShift || m.turn || m.place)
const idOf = (c: RoundChange): string => `${c.kind}:${c.el.was ?? ''}:${c.el.g}`
/** What is chosen: one change, or the ones of a row that stands for several. */
interface Entry { id: string; list: readonly RoundChange[] }
const one = (c: RoundChange): Entry => ({ id: idOf(c), list: [c] })
const all = (l: readonly RoundChange[]): Entry => (l.length > 1 ? { id: `×${idOf(l[0])}`, list: l } : one(l[0]))
/** Five hundred that would read the same are one row, with its number. */
function folded(l: readonly RoundChange[]): RoundChange[][] {
  const by = new Map<string, RoundChange[]>()
  for (const c of l) {
    const k = JSON.stringify([c.el.n.replace(/\s*:\s*\d+$/, ''), c.el.c, c.el.storey ?? '', groupOf(c.kind) === 'changed' ? [c.summary, !!c.delta?.sizeAfter] : ''])
    by.get(k)?.push(c) ?? by.set(k, [c])
  }
  return [...by.values()]
}
type Group = 'all' | 'added' | 'removed' | 'changed'
const groupOf = (k: string): Exclude<Group, 'all'> => (k === 'added' || k === 'removed' ? k : 'changed')

/** One element along the versions, in one sentence. */
export function storyText(a: At, steps: readonly Step[], names: readonly string[]): string {
  const out: string[] = []
  steps.forEach((s, i) => {
    if (s.at === 'appeared') out.push(a('appeared in {{v}}', { v: names[i] }))
    else if (s.at === 'changed') out.push(a('changed in {{v}}', { v: names[i] }))
    else if (s.at === 'gone') out.push(a('is gone in {{v}}', { v: names[i] }))
    else if (s.at === 'unknown') out.push(a('not known in {{v}}', { v: names[i] }))
  })
  const s = out.join(', ')
  return s ? `${s[0].toLocaleUpperCase()}${s.slice(1)}.` : a('It is the same in all of them.')
}

export default function CompareOver({ shown, under = false }: { shown: Shown; /** The question is open over it. */ under?: boolean }) {
  const a = useA(), way = useCallback((dir: string) => wayText(a, dir), [a]), text = useRevisionText(way), lang = a.lang, own = hasProjects(), [saving, setSaving] = useState(false), taking = useRef(false), saver = useRef<HTMLDivElement>(null)
  const [extra, setExtra] = useState<Version[]>([]), given = useMemo(() => { const all = [...shown.list, ...extra]; return all.filter((v, i) => all.findIndex((x) => x.key === v.key) === i).slice(0, MAX_VERSIONS) }, [shown.list, extra])
  const [flipped, setFlipped] = useState(false), [on, setOn] = useState<[number, number] | null>(null)
  const got = useCompared(given, flipped, on), { list } = got, [i, j] = on && on[1] < list.length ? on : [Math.max(0, list.length - 2), list.length - 1]
  const two = list.length > 1, before: Version | undefined = two ? list[i] : undefined, now: Version | undefined = two ? list[j] : undefined, pair = got.pair(i, j), first = got.first(i, j), m = pair?.model ?? null
  const [side, setSide] = useState<Side>('now'), [chosen, setChosen] = useState<Entry | null>(null), [group, setGroup] = useState<Group>('all'), [more, setMore] = useState<Record<string, number>>({})
  // Two versions of one project where one comes from the other: what happened to its problems is known too.
  const [inside] = useState(() => own && !!document.getElementById('workspace-main')), road = inside && two ? got.way(i, j) : null, [view, setView] = useState<'changes' | 'problems'>('changes'), problems = view === 'problems' && !!road, [look, setLook] = useState<Look | null>(null)
  const pointed = useMemo((): Pointed | null => (problems ? look && { now: look.now, before: look.before, group: 'fails' } : chosen && pointAt(chosen.list)), [problems, look, chosen])
  const title = useRef<HTMLHeadingElement>(null), beside = useBeside(), rows = useRef<HTMLDivElement>(null), strip = useRef<HTMLElement>(null)

  // ── The page below: paused, out of reach, and as it was ────────────────────
  const theme = useMemo(themeOf, [])
  const back = useCallback(() => { stopReading(); closeCompare() }, [])
  useEffect(() => {
    const root = document.getElementById('root'), had = root?.inert ?? false
    shown.viewer?.setPaused(true)
    if (root) root.inert = true
    title.current?.focus({ preventScroll: true })
    return () => { if (root) root.inert = had; shown.viewer?.setPaused(false) }
  }, [shown.viewer])
  // More versions: the last two are the ones to look at.
  useEffect(() => { setOn(null); setChosen(null) }, [shown.list])
  useEffect(() => { setLook(null) }, [before?.key, now?.key])
  // Something in it leads to another page of the workspace: it does not stay over it.
  useEffect(() => { const at = location.pathname, gone = (): void => { if (location.pathname !== at) back() }; addEventListener('popstate', gone); return () => removeEventListener('popstate', gone) }, [back])

  // ── The list ───────────────────────────────────────────────────────────────
  const groups = useMemo(() => {
    const list = m && !m.failure ? m.changes : []
    return SHOWN_KINDS.map((kind) => { const l = list.filter((c) => c.kind === kind); return { kind, n: m?.byKind[kind] ?? 0, rows: own ? folded(l) : l.map((c) => [c]) } }).filter((g) => g.rows.length && (group === 'all' || groupOf(g.kind) === group))
  }, [m, group, own])
  /** A row that stands for several, open: each of them is under it. */
  const open = (l: readonly RoundChange[]): boolean => l.length > 1 && !!chosen && (chosen.id === all(l).id || (chosen.list.length === 1 && l.includes(chosen.list[0])))
  const within = (l: readonly RoundChange[]): Entry[] => (open(l) ? l.slice(0, more[all(l).id] ?? INSIDE).map(one) : [])
  const flat = problems ? [] : groups.flatMap((g) => g.rows.slice(0, more[g.kind] ?? PAGE).flatMap((l) => [all(l), ...within(l)]))
  const pick = useCallback((c: Entry | null): void => { setChosen(c); if (c) setSide(c.list[0].kind === 'removed' ? 'before' : 'now') }, [])
  const lookAt = useCallback((l: Look): void => { setLook(l); setSide(l.side === 'before' ? 'before' : 'now') }, [])
  const goPair = useCallback((x: number, y: number): void => { setOn([x, y]); setChosen(null); setSide('now'); setMore({}) }, [])

  // ── The 3D ─────────────────────────────────────────────────────────────────
  const box = useRef<HTMLDivElement>(null), stage = useRef<CompareStage | null>(null), [drawn, setDrawn] = useState<ReadonlySet<string>>(new Set()), [bad3d, setBad3d] = useState<ReadonlySet<string>>(new Set())
  const [asked3d, setAsked3d] = useState(false), heavy = Math.max(before?.size ?? 0, now?.size ?? 0), want3d = asked3d || (!!now && !isHeavy(heavy)), [pct3d, setPct3d] = useState(0)
  useEffect(() => () => { stage.current?.dispose(); stage.current = null }, [])
  useEffect(() => {
    if (!want3d || !before || !now || !box.current) return
    let live = true
    const baseKey = shown.list[0]?.key, order = [before, now].sort((x, y) => Number(y.key === baseKey) - Number(x.key === baseKey))
    void (async () => {
      if (!stage.current) { stage.current = new CompareStage(shown.viewer ?? null, shown.list[0]?.modelId); await stage.current.mount(box.current!) }
      const s = stage.current
      for (const v of order) {
        if (!live) return
        try {
          const id = await s.load(v.key, v.fileName, () => shapesOf(v, (n) => { if (live) setPct3d(n) }))
          if (!id) return
          setDrawn((d) => new Set(d).add(v.key))
          try { performance.mark(`compare:3d:${v === order[0] ? 1 : 2}`) } catch { /* no marks */ }
          const url = s.picture(v.key)
          if (url) void keepPicture(v.key, url)
        } catch (e) { if ((e as Error)?.name !== 'AbortError') setBad3d((d) => new Set(d).add(v.key)) }
      }
    })()
    return () => { live = false }
  }, [want3d, before?.key, now?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const seen = !!before && !!now && (drawn.has(before.key) || drawn.has(now.key)), whole = !!before && !!now && drawn.has(before.key) && drawn.has(now.key)
  useEffect(() => {
    const s = stage.current
    if (!s || !seen || !before || !now) return
    void s.show({ before: before.key, now: now.key, pair: m?.failure ? null : pair, plain: problems }, side, pointed)
  }, [seen, whole, pair, m, side, pointed, problems, before, now])
  useEffect(() => { if (pointed && seen) void stage.current?.go(pointed) }, [pointed, whole]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── The keyboard ───────────────────────────────────────────────────────────
  const keys = useRef<(e: KeyboardEvent) => boolean | void>(() => {})
  keys.current = (e) => {
    // A card or the story of an element, open over this: the keys are theirs. And the list of problems has its own arrows.
    if (layer.current?.querySelector('[role="dialog"]') || (/^Arrow(Up|Down)$/.test(e.key) && (e.target as HTMLElement | null)?.closest?.('[data-own-keys]'))) return true
    const at = e.target as HTMLElement | null, typing = !!at?.closest('input,select,textarea'), button = !!at?.closest('button,a,summary')
    if (e.key === 'Escape') { e.preventDefault(); if (saving) { if (!taking.current) shut() } else back(); return }
    if (e.key === 'Tab') { trap(e); return }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!flat.length) return
      e.preventDefault()
      const x = chosen ? flat.findIndex((c) => c.id === chosen.id) : -1, next = flat[Math.max(0, Math.min(flat.length - 1, x + (e.key === 'ArrowDown' ? 1 : -1)))]
      pick(next)
      requestAnimationFrame(() => { const el = rows.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(next.id)}"]`); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: 'nearest' }) })
    } else if ((e.key === ' ' && !button) || e.key.toLowerCase() === 'b') { e.preventDefault(); setSide((s) => (s === 'now' ? 'before' : 'now')) }
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && list.length > 2) { e.preventDefault(); const x = Math.max(1, Math.min(list.length - 1, j + (e.key === 'ArrowRight' ? 1 : -1))); goPair(x - 1, x) }
  }
  const layer = useRef<HTMLDivElement>(null), shut = (): void => { setSaving(false); saver.current?.querySelector<HTMLElement>('button')?.focus() }
  const paintAgain = (): void => { if (stage.current && before && now && seen) void stage.current.show({ before: before.key, now: now.key, pair: m?.failure ? null : pair, plain: problems }, side, pointed) }
  function trap(e: KeyboardEvent): void {
    const f = [...(layer.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input,select,summary,[tabindex="0"]') ?? [])].filter((x) => x.offsetParent !== null)
    if (!f.length) return
    const inside = layer.current!.contains(document.activeElement), at = document.activeElement
    if (e.shiftKey ? !inside || at === f[0] || at === title.current : !inside || at === f[f.length - 1]) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus() }
  }
  useEffect(() => takeKeys((e) => keys.current(e)), [])
  useEffect(() => { if (layer.current) layer.current.inert = under }, [under])

  // ── A file dropped here is one more version ────────────────────────────────
  const add = (files: File[]): void => { const l = files.filter((f) => /\.ifc$/i.test(f.name)).map(ofFile); if (l.length) { setExtra((x) => [...x, ...l]); setOn(null); setChosen(null) } }
  const another = (): void => { askWhat({ bases: shown.bases, viewer: shown.viewer, classic: shown.classic, projectId: shown.projectId, keep: given }) }

  const num = text.num, sums = m && !m.failure ? sumsOf(m) : null, total = sums ? sums.added + sums.removed + sums.changed : 0
  const between = road?.missing.length && m?.guidRegenerated ? a('Nobody compared {{labels}} with the version before, and the identifiers changed on the way: elements were recognised by their shape alone.', { labels: road.missing.join(', ') }) : ''
  const said = m ? truths(a, m, num) : null, say = said && { ...said, warn: [...said.warn, ...(between ? [between] : [])] }, names = shortNames(list.map((v) => v.name)), busy = list.length > 1 && !pair
  const waiting = busy ? [before, now].filter((v): v is Version => !!v && got.pct(v) !== undefined) : [], pct = waiting.length ? Math.round(waiting.reduce((s, v) => s + (got.pct(v) ?? 0), 0) / waiting.length) : 100
  const headline = list.length < 2 ? (got.unread.length ? a('There is nothing to compare') : a('Opening the files…'))
    : m?.failure ? a('These two are not compared')
      : m ? (total ? many(a('{{n}} change/{{n}} changes'), total, lang) : isSame(m) ? a('Nothing changed') : moved(m) ? a('The whole model moved') : a('No changes in what could be compared'))
        : a('Looking at what changed…')
  const numbers: Array<{ id: Exclude<Group, 'all'>; n: number | null; label: string }> = [
    { id: 'added', n: sums?.added ?? first?.added ?? null, label: a('New') }, { id: 'removed', n: sums?.removed ?? first?.removed ?? null, label: a('Gone') }, { id: 'changed', n: sums?.changed ?? null, label: a('Changed') },
  ]
  // The pair that is seen, within sight in its strip too.
  useEffect(() => {
    const el = strip.current, li = el?.querySelectorAll('li')[j]
    if (el && li) el.scrollLeft = Math.max(0, li.offsetLeft + li.offsetWidth - el.clientWidth + 8)
  }, [j, list.length])
  const single = chosen?.list.length === 1 ? chosen.list[0] : null
  const steps = useMemo(() => (single && list.length > 2 ? storyOf(list.slice(1).map((_, k) => got.pair(k, k + 1)), single.kind === 'removed' ? { version: i, id: single.el.was ?? single.el.g } : { version: j, id: single.el.g }) : null), [single, list, got.pair, i, j]) // eslint-disable-line react-hooks/exhaustive-deps

  const row = (e: Entry, inner = false): React.ReactNode => {
    const id = e.id, c = e.list[0], is = chosen?.id === id, n = e.list.length, name = n > 1 ? c.el.n.replace(/\s*:\s*\d+$/, '') : c.el.n
    return (
      <li key={id}>
        <button type="button" data-row={id} aria-pressed={is} aria-expanded={n > 1 ? open(e.list) : undefined} onClick={() => pick(e)} className={`w-full text-left ${inner ? 'pl-8' : 'pl-4'} pr-4 py-2 min-h-[44px] flex items-start gap-3 ${is ? 'bg-[var(--surface-2)] shadow-[inset_3px_0_0_var(--accent)]' : 'hover:bg-[var(--surface-2)]'} ${ring}`}>
          <span className="flex-1 min-w-0">
            <span className="block text-[13.5px] [overflow-wrap:anywhere]">{name || text.className(c.el.c)}</span>
            <span className="block text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[inner || (!name && n < 2) ? `…${c.el.g.slice(-6)}` : name && text.className(c.el.c), c.el.storey].filter(Boolean).join(' · ')}</span>
            {!inner && c.kind !== 'added' && c.kind !== 'removed' && <span className="block text-[12.5px] [overflow-wrap:anywhere]">{changeText(a, text, c)}</span>}
          </span>
          {n > 1 && <span data-testid="compare-alike" className="shrink-0 text-[13px] tabular-nums text-[var(--text-dim)]">×{num(n)}</span>}
        </button>
        {is && steps && <p data-testid="compare-story" className="px-4 pb-2.5 text-[12.5px] text-[var(--text-dim)] bg-[var(--surface-2)] shadow-[inset_3px_0_0_var(--accent)]">{storyText(a, steps, names)}</p>}
        {is && stage.current && (whole || !bad3d.size) && !stage.current.canSee(pointAt(e.list)) && <p role="status" className="px-4 pb-2.5 text-[12.5px] text-[var(--text-dim)] bg-[var(--surface-2)]">{whole ? a('It has no shape in the 3D.') : a('Drawing the 3D…')}</p>}
      </li>
    )
  }
  const whereFrom = own && now?.of ? [before?.project === now.project && now.project, now.discipline].filter(Boolean).join(' · ') : ''

  return createPortal(
    <div ref={layer} data-testid="compare-over" data-over role="dialog" aria-modal="true" aria-labelledby="compare-over-title" data-theme={theme.data} style={colourTokens() as React.CSSProperties}
      className={`${theme.cls} fixed inset-0 z-[120] flex flex-col bg-[var(--bg)] text-[var(--text)]`}
      onPointerDown={(e) => { if (saving && !taking.current && !saver.current?.contains(e.target as Node)) setSaving(false) }}
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); add([...e.dataTransfer.files]) }}>
      <header className="shrink-0 flex items-center gap-2 px-2 sm:px-3 h-[56px] border-b border-[var(--border)] bg-[var(--surface)]">
        <button type="button" data-testid="compare-back" onClick={back} className={`${quiet} !border-0`} title="Esc"><ArrowLeft size={16} aria-hidden />{a('Back')}</button>
        <p className="flex-1 min-w-0 truncate text-[13.5px] text-center text-[var(--text-dim)]" title={before && now ? `${before.fileName} → ${now.fileName}` : undefined}>{before && now ? <><span className="text-[var(--text)]">{before.name}</span> → <span className="text-[var(--text)]">{shortNames([before.name, now.name])[1]}</span></> : null}</p>
        {own && before && now && m && !m.failure && total > 0 && (
          <div ref={saver} className="relative">
            <button type="button" aria-expanded={saving} data-testid="compare-download" onClick={() => { if (!taking.current) setSaving((x) => !x) }} className={`${quiet} max-sm:!px-2.5`} aria-label={a('Download')}><Download size={15} aria-hidden /><span className="max-sm:hidden">{a('Download')}</span></button>
            {saving && <SaveCompared key={`${before.key}|${now.key}`} before={before} now={now} m={m} stage={stage} text={text} way={way} left={say?.left ?? []} what={(c) => changeText(a, text, c)} onBusy={(on) => { taking.current = on; if (!on) paintAgain() }} onDone={shut} onClassic={shown.classic && (() => void toClassic(shown, before, now))}
              className="absolute z-10 right-0 max-sm:fixed max-sm:inset-x-2 max-sm:top-[60px] top-full mt-1.5 sm:w-[330px] p-1.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-xl" />}
          </div>
        )}
        {list.length === 2 && <button type="button" onClick={() => { setFlipped((f) => !f); setChosen(null) }} className={`${quiet} !px-2.5`} aria-label={a('Change the order')} title={a('Change the order')}><ArrowLeftRight size={15} aria-hidden /></button>}
        {inside && list.length === 2 && before?.of && now?.of && before.of.projectId === now.of.projectId && isRoundOn() && <Suspense fallback={null}><CopyLink on of={{ kind: 'compare', project: now.of.projectId, id: before.of.deliveryId, to: now.of.deliveryId }} name={`${before.name} → ${now.name}`} /></Suspense>}
        {inside && isRoundOn() && list.length > 2 && <button type="button" data-testid="compare-at-once" onClick={() => showCompared({ ...shown, pairs: false }, given, shown.from)} className={quiet}>{a('All at once')}</button>}
        {given.length < MAX_VERSIONS && <button type="button" onClick={another} className={`${quiet} max-sm:!px-2.5`} aria-label={a('Another version')}><Plus size={15} aria-hidden /><span className="max-sm:hidden">{a('Another version')}</span></button>}
      </header>

      <div className={`flex-1 min-h-0 flex ${beside ? 'flex-row' : 'flex-col-reverse'}`}>
        <section className={`shrink-0 overflow-y-auto overscroll-contain border-[var(--border)] bg-[var(--surface)] ${beside ? 'w-[min(380px,48vw)] border-r' : 'flex-1 min-h-0 border-t'}`} ref={rows}>
          <div className="px-4 pt-4 pb-3">
            <h1 id="compare-over-title" ref={title} tabIndex={-1} aria-live="polite" className="text-[22px] leading-tight font-semibold tracking-[-0.015em] outline-none">{headline}</h1>
            {whereFrom && <p className="mt-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{whereFrom}</p>}
            {before && now && <p className="mt-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{m && !total && isSame(m) ? a('{{n}} elements were looked at.', { n: num(m.elements.after) }) : [before, now].map((v) => dayOf(got.when(v), lang)).filter(Boolean).join(' → ')}</p>}
            {list.length === 2 && !got.dated && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{a('The files do not say which one is older.')} <button type="button" onClick={() => { setFlipped((f) => !f); setChosen(null) }} className={`underline text-[var(--accent-text)] rounded ${ring}`}>{a('Change the order')}</button></p>}
            {got.unread.map(({ v, why }) => <p key={v.key} role="alert" className="mt-2 text-[13.5px] text-[var(--danger)] [overflow-wrap:anywhere]">{unreadText(a, v.name, why)}</p>)}
            {say?.warn.map((x) => <p key={x} role="alert" className="mt-3 rounded-[8px] border border-[color-mix(in_srgb,var(--warn)_40%,var(--border))] bg-[color-mix(in_srgb,var(--warn)_8%,transparent)] px-3 py-2 text-[13.5px]">{x}</p>)}
            {say?.info.map((x) => <p key={x} className="mt-2 text-[13px] text-[var(--text-dim)]">{x}</p>)}
            {road && (
              <div className="mt-3 flex gap-1 p-1 rounded-[10px] border border-[var(--border)]" role="group" aria-label={a('What to list')}>
                {(['changes', 'problems'] as const).map((v) => <button key={v} type="button" data-testid={`compare-view-${v}`} aria-pressed={(v === 'problems') === problems} onClick={() => setView(v)}
                  className={`flex-1 min-w-0 min-h-[44px] sm:min-h-[32px] px-2 rounded-[7px] text-[13.5px] ${(v === 'problems') === problems ? 'bg-[var(--surface-2)] font-medium' : 'text-[var(--text-dim)] hover:text-[var(--text)]'} ${ring}`}>{v === 'changes' ? a('Changes') : a('Problems')}</button>)}
              </div>
            )}
            {!problems && list.length > 1 && !m?.failure && (sums || first) && (
              <div className="mt-3 flex" role="group" aria-label={a('What to list')}>
                {numbers.map((x) => {
                  const is = group === x.id
                  return (
                    <button key={x.id} type="button" data-testid={`compare-${x.id}`} aria-pressed={is} disabled={!sums} onClick={() => setGroup(is ? 'all' : x.id)}
                      className={`flex-1 min-w-0 text-left px-2.5 py-2 border-b-2 rounded-t-[8px] ${is ? 'border-[var(--accent)]' : 'border-[var(--border)] enabled:hover:bg-[var(--surface-2)]'} ${ring}`}>
                      <span className="block text-[24px] leading-[1.15] font-semibold tabular-nums">{x.n === null ? '…' : num(x.n)}</span><span className="block leading-tight [overflow-wrap:anywhere] text-[13px] text-[var(--text-dim)]">{x.label}</span>
                    </button>
                  )
                })}
              </div>
            )}
            {busy && (
              <div className="mt-3" role="status">
                <p className="text-[13px] text-[var(--text-dim)]">{first ? a('By their identifiers. What changed inside is still being looked at.') : a('Reading the elements and their shape.')}</p>
                <div className="mt-2 h-1 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-[var(--accent)] motion-safe:transition-[width]" style={{ width: `${Math.max(3, pct)}%` }} /></div>
              </div>
            )}
          </div>

          {problems && before?.of && now?.of && <div data-own-keys data-testid="compare-problems" className="px-4 pb-4"><Suspense fallback={<div aria-busy="true" className="h-[120px] rounded-[10px] bg-[var(--surface-2)]" />}><Between key={`${before.key}|${now.key}`} projectId={now.of.projectId} fromId={before.of.deliveryId} toId={now.of.deliveryId} chosen={look?.key ?? null} onLook={lookAt} /></Suspense></div>}
          {!problems && groups.map((g) => (
            <section key={g.kind} data-kind={g.kind} className="border-t border-[var(--border)]">
              <h2 className="sticky top-0 z-[1] flex items-center gap-2 px-4 py-2 bg-[var(--surface)] text-[13px] font-medium"><Mark kind={g.kind} />{(text.t as unknown as (k: string) => string)(`rc.kind.${g.kind}`)}<span className="ml-auto tabular-nums text-[var(--text-dim)] font-normal">{num(g.n)}</span></h2>
              <ul>
                {g.rows.slice(0, more[g.kind] ?? PAGE).flatMap((l) => {
                  const e = all(l), most = more[e.id] ?? INSIDE
                  return [row(e), ...within(l).map((x) => row(x, true)), ...(open(l) && l.length > most ? [<li key={`${e.id}+`}><button type="button" onClick={() => setMore((x) => ({ ...x, [e.id]: most + 200 }))} className={`w-full min-h-[44px] pl-8 pr-4 text-left text-[13px] text-[var(--accent-text)] ${ring}`}>{a('Show more ({{n}})', { n: num(l.length - most) })}</button></li>] : [])]
                })}
              </ul>
              {g.rows.length > (more[g.kind] ?? PAGE) && <button type="button" onClick={() => setMore((x) => ({ ...x, [g.kind]: (x[g.kind] ?? PAGE) + 200 }))} className={`w-full min-h-[44px] px-4 text-left text-[13px] text-[var(--accent-text)] ${ring}`}>{a('Show more ({{n}})', { n: num(g.rows.length - (more[g.kind] ?? PAGE)) })}</button>}
            </section>
          ))}
          {!problems && m && !m.failure && m.changes.length < total && <p className="px-4 py-3 text-[13px] text-[var(--text-dim)]">{a('Only the first {{n}} are listed. The numbers count them all.', { n: num(m.changes.length) })}</p>}
          {!problems && !!say?.left.length && <div className="px-4 py-3 border-t border-[var(--border)] text-[13px] text-[var(--text-dim)]" data-testid="compare-left"><p className="font-medium text-[var(--text)]">{a('Not compared')}</p><ul className="mt-1 space-y-1">{say.left.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          {!own && shown.classic && before && now && m && <div className="px-4 py-3 border-t border-[var(--border)]"><button type="button" onClick={() => void toClassic(shown, before, now)} className={`text-left min-h-[44px] sm:min-h-0 text-[13px] text-[var(--accent-text)] hover:underline rounded ${ring}`}>{a('Report, tolerances and BCF')}</button></div>}
        </section>

        <div className={`relative min-h-0 min-w-0 bg-[var(--bg)] ${beside ? 'flex-1' : 'flex-none h-[46dvh]'}`}>
          {/* The viewer makes its box relative: the frame around it is what holds the size. */}
          <div className="absolute inset-0 overflow-hidden"><div ref={box} className="w-full h-full" data-testid="compare-3d" /></div>
          {!seen && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center pointer-events-none">
              {before && now && !want3d ? <div className="pointer-events-auto"><p className="text-[13.5px] text-[var(--text-dim)]">{a('Big models take a while to draw. The list does not need them.')}</p><button type="button" onClick={() => setAsked3d(true)} className={`${quiet} mt-3`}>{a('See it in 3D ({{size}})', { size: `${num(((before.size) + (now.size)) / 1e6)} MB` })}</button></div>
                : before && now && bad3d.has(before.key) && bad3d.has(now.key) ? <p className="text-[13.5px] text-[var(--text-dim)]">{a('The 3D could not be drawn. The list is complete without it.')}</p>
                  : list.length > 1 && <p role="status" className="text-[13.5px] text-[var(--text-dim)]">{a('Drawing the 3D…')}{pct3d ? ` ${pct3d} %` : ''}</p>}
            </div>
          )}
          {seen && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center pointer-events-none px-3">
              <div role="radiogroup" aria-label={a('Which one is seen')} className="pointer-events-auto flex p-1 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-lg">
                {(['before', 'now'] as const).map((s) => { const v = s === 'before' ? before! : now!, there = drawn.has(v.key); return (
                  <button key={s} type="button" role="radio" aria-checked={side === s} disabled={!there} data-testid={`compare-side-${s}`} onClick={() => setSide(s)}
                    className={`min-h-[44px] px-4 sm:px-6 rounded-[8px] text-[14px] font-medium ${side === s && there ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'text-[var(--text)] hover:bg-[var(--surface-2)]'} disabled:opacity-60 ${ring}`}>{s === 'before' ? a('Before') : a('Now')}{!there && !bad3d.has(v.key) ? ` ${pct3d || 0} %` : ''}</button>
                ) })}
              </div>
            </div>
          )}
          {inside && pointed && before?.of && now?.of && <Suspense fallback={null}><StoryOf projectId={now.of.projectId} before={before.of.deliveryId} now={now.of.deliveryId} at={pointed} /></Suspense>}
          {seen && !whole && before && now && (bad3d.has(before.key) || bad3d.has(now.key)) && <p className="absolute top-3 inset-x-3 text-center text-[13px] text-[var(--danger)]">{a('{{name}} could not be drawn.', { name: bad3d.has(before.key) ? before.name : now.name })}</p>}
        </div>
      </div>

      {list.length > 2 && (
        <nav aria-label={a('Versions')} ref={strip} data-testid="compare-strip" className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <ol className="flex items-stretch min-w-max px-2 py-2">
            {list.map((v, k) => {
              const p = k ? got.pair(k - 1, k) : null, s = p && !p.model.failure ? sumsOf(p.model) : null, is = j === k && i === k - 1, n = s ? s.added + s.removed + s.changed : null
              return (
                <li key={v.key} className="flex items-stretch">
                  {k > 0 && <span className="self-center px-1.5 text-center text-[12px] tabular-nums text-[var(--text-dim)] min-w-[72px]">{p?.model.failure ? a('another work') : n !== null ? (n ? many(a('{{n}} change/{{n}} changes'), n, lang) : p && p.model.scale ? a('other units') : p && moved(p.model) ? a('all moved') : p && doubts(p.model) ? a('none seen') : a('the same')) : '…'}<span aria-hidden className="block h-px bg-[var(--border)] mt-1" /></span>}
                  <button type="button" disabled={!k} aria-current={is ? 'step' : undefined} onClick={() => goPair(k - 1, k)} title={v.fileName}
                    className={`flex items-center gap-2.5 max-w-[230px] min-h-[52px] p-1.5 pr-3 rounded-[10px] text-left ${is ? 'bg-[var(--surface-2)] shadow-[inset_0_0_0_1.5px_var(--accent)]' : 'enabled:hover:bg-[var(--surface-2)]'} ${ring}`}>
                    <VersionPicture v={v} className="w-[56px] h-[40px] shrink-0" /><span className="min-w-0"><span className="block truncate text-[13px] font-medium">{names[k]}</span><span className="block truncate text-[12px] text-[var(--text-dim)]">{dayOf(got.when(v), lang) || v.discipline || ''}</span></span>
                  </button>
                </li>
              )
            })}
            <li className="self-center pl-3"><button type="button" aria-pressed={i === 0 && j === list.length - 1} onClick={() => goPair(0, list.length - 1)} className={`${quiet} ${i === 0 && j === list.length - 1 ? '!border-[var(--accent)]' : ''}`}>{a('From the first to the last')}</button></li>
          </ol>
        </nav>
      )}
    </div>, document.body)
}

/** Its colour, and a sign for who does not tell the colours apart. */
function Mark({ kind }: { kind: ShownKind }) {
  const g = KIND_GROUP[kind]
  return <span aria-hidden className="grid place-items-center w-[18px] h-[18px] rounded-[5px] text-[12px] leading-none text-[var(--accent-contrast)]" style={{ background: `var(--rc-${g})` }}>{GROUP_ICON[g]}</span>
}

/** The comparator of always: it works in the viewer itself, so this closes first. */
async function toClassic(s: Shown, before: Version, now: Version): Promise<void> {
  const file = async (v: Version): Promise<File | undefined> => { const b = await v.bytes().catch(() => null); return b ? new File([b as BlobPart], v.fileName) : undefined }
  const [x, y] = [await file(before), await file(now)]
  closeCompare(); s.classic?.(x, y)
}
