// What is built: choose pieces, by storey and by what they are, and say it. Only
// a person says it, with its day. When a version changes one of them, the review
// asks about it first (docs/SITE_EVIDENCE.md, "The memory of the site", part 2).

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { placesOf, untellRows, usePlacesTurn } from '../../../../lib/evidence/rows'
import type { ModelSnapshot } from '../../../../lib/compare/types'
import { newest } from '../../../../lib/workspace/projects/lines'
import { openReview } from '../../../../lib/workspace/decide/open'
import { lookOver } from '../../../../lib/workspace/decide/review'
import { loadPerson, savePerson } from '../../../../lib/workspace/projects/gate'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import type { BuiltChange, BuiltCheck } from '../../../../lib/workspace/round-built/changed'
import { builtIn } from '../../../../lib/workspace/round-built/check'
import { floorsOf, tallyOf, type Floor, type Piece, type Tally } from '../../../../lib/workspace/round-built/pieces'
import type { Zoned } from '../../../../lib/workspace/round-built/zone'
import { olderFor } from '../../../../lib/workspace/round-built/older'
import { localDate } from '../../../../lib/site/local-date'
import { progressKept } from '../../../../lib/site/site-copy'
import { builtLines, dropBuilt, sayBuilt, type BuiltLine, type BuiltOne, type BuiltState } from '../../../../lib/workspace/round-built/said'
import { modelOf } from '../../../../lib/workspace/round/prepare'
import { wsLocale } from '../../i18n'
import What from '../../what/What'
import { LookOnly, useMay } from '../../together/may'
import { Banner, Empty, Field, fmtInt, Head, inputClass, Primary, Quiet, Skeleton, Tabs } from '../../ui'
import { useFocusLeft } from '../../focus'
import { page } from '../../page'
import { openWorkspace } from '../MyChecklist'
import { listText } from '../round/clash/strings'
import { chainText } from '../round/words'
import NewVersion from '../round/NewVersion'
import { useR } from '../round/strings'
import { useFiles } from '../round/review/files'
import { builtText, dayText, noun, shortName, wordsOf } from '../round/review/say'
import type { ReviewScene } from '../round/viewer/ReviewViewer'
import { sitePath } from './path'
import { useS } from './strings'
import ZonePick from './ZonePick'
import { distance } from './words'

const ReviewViewer = page(() => import('../round/viewer/ReviewViewer'), true)
/** A building of tens of thousands of pieces is painted up to here, and it is said. */
const PAGE = 40, MOST = 20_000
const today = localDate
/** Not only a colour: full, half, struck out and empty. */
const LOOK: Record<keyof Tally, { fill: string; mark: string }> = {
  done: { fill: 'var(--success)', mark: '●' }, part: { fill: 'var(--warning)', mark: '◐' }, none: { fill: 'var(--text-dim)', mark: '✕' }, unsaid: { fill: 'transparent', mark: '○' },
}
const ORDER = ['done', 'part', 'none', 'unsaid'] as const
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

function Bar({ t, of }: { t: Tally; of: number }) {
  return <span aria-hidden className="hidden sm:flex h-[6px] w-full overflow-hidden rounded-full bg-[var(--surface-2)] border border-[var(--border)]">{ORDER.slice(0, 2).map((k) => t[k] > 0 && <span key={k} style={{ width: `${(t[k] / of) * 100}%`, background: LOOK[k].fill }} />)}</span>
}

/** What the search asks to see: a version, a kind of piece and a storey ('' = of none). What is not there any more is left aside. */
interface Sought { d: string; kind: string; floor: string | null }
const sought = (): Sought => { const q = new URLSearchParams(location.search); return { d: q.get('d') ?? '', kind: (q.get('kind') ?? '').toUpperCase(), floor: q.get('floor') } }

type Model = { d: Delivery; floors: Floor[]; built: BuiltCheck | null } | { d: Delivery; why: 'no-model' | 'blocked' }

export default function DonePage({ project }: { project: Project }) {
  const { t, many } = useS(), r = useR(), { change: may } = useMay(project.id), lang = wsLocale(), w = useMemo(() => wordsOf(lang), [lang]), models = useMemo(() => newest(project), [project]), [ask, setAsk] = useState(sought), [at, setAt] = useState(() => (models.some((x) => x.id === ask.d) ? ask.d : '')), d = models.find((x) => x.id === at) ?? models[0]
  const turn = usePlacesTurn(project.id), [m, setM] = useState<Model | null>(null), [chosen, setChosen] = useState<ReadonlySet<string>>(new Set()), [day, setDay] = useState(today), [saved, setSaved] = useState<{ text: string; undo: string[]; /** Said before, and the same: the first day counts. */ first?: { its: BuiltOne[]; n: number; day: string }; /** The same, written down before of a later day. '' = of several. */ later?: { its: BuiltOne[]; n: number; day: string }; /** Taken back, and what was known then: what counts now is said. */ now?: readonly string[]; was?: unknown } | null>(null), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [open, setOpen] = useState<ReadonlySet<string>>(new Set()), [shown, setShown] = useState<Record<string, number>>({})
  const [snap, setSnap] = useState<{ id: string; s: ModelSnapshot | null } | null>(null)
  useEffect(() => { let on = true; if (d) void modelOf(d, undefined).then((x) => x.snapshot, () => null).then((s) => { if (on) setSnap({ id: d.id, s }) }); return () => { on = false } }, [d?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const floors = useMemo(() => (snap?.s ? floorsOf(snap.s) : null), [snap])
  useEffect(() => {
    let on = true
    if (!d || snap?.id !== d.id) return
    if (!floors) { setM({ d, why: 'no-model' }); return }
    void builtIn(project, d).catch(() => 'blocked' as const).then((b) => { if (on) setM(b === 'blocked' ? { d, why: 'blocked' } : { d, floors, built: b }) })
    return () => { on = false }
  }, [project, d, snap, floors, turn])

  // It opens on the model somebody spoke of last, and not on the first of the list.
  useEffect(() => {
    let on = true
    if (models.length > 1) void placesOf(project.id).then(({ rows }) => {
      const last = builtLines(rows).reduce<BuiltLine | null>((a, l) => (!a || l.at > a.at ? l : a), null), x = last && models.find((m) => streamOf(m) === last.s)
      if (on && x) setAt((a) => a || x.id)
    })
    return () => { on = false }
  }, [project.id]) // eslint-disable-line react-hooks/exhaustive-deps -- on arriving

  // Only while nobody has answered it: what is decided does not ask again from here.
  const [asked, setAsked] = useState<{ id: string; n: number } | null>(null), struck = m && 'floors' in m && m.built?.changed.length ? m.d.id : ''
  useEffect(() => {
    if (!struck) { setAsked(null); return }
    let on = true
    void openReview(project.id, struck).then((o) => { const n = o.ok ? lookOver(o.input).items.reduce((k, i) => k + (i.about === 'built' && !i.done ? i.size : 0), 0) : 0; if (on) setAsked(n ? { id: struck, n } : null) }).catch(() => {})
    return () => { on = false }
  }, [project.id, struck, m])
  // Asked for again from this same page: its address changes and it stays as it is.
  useEffect(() => { const f = (): void => { const a = sought(); setAsk(a); if (models.some((x) => x.id === a.d)) { setAt(a.d); setZone(''); setPart(null) } }; addEventListener('workspace:navigate', f); return () => removeEventListener('workspace:navigate', f) }, [models])
  useEffect(() => {
    if (!m || !('floors' in m) || m.d.id !== ask.d || (!ask.kind && ask.floor === null)) return
    const its = m.floors.flatMap((f, k) => ((ask.floor === null || f.name === ask.floor) && (!ask.kind || f.kinds.some((x) => x.c === ask.kind)) ? [`${k}`] : []))
    if (!its.length) return
    const row = ask.kind ? `${its[0]}|${ask.kind}` : its[0]
    setOpen((s) => new Set([...s, ...its, ...(ask.kind && ask.floor !== null ? [row] : [])])); setAsk({ d: '', kind: '', floor: null })
    lead.current = row
  }, [m, ask])
  // The row that was asked for, once it is drawn.
  const lead = useRef(''); useEffect(() => { const el = lead.current && [...document.querySelectorAll<HTMLElement>('[data-row]')].find((x) => x.dataset.row === lead.current); if (!el) return; lead.current = ''; el.scrollIntoView?.({ block: 'center' }); el.focus({ preventScroll: true }) }, [open])
  const hit = asked && asked.id === d?.id ? asked.n : 0
  const ready = m && 'floors' in m && m.d.id === d?.id ? m : null, of = useMemo(() => ready?.built?.of ?? new Map<string, BuiltOne>(), [ready]), all = useMemo(() => ready?.floors.flatMap((f) => f.pieces) ?? [], [ready])
  // Only a zone: the list, the count and the 3D are of it; what a version changed is still asked of all.
  const [zone, setZone] = useState(''), [part, setPart] = useState<Zoned | null>(null), seen = zone && part ? part.floors : ready?.floors ?? [], here = useMemo(() => (zone && part ? part.floors.flatMap((f) => f.pieces) : all), [zone, part, all]), finding = !!zone && !part, toZone = useCallback((id: string) => { setZone(id); setPart(null); setChosen(new Set()); setSaved(null) }, [])
  const its = useMemo(() => all.filter((p) => chosen.has(p.g)), [all, chosen]), done = useMemo(() => here.filter((p) => of.get(p.g)?.state === 'done'), [here, of]), half = useMemo(() => here.filter((p) => of.get(p.g)?.state === 'part'), [here, of])
  // It stands, and this version has it in another place or with another shape: green, it would say that it stands there.
  const otherwise = useMemo(() => new Map<string, BuiltChange>((ready?.built?.changed ?? []).flatMap((x) => (x.kind === 'moved' || x.kind === 'shape' ? [[x.el.g, x]] : []))), [ready]), unlike = useCallback((p: Piece): BuiltChange | undefined => { for (const g of p.ids) { const x = otherwise.get(g); if (x) return x } return undefined }, [otherwise]), apart = useMemo(() => [...done, ...half].filter(unlike), [done, half, unlike]), denied = useMemo(() => here.filter((p) => of.get(p.g)?.state === 'none'), [here, of])
  // What somebody wrote down in the viewer before there was a project.
  const [kept, setKept] = useState<Awaited<ReturnType<typeof progressKept>>>([])
  useEffect(() => { let on = true; void progressKept().then((k) => { if (on) setKept(k) }); return () => { on = false } }, [])
  const older = useMemo(() => (ready && kept.length ? olderFor(kept, all, of, today()) : null), [ready, kept, all, of])
  const blind = ready?.built?.blind.reduce((n, x) => n + (x.found ? 0 : x.n), 0) ?? 0, found = ready?.built?.blind.reduce((n, x) => n + (x.found ? x.n : 0), 0) ?? 0, over = Math.max(0, (its.length ? [its] : [done, half]).reduce((n, l) => Math.max(n, l.flatMap((p) => p.ids).length), 0) - MOST)
  const files = useFiles(project, d ? [d.id] : [])
  const scene = useMemo<ReviewScene | null>(() => {
    if (!d) return null
    const ids = (l: readonly Piece[]): string[] => l.flatMap((p) => p.ids).slice(0, MOST)
    const mine = (l: readonly Piece[]): Piece[] => l.filter((p) => !unlike(p)), a = mine(done), b = mine(half)
    const parts = its.length ? [{ d: d.id, ids: ids(its), color: '#0a857d' }] : [...(a.length ? [{ d: d.id, ids: ids(a), color: '#2f9e6e' }] : []), ...(b.length ? [{ d: d.id, ids: ids(b), color: '#c98a1b' }] : []), ...(apart.length ? [{ d: d.id, ids: ids(apart), color: '#c2413a' }] : []), ...(denied.length ? [{ d: d.id, ids: ids(denied), color: '#b7a58c' }] : [])] // theme-allow-color: painted in the 3D, not on the page
    return parts.length ? { key: `${d.id}|${its.length ? its.map((p) => p.g).join() : `all${done.length}/${half.length}/${apart.length}/${denied.length}`}`, parts, show: [d.id] } : null
  }, [d, its, done, half, apart, denied, unlike])

  const word: Record<BuiltState, string> = { done: t('Built'), part: t('Half done'), none: t('Not built') }
  const name = (c: string, n: number): string => noun(lang, [c], n)
  const pick = (l: readonly Piece[]): void => { setSaved(null); setChosen((s) => { const next = new Set(s), on = l.every((p) => next.has(p.g)); for (const p of l) if (on) next.delete(p.g); else next.add(p.g); return next }) }
  const say = async (state: BuiltState): Promise<void> => {
    if (!may || !d || !its.length || busy || early) return
    // Who says it is half of what is said: "built, says somebody" is worth nothing.
    if (!loadPerson()) { setAsks(true); setNameless(true); requestAnimationFrame(() => who.current?.focus()); return }
    setNameless(false); setBusy(true); setFailed(false)
    const before = (g: string): BuiltOne[] => { const o = of.get(g); return o?.state === state && o.since.day < day ? [o] : [] }, first = { its: its.flatMap((p) => p.ids.flatMap(before)), n: its.filter((p) => before(p.g).length).length, day }, after = (g: string): BuiltOne[] => { const o = of.get(g); return o?.state === state && o.since.day > day ? [o] : [] }, later = its.filter((p) => after(p.g).length), days = [...new Set(later.map((p) => of.get(p.g)!.since.day))]
    const id = await sayBuilt(project.id, loadPerson(), { state, ids: its.flatMap((p) => p.ids), d: d.id, s: streamOf(d), day }).catch(() => null)
    setBusy(false)
    if (id === null) { setFailed(true); return }
    setSaved({ text: `${word[state]}: ${many('{{n}} piece/{{n}} pieces', its.length, { n: fmtInt(its.length) })} · ${dayText(day, lang)}`, undo: [id], ...(first.n ? { first } : {}), ...(later.length ? { later: { its: later.flatMap((p) => p.ids.flatMap(after)), n: later.length, day: days.length === 1 ? days[0] : '' } } : {}) }); setChosen(new Set())
  }
  /** Said by mistake: what it was before counts again. */
  const drop = async (l: readonly BuiltOne[], text: string, before: string[] = [], now: readonly string[] = []): Promise<void> => {
    if (busy) return
    setBusy(true); setFailed(false)
    const id = await dropBuilt(project.id, loadPerson(), l).catch(() => null)
    setBusy(false)
    if (id === null) { setFailed(true); return }
    setSaved({ text, undo: [...before, id], ...(now.length ? { now, was: of } : {}) }); setChosen(new Set())
  }
  const bring = async (): Promise<void> => {
    if (!d || !older?.n || busy) return
    setBusy(true); setFailed(false)
    const n = older.n, id = await sayBuilt(project.id, loadPerson(), older.told.map((x) => ({ ...x, d: d.id, s: streamOf(d) }))).catch(() => null)
    setBusy(false)
    if (id === null) setFailed(true); else setSaved({ text: `${t('Brought')}: ${many('{{n}} piece/{{n}} pieces', n, { n: fmtInt(n) })}`, undo: [id] })
  }
  const undo = async (): Promise<void> => { let ok = !!saved?.undo.length; for (const id of [...(saved?.undo ?? [])].reverse()) ok = ok && await untellRows(project.id, id); if (ok) setSaved({ text: t('Undone'), undo: [] }); else setFailed(true) }
  // Asked once, and only of who has not said it yet: it does not go away while it is being written.
  const who = useRef<HTMLInputElement>(null), [asks, setAsks] = useState(() => !loadPerson()), [nameless, setNameless] = useState(false), early = day > today(), had = its.filter((p) => of.has(p.g)), told = (l: readonly Piece[]): BuiltOne[] => l.flatMap((p) => p.ids.flatMap((g) => of.get(g) ?? []))
  const box = (l: readonly Piece[], label: string) => {
    const n = l.filter((p) => chosen.has(p.g)).length
    return <label className="grid place-items-center w-[44px] h-[44px] sm:w-[32px] sm:h-[36px] shrink-0 cursor-pointer"><input type="checkbox" aria-label={label} checked={n > 0 && n === l.length} ref={(e) => { if (e) e.indeterminate = n > 0 && n < l.length }} onChange={() => pick(l)} className={`w-[17px] h-[17px] accent-[var(--accent)] ${ring}`} /></label>
  }
  const flip = (k: string): void => setOpen((s) => { const next = new Set(s); if (!next.delete(k)) next.add(k); return next })
  const row = (k: string, l: readonly Piece[], title: string, deep: boolean) => {
    const c = tallyOf(l, of)
    return (
      <div className={`flex items-center gap-1 ${deep ? 'pl-5' : ''}`}>
        {box(l, t('Choose {{x}}', { x: title }))}
        <button type="button" data-row={k} aria-expanded={open.has(k)} onClick={() => flip(k)} className={`flex-1 min-w-0 min-h-[44px] sm:min-h-[36px] grid grid-cols-[auto_minmax(0,1fr)_auto] sm:grid-cols-[auto_minmax(0,1fr)_120px_108px] items-center gap-2.5 rounded-[6px] text-left ${ring}`}>
          <ChevronRight aria-hidden size={15} className={`text-[var(--text-faint)] transition-transform ${open.has(k) ? 'rotate-90' : ''}`} />
          <span className={`[overflow-wrap:anywhere] ${deep ? 'text-[13.5px]' : 'text-[14.5px] font-medium'}`}>{title}</span>
          <Bar t={c} of={l.length} />
          <span className="text-right text-[13px] whitespace-nowrap tabular-nums text-[var(--text-dim)]">{t('{{n}} of {{all}}', { n: fmtInt(c.done), all: fmtInt(l.length) })}</span>
        </button>
      </div>
    )
  }

  // Taken back, something said before may count again: nobody finds that out later by chance.
  const again = saved?.now && saved.was !== of ? saved.now.flatMap((g) => of.get(g) ?? []) : null, counts = !again ? '' : !again.length ? t('Now nobody has said anything of it.') : saved!.now!.length === 1 ? t('Now this counts: {{text}}', { text: [word[again[0].state], dayText(again[0].since.day, lang), again[0].since.by].filter(Boolean).join(' · ') }) : many('In {{n}} piece something said before counts again./In {{n}} pieces something said before counts again.', again.length, { n: fmtInt(again.length) })
  // What the keyboard goes to is never under the bar.
  const bar = useRef<HTMLDivElement>(null), shut = !(its.length > 0 || saved || failed) || !ready
  useEffect(() => {
    const el = bar.current, root = document.documentElement; if (shut || !el) return
    const o = new ResizeObserver(() => { root.style.scrollPaddingBottom = `${el.offsetHeight + 8}px` }); o.observe(el)
    return () => { o.disconnect(); root.style.scrollPaddingBottom = '' }
  }, [shut]); useFocusLeft(bar, saved)
  const c = tallyOf(here, of), last = here.reduce<string>((a, p) => { const o = of.get(p.g); return o && o.day > a ? o.day : a }, '')
  return (
    <div data-testid="done-page" className="pb-24">
      <button type="button" onClick={() => openWorkspace(sitePath(project.id))} className={`mb-2 min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>← {t('Photos and plans')}</button>
      <Head help="built" title={t('What is built')} sub={project.name} />
      <LookOnly project={project.id} className="mb-4" />
      {models.length > 1 && <div className="mb-4"><Tabs label={t('Discipline')} tabs={models.map((x) => ({ id: x.id, label: [chainText(r, project, x), x.label].filter(Boolean).join(' · ') }))} value={d!.id} onChange={(id) => { setAt(id); setPart(null); setChosen(new Set()); setSaved(null) }} /></div>}
      {!d ? <Empty title={t('Drop a model first')} body={t('Then you choose its pieces and say which ones are built.')} action={<NewVersion into={project.id} />} />
        : !m || m.d.id !== d.id ? <Skeleton rows={5} />
          : 'why' in m ? <Banner tone="warn" title={m.why === 'blocked' ? t('What is built could not be read in this browser.') : t('The model of this version is not in this browser.')}>{m.why === 'blocked' ? t('Nothing is lost: reload the page.') : t('Drop its file again to see its pieces.')}</Banner>
            : <>
              {hit > 0 && <Banner tone="warn" title={many('{{n}} piece that is already on site has changed in this version/{{n}} pieces that are already on site have changed in this version', hit, { n: fmtInt(hit) })} action={<Primary onClick={() => openWorkspace(`round/${project.id}/${d.id}/review`)}>{t('Look at it')}</Primary>} />}
              {!!ready?.built?.whole && <Banner tone="warn" title={many('The whole model has moved {{d}} since {{n}} piece was begun/The whole model has moved {{d}} since {{n}} pieces were begun', ready.built.whole.n, { n: fmtInt(ready.built.whole.n), d: distance(Math.round(ready.built.whole.by * 100) / 100, lang) })}>{t('What stands on the site did not move. Ask which of the two is right before you go on building.')}</Banner>}
              {found > 0 && <p data-testid="done-found" className="mb-4 max-w-[72ch] text-[13px] text-[var(--text-dim)]">{many('{{n}} piece was said on a version that was deleted. Which one it is here is known, and not if it has changed./{{n}} pieces were said on a version that was deleted. Which ones they are here is known, and not if they have changed.', found, { n: fmtInt(found) })}</p>}
              {blind > 0 && <Banner tone="warn" title={many('{{n}} piece that somebody spoke of is not counted here/{{n}} pieces that somebody spoke of are not counted here', blind, { n: fmtInt(blind) })}>{ready?.built?.blind.every((x) => x.found || x.why === 'no-file') ? t('The version they were built with is not in this browser. Drop its file again and they come back.') : ready?.built?.blind.every((x) => x.found || x.why === 'version-gone') ? t('The version they were built with is no longer in the project. Choose those pieces here again and say it.') : t('The version they were built with could not be compared with this one. What was said is still kept.')}</Banner>}
              {may && !!older?.n && <Banner tone="info" title={many('In the viewer it was written down how far {{n}} of these pieces is/In the viewer it was written down how far {{n}} of these pieces are', older.n, { n: fmtInt(older.n) })} action={<Quiet disabled={busy} onClick={() => void bring()}>{t('Bring it here')}</Quiet>} />}
              {snap?.s && <ZonePick project={project} d={d} snap={snap.s} floors={m.floors} value={zone} onValue={toZone} onZone={setPart} />}
              {finding ? <Skeleton rows={4} /> : <p className="mb-4 text-[14px]"><strong className="text-[22px] font-semibold tabular-nums">{t('{{n}} of {{all}}', { n: fmtInt(c.done), all: fmtInt(here.length) })}</strong> {t('pieces built')}{last && <span className="text-[var(--text-dim)]"> · {t('last word: {{day}}', { day: dayText(last, lang) })}</span>}</p>}
              {zone && part && part.blind > 0 && <p className="-mt-2 mb-4 text-[13px] text-[var(--text-dim)]">{many('{{n}} piece of that floor has no place in the model, and it is not counted here./{{n}} pieces of that floor have no place in the model, and they are not counted here.', part.blind, { n: fmtInt(part.blind) })}</p>}
              <div hidden={finding} className={`${finding ? '' : 'grid'} gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start`}>
                <div>
                  {zone && part && !here.length && <p className="py-3 text-[14px] text-[var(--text-dim)]">{t('No piece of this model has its middle in that zone.')}</p>}
                  <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                    {seen.map((f, k) => { const fk = `${k}`; return (
                      <li key={fk} data-testid="done-floor">
                        {row(fk, f.pieces, f.name || t('Without a storey'), false)}
                        {open.has(fk) && f.kinds.map((x) => { const kk = `${fk}|${x.c}`, n = shown[kk] ?? PAGE; return (
                          <div key={kk}>
                            {row(kk, x.pieces, name(x.c, 2), true)}
                            {open.has(kk) && <ul className="pl-10 max-[300px]:pl-1">
                              {x.pieces.slice(0, n).map((p) => { const o = of.get(p.g), s = o?.state ?? 'unsaid'; return (
                                <li key={p.g} className="flex flex-wrap items-center gap-x-1 text-[13px]">
                                  {box([p], shortName(p.n) || name(p.c, 1))}
                                  <span className="flex-1 min-w-[min(110px,60%)] [overflow-wrap:anywhere]"><What of={{ kind: 'element', project, delivery: d, el: { g: p.g, n: p.n, c: p.c, ...(f.name ? { storey: f.name } : {}) } }}>{shortName(p.n) || name(p.c, 1)}</What></span>
                                  <span className="text-[12.5px] text-[var(--text-dim)] whitespace-nowrap"><span aria-hidden style={{ color: s === 'unsaid' ? undefined : LOOK[s].fill }}>{LOOK[s].mark} </span>{s === 'unsaid' ? <span className="sr-only">{t('Nobody has said')}</span> : `${word[s]} · ${dayText(o!.since.day, lang)}`}</span>
                                  {s !== 'unsaid' && s !== 'none' && unlike(p) && <span data-testid="done-unlike" className="w-full pl-[44px] sm:pl-[32px] pb-1.5 text-[12.5px] text-[var(--danger)]">{builtText(unlike(p)!, w)}</span>}
                                </li>
                              ) })}
                              {x.pieces.length > n && <li><button type="button" onClick={() => setShown((v) => ({ ...v, [kk]: n + PAGE * 5 }))} className={`min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{t('Show more ({{n}})', { n: fmtInt(x.pieces.length - n) })}</button></li>}
                            </ul>}
                          </div>
                        ) })}
                      </li>
                    ) })}
                  </ul>
                  {!zone && !!ready?.built?.away?.length && <p data-testid="done-away" className="mt-3 text-[14px]">{many('{{n}} built piece is not in this version, and it is not in the count: {{names}}./{{n}} built pieces are not in this version, and they are not in the count: {{names}}.', ready.built.away.length, { n: fmtInt(ready.built.away.length), names: listText(lang, [...ready.built.away.slice(0, 5).map((p) => shortName(p.n) || name(p.c, 1)), ...(ready.built.away.length > 5 ? ['…'] : [])]) })}</p>}
                  {!!ready?.built?.lost.length && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{many('{{n}} piece that somebody spoke of cannot be recognised in this version./{{n}} pieces that somebody spoke of cannot be recognised in this version.', ready.built.lost.length, { n: fmtInt(ready.built.lost.length) })}{!!ready.built.names?.length && ` ${t('They were called: {{names}}.', { names: listText(lang, [...ready.built.names.slice(0, 5).map(shortName), ...(ready.built.names.length > 5 ? ['…'] : [])]) })}`}</p>}
                  {!!ready?.built?.data.length && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{many('In {{n}} built piece only its data has changed: it is still in its place./In {{n}} built pieces only their data has changed: they are still in their place.', ready.built.data.length, { n: fmtInt(ready.built.data.length) })}</p>}
                </div>
                <div className="order-first lg:order-none lg:sticky lg:top-4 h-[34dvh] lg:h-[62dvh] flex flex-col">
                  {scene ? <Suspense fallback={<div className="flex-1 rounded-[10px] bg-[var(--surface-2)]" aria-busy="true" />}><ReviewViewer className="flex-1" scene={scene} next={null} files={files} name={() => d.fileName} /></Suspense>
                    : <div className="flex-1 grid place-items-center rounded-[10px] border border-dashed border-[var(--border)] px-6 text-center text-[13.5px] text-[var(--text-dim)]">{t('Choose a storey, a kind or a piece, and you see it here.')}</div>}
                  {scene && !its.length && apart.length > 0 && <p data-testid="done-red" className="mt-1.5 text-[13px]"><span aria-hidden className="mr-1.5 inline-block w-[10px] h-[10px] rounded-[2px] align-baseline" style={{ background: '#c2413a' }} />{many('In red, {{n}} built piece that this version has in another way: the 3D shows it as in the plans, and not as it stands./In red, {{n}} built pieces that this version has in another way: the 3D shows them as in the plans, and not as they stand.', apart.length, { n: fmtInt(apart.length) })}</p>} {/* theme-allow-color: the one of the 3D */}
                  {scene && !its.length && denied.length > 0 && <p data-testid="done-denied" className="mt-1.5 text-[13px]"><span aria-hidden className="mr-1.5 inline-block w-[10px] h-[10px] rounded-[2px] align-baseline" style={{ background: '#b7a58c' }} />{many('In brown, {{n}} piece that somebody says is not built./In brown, {{n}} pieces that somebody says are not built.', denied.length, { n: fmtInt(denied.length) })}</p>} {/* theme-allow-color: the one of the 3D */}
                  {scene && over > 0 && <p className="mt-1.5 text-[12.5px] text-[var(--text-dim)]">{t('The 3D paints {{n}} of them; the numbers count them all.', { n: fmtInt(MOST) })}</p>}
                </div>
              </div>
            </>}
      {(its.length > 0 || saved || failed) && ready && (
        <div ref={bar} tabIndex={-1} role="region" aria-label={t('What is built')} className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 max-h-[55dvh] overflow-y-auto">
          <div className="mx-auto max-w-[1080px] flex flex-wrap items-end gap-x-4 gap-y-2" aria-live="polite">
            {failed && <p role="alert" className="w-full text-[13px] text-[var(--danger)]">{t('It was not saved. Try again.')}</p>}
            {nameless && its.length > 0 && <p role="alert" className="w-full text-[13px] text-[var(--danger)]">{t('Write your name first: what is built is always said by somebody.')}</p>}
            {early && its.length > 0 && <p role="alert" className="w-full text-[13px] text-[var(--danger)]">{t('That day has not come yet.')}</p>}
            {its.length > 0 ? <>
              <p className="text-[14px] font-medium tabular-nums self-center">{many('{{n}} piece chosen/{{n}} pieces chosen', its.length, { n: fmtInt(its.length) })}</p>
              {may && <>{!asks && loadPerson() && <p data-testid="done-signs" className="text-[13px] text-[var(--text-dim)] self-center">{t('Said by {{who}}', { who: loadPerson() })} <button type="button" onClick={() => { setAsks(true); requestAnimationFrame(() => who.current?.select()) }} className={`min-h-[44px] sm:min-h-[34px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{t('It is somebody else')}</button></p>}
              {asks && <Field label={t('Your name')} className="w-[160px]"><input ref={who} data-testid="done-who" maxLength={120} autoComplete="name" defaultValue={loadPerson()} aria-invalid={nameless} onChange={(e) => { if (e.target.value.trim()) savePerson(e.target.value.trim()) }} className={inputClass} /></Field>}
              <Field label={t('On what day')} className="w-[160px]"><input type="date" value={day} max={today()} aria-invalid={early} onChange={(e) => setDay(e.target.value || today())} className={inputClass} /></Field>
              {day !== today() && <button type="button" onClick={() => setDay(today())} className={`-ml-2 min-h-[44px] sm:min-h-[34px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{t('Today')}</button>}
              <Primary disabled={busy || early} onClick={() => void say('done')}>{t('Built')}</Primary>
              <Quiet disabled={busy || early} onClick={() => void say('part')}>{t('Half done')}</Quiet>
              <Quiet disabled={busy || early} onClick={() => void say('none')}>{t('Not built')}</Quiet>
              {had.length > 0 && <button type="button" disabled={busy} data-testid="done-drop" onClick={() => void drop(told(had), `${t('What was said does not count any more')}: ${many('{{n}} piece/{{n}} pieces', had.length, { n: fmtInt(had.length) })}`, [], had.map((p) => p.g))} className={`min-h-[44px] sm:min-h-[34px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{many('Take back what was said of {{n}} piece/Take back what was said of {{n}} pieces', had.length, { n: fmtInt(had.length) })}</button>}
              </>}<button type="button" onClick={() => setChosen(new Set())} className={`ml-auto min-h-[44px] sm:min-h-[34px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`}>{t('Choose nothing')}</button>
            </> : saved && <><p className="text-[14px] self-center">{saved.text}{counts && `. ${counts}`}</p>{saved.later && <p className="text-[13px] text-[var(--text-dim)] self-center">{saved.later.day ? t('It was also written down on {{day}}.', { day: dayText(saved.later.day, lang) }) : t('It was also written down on later days.')} <button type="button" disabled={busy} onClick={() => void drop(saved.later!.its, saved.text, saved.undo)} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{t('That was a mistake: take it away')}</button></p>}{saved.first && <p className="text-[13px] text-[var(--text-dim)] self-center">{many('{{n}} was already like this before, and the first day counts./{{n}} were already like this before, and the first day counts.', saved.first.n, { n: fmtInt(saved.first.n) })} <button type="button" disabled={busy} onClick={() => void drop(saved.first!.its, saved.text, saved.undo)} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{t('Count from {{day}}', { day: dayText(saved.first.day, lang) })}</button></p>}{saved.undo.length > 0 && <Quiet onClick={() => void undo()}>{t('Undo')}</Quiet>}<button type="button" onClick={() => setSaved(null)} className={`ml-auto min-h-[44px] sm:min-h-[34px] text-[13px] text-[var(--text-dim)] rounded-[6px] ${ring}`}>{t('Close')}</button></>}
          </div>
        </div>
      )}
    </div>
  )
}
