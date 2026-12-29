// The 3D, the bar under it, and what is said of the day in sight. Three places and
// no more: what is seen (left), the bar (below), and what was pressed (right); of
// the left one and the right one, only one at a time (docs/JOB_IN_TIME.md).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Eye, Pause, Play } from 'lucide-react'
import type { Change, Stood } from '../../../../lib/build/scene'
import { isGisEnabled } from '../../../../lib/geo/gis-flag'
import { isPointCloudEnabled } from '../../../../lib/pointcloud/pc-flag'
import { todayDay, type Day } from '../../../../lib/workspace/build/days'
import { drawnOf, isMoving, packedJob, partOf, type Job } from '../../../../lib/workspace/build/join'
import type { Build } from '../../../../lib/workspace/build/pieces'
import { between, countsOf, DONE, GOING, GONE, NOT_YET, stateOf, Sweep, TAKING, weeksOf, type Week } from '../../../../lib/workspace/build/state'
import type { Shown } from '../../../../lib/workspace/build/said'
import type { CdeFile } from '../../../../lib/workspace/cde/model'
import type { About as AboutWhat } from '../../../../lib/workspace/what/about'
import { useAbout } from '../../groups/About'
import More from '../../clean/More'
import Track, { part } from '../../kit/Track'
import { MenuItem } from '../../Pop'
import { fmtInt, Primary } from '../../ui'
import Bar from './Bar'
import BuildViewer, { type BuildViewerHandle, type Standing } from './BuildViewer'
import { sayBasis, sayCount } from './basis'
import { modelLanes } from './jobLanes'
import { addedSources, type Lane, type Mark as LaneMark } from './lanes'
import PlanPane, { type PlanPin } from './PlanPane'
import TwinPane, { PaneName } from './TwinPane'
import { longDay, nameOf, weekDay } from './say'
import Seen, { type What } from './SeenPanel'
import { useBarSeen, type View } from './seen'
import Side, { SideBox, type Open as OpenPart, type OpenThere } from './Side'
import ThereSide from './ThereSide'
import ThereStrip from './ThereStrip'
import type { ScanAsk } from './ScanSaysLine'
import { useFloors, useGround, useScan3d, useSomewhere } from './useLayers'
import { kindName, spotOf, useThere } from './useThere'
import { useB } from './strings'
import Moved from './Moved'
import { Mark, UNDATED } from './swatch'
import type { UseJob } from './useJob'
import { RATES, useRun } from './useRun'
import { useTake } from './useTake'
import { useTheirsHere } from './useTheirsHere'
import { inksOf, type Versus } from './versus'

export type Placed = NonNullable<ReturnType<typeof import('./useJob').useSeats>>
type Open = OpenPart | OpenThere
/** From the floor to where a photo is taken. */
const EYE_M = 1.5
const NONE: Build = { pieces: [], bare: [], used: [], other: [], dayless: [], first: 0, last: 0, tasks: 0, idle: 0, inward: false }
const VIEWS: readonly View[] = ['3d', 'plan', 'both']

const small = 'text-[13px] text-[var(--text-dim)]', press = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export interface StageProps {
  j: UseJob; job: Job; files: Readonly<Record<string, CdeFile | null | undefined>>; placed: Placed | null; versus: Versus | null
  about: (t: number) => AboutWhat
  /** The day that the address asks for. */ asked: Day | null; onDay: (d: Day) => void
  /** May look at this project and not change it. */
  looks: boolean
  project: string; projectId: string
  /** The rest of "More", that is of the page. */ menu: (close: () => void) => React.ReactNode
  onAlone: () => void
  blobOf: (delivery: string) => Promise<Blob | null>
  /** What the plan of the page is called, beside another one. */ planName: string
}
export default function Stage({ j, job, files, placed, versus, about, asked, onDay, project, projectId, menu, onAlone, planName, blobOf, looks }: StageProps) {
  const w = useB(), { t, many, lang } = w, { f, parts } = job, shown = useMemo<Shown>(() => job.shown ?? { build: NONE, from: 'file', label: '', away: 0 }, [job.shown]), basis = job.shown ? sayBasis(w, shown) : '', { build, names: steps } = shown, { pieces } = build, viewer = useRef<BuildViewerHandle>(null), several = j.rows.length > 1
  // One day more than the last: the only one when all of it stands.
  const names = useMemo(() => steps && [...steps, t('All of it')], [steps, t]), first = steps ? 0 : versus ? Math.min(job.first, versus.there.first) : job.first, last = steps ? steps.length : (versus ? Math.max(job.last, versus.there.last) : job.last) + 1
  const weeks = useMemo<Week[]>(() => { if (!steps) return weeksOf(build); const n = new Array<number>(steps.length).fill(0); for (const p of pieces) n[p.b0]++; return n.map((going, at) => ({ at, going })) }, [build, steps, pieces]), others = useMemo(() => (versus && !steps ? weeksOf(versus.there) : undefined), [versus, steps])
  const today = useMemo(() => (steps ? null : todayDay()), [steps]), bar = useBarSeen(projectId), { kept, save } = bar, [open, setOpenNow] = useState<Open | null>(null), [left, setLeft] = useState(false)
  // Never two over the 3D: what is pressed closes what is seen, and the other way.
  const setOpen = useCallback((o: Open | null | ((was: Open | null) => Open | null)): void => { setLeft(false); setOpenNow(o) }, [])
  const run = useRun({ first, last, steps: !!steps, rate: kept.rate, onRate: useCallback((rate: number) => save({ rate }), [save]), onEscape: () => { setOpen(null) }, begin: () => (asked !== null && asked >= first && asked <= last ? asked : today !== null && today >= first && today <= last ? today : steps ? Math.floor(steps.length / 2) : Math.min(last, weeks.length ? weeks.reduce((a, b) => (b.going > a.going ? b : a), weeks[0]).at + 3 : first)) })
  const { at, by, playing } = run, [stood, setStood] = useState<Readonly<Record<string, Stood>>>({}), [trouble, setTrouble] = useState<Readonly<Record<string, 'missing' | 'failed'>>>({}), [filming, setFilming] = useState(false), [besides, setBesides] = useState(false), ready = Object.keys(stood).length > 0
  const what = kept.what ?? {}, ghost = what.missing ?? false, bare = what.undated ?? true, sees = (id: string): boolean => what[id] ?? true, see = (id: string) => (on: boolean): void => save({ what: { ...what, [id]: on } })

  // The things that have something to see, always in the same order: another plan is only other days for them.
  const drawn = useMemo(() => drawnOf(job), [job.f]), { order } = drawn, place = useMemo(() => new Map(order.map((t0, i) => [t0, i])), [order]), pieceAt = useMemo(() => new Map(pieces.map((p, i) => [p.t, i])), [pieces]) // eslint-disable-line react-hooks/exhaustive-deps -- its things only change with its files
  const models = useMemo(() => parts.map((p, i): Standing => ({ delivery: p.delivery, name: p.name, file: files[p.delivery], ids: drawn.rows[i].ids, at: drawn.rows[i].at, placing: placed ? placed.moves.get(p.stream) ?? null : undefined })), [parts, files, drawn, placed])
  const days = useMemo(() => packedJob(job, drawn, first), [job, drawn, first]), twin = !!versus && !versus.older && besides && !steps && !versus.job.shown?.names, twinDays = useMemo(() => (twin ? packedJob(versus!.job, drawn, first) : null), [twin, versus, drawn, first]), chosen = useMemo(() => (open?.kind === 'piece' ? [open.t] : open?.lit ?? []), [open])
  const paint = useMemo(() => inksOf(order.length, place, build, twin ? null : versus, chosen), [order, place, build, versus, twin, chosen])
  const now = useRef<Change & { days: Float32Array }>({ days }); now.current = { days, day: at - first, paint, ghost, bare }
  useEffect(() => { viewer.current?.change({ day: at - first }) }, [at, first])
  useEffect(() => { viewer.current?.change({ days, day: now.current.day }) }, [days])
  useEffect(() => { viewer.current?.change({ paint, ghost, bare }) }, [paint, ghost, bare])
  useEffect(() => { const id = setTimeout(() => onDay(at), 350); return () => clearTimeout(id) }, [at, onDay])
  // Other models in sight: the whole of them, unless somebody has gone near something.
  const sight = parts.filter((p) => p.seen).map((p) => p.stream).join(), was = useRef(sight)
  useEffect(() => { if (was.current === sight) return; was.current = sight; viewer.current?.change({ frame: 'kept' }) }, [sight])

  const sweep = useMemo(() => new Sweep(pieces), [pieces]), counts = useMemo(() => { sweep.to(at); return countsOf(sweep.states) }, [sweep, at])
  const thereSweep = useMemo(() => (twin ? new Sweep(versus!.there.pieces) : null), [twin, versus]), thereDone = useMemo(() => { if (!thereSweep) return 0; thereSweep.to(at); return countsOf(thereSweep.states).done }, [thereSweep, at])
  const pressed3d = useRef(false)
  const pick = useCallback((n: number | null): void => { pressed3d.current = true; setOpen((o) => (n === null ? (o?.kind === 'piece' ? null : o) : { kind: 'piece', t: order[n], back: o?.kind === 'piece' ? o.back : o && o.kind !== 'there' ? o : undefined })) }, [order, setOpen])
  // What is chosen is seen: a list goes to it; what was pressed in the 3D only moves when the panel would leave it out.
  useEffect(() => {
    const l = chosen.flatMap((x) => place.get(x) ?? []); if (!l.length) return
    const hidden = pressed3d.current; pressed3d.current = false
    const id = setTimeout(() => viewer.current?.change({ look: { pieces: l, hidden } }), 120); return () => clearTimeout(id)
  }, [chosen, place])

  // ── What others put on the bar (./lanes) ──────────────────────────────────────
  const byGuid = useMemo(() => { const m = new Map<string, number[]>(); f.things.forEach((x, i) => { const l = m.get(x.g); if (l) l.push(i); else m.set(x.g, [i]) }); return m }, [f])
  const find = useCallback((model: string, guid: string): number => byGuid.get(guid)?.find((i) => { if (!model) return true; const p = partOf(parts, i); return p.stream === model || p.delivery === model }) ?? -1, [byGuid, parts])
  const ask = useCallback<BuildViewerHandle['ask']>((type, body, transfer) => viewer.current?.ask(type, body, transfer) ?? Promise.resolve({ ok: false }), [])
  const theirs = useTheirsHere({ looks, job, build, projectId, day: at, first, last, go: by, look: (t0) => setOpen({ kind: 'piece', t: t0 }), take: () => setOpen(null), find, ask })
  // The first thing that is put on the days opens the bar: closed, nobody would see where it went. From then on, as each one leaves it.
  const some = theirs.lanes.length > 0; useEffect(() => { if (some && kept.open === undefined) save({ open: true }) }, [some, kept.open, save])
  const openThere = useCallback((id: string, d: Day | null): void => { if (d !== null && !steps) { run.play(false); by(d) } setOpen({ kind: 'there', id }) }, [steps, run.play, by, setOpen]), there = useThere(projectId, steps ? todayDay() : at, openThere)
  const week = useCallback((monday: Day, of?: string): void => { run.play(false); setOpen({ kind: 'week', from: monday, to: steps ? monday : monday + 6, ...(of ? { of } : {}) }) }, [steps, setOpen, run.play])
  const mine = useMemo(() => { const l = modelLanes(job, (stream, monday) => week(monday, stream)), at = (x: Lane): number => j.rows.findIndex((r) => `model:${r.stream}` === x.id); return l.sort((a, b) => at(a) - at(b)) }, [job, week, j.rows])
  const all = useMemo(() => [...mine, ...(steps ? [] : there?.lanes ?? []), ...theirs.lanes], [mine, steps, there?.lanes, theirs.lanes]), off = Object.keys(what).filter((k) => what[k] === false).join(), lanes = useMemo(() => bar.sorted(all.filter((l) => l.kind === 'model' || !off.split(',').includes(l.kind))), [all, off, bar.sorted]), many2 = useCallback((l: Lane, m: readonly LaneMark[]): void => { setOpen({ kind: 'marks', title: l.label, marks: m }) }, [setOpen])
  // The photos of the last visit that is not after the day, where they were taken.
  const visit = there?.on.photo.now?.day, shots = useMemo(() => (there && visit !== undefined ? [...there.of.photo.list, ...there.of.panorama.list].filter((x) => x.day === visit).flatMap((x) => { const s = spotOf(x.p); return s ? [{ x, s }] : [] }).slice(0, 80) : []), [there?.of, visit]), floors = useFloors([...new Set(shots.map((q) => q.s.d))].join()) // eslint-disable-line react-hooks/exhaustive-deps
  const photoPins = useMemo(() => (off.split(',').includes('photos') ? [] : shots.flatMap(({ x, s }) => { const z = floors.get(`${s.d}|${s.storey}`); return z === undefined ? [] : [{ id: `there:${x.p.id}`, ifc: [s.x, s.y, z + EYE_M] as [number, number, number], tone: 'mine' as const, label: `${kindName(w, 'photo')}. ${x.p.name}`, press: () => openThere(x.p.id, null) }] })), [shots, floors, off, w, openThere])
  const pins = useMemo((): PlanPin[] => [...photoPins.map(({ press: _, ...q }) => q), ...theirs.pins.flatMap((q): PlanPin[] => { if (off.split(',').includes(q.kind ?? 'issues')) return []; if (Array.isArray(q.at)) return [{ id: q.id, ifc: q.at, tone: q.tone, label: q.label }]; const i = find(q.at.model, q.at.guid), k = i < 0 ? undefined : place.get(i); return k === undefined ? [] : [{ id: q.id, piece: k, tone: q.tone, label: q.label }] })], [photoPins, theirs.pins, find, place, off])
  useEffect(() => { if (ready) viewer.current?.change({ pins }) }, [pins, ready])
  const pressPin = useCallback((ids: string[]): void => { const l = ids.flatMap((id): Array<{ id: string; tone: LaneMark['tone']; label: string; onPress: () => void }> => { const p = photoPins.find((q) => q.id === id), o = theirs.pins.find((q) => q.id === id); return p ? [{ ...p, onPress: p.press }] : o ? [o] : [] }); if (l.length === 1) l[0].onPress(); else if (l.length) setOpen({ kind: 'marks', title: '', marks: l.map((q) => ({ id: q.id, day: '', tone: q.tone, label: q.label, onPress: q.onPress })) }) }, [photoPins, theirs.pins, setOpen])
  const barOpen = useMemo(() => (bar.open && lanes.length ? { lanes, folded: bar.folded, all: t('All together'), onFold: bar.fold, onOrder: bar.order, onMany: many2 } : undefined), [bar.open, bar.folded, bar.fold, bar.order, lanes, many2, t])
  // Only one of the two is seen: what is pressed last.
  const closeTheirs = useRef(theirs.side); closeTheirs.current = theirs.side
  useEffect(() => { if (open || left) closeTheirs.current?.close() }, [open, left])
  // The panel takes room from the 3D.
  const view = kept.view ?? '3d', beside = `${!!open}${left}${!!theirs.side}${!!theirs.rest}${view}${twin}`
  useEffect(() => { const id = setTimeout(() => viewer.current?.change({ frame: 'kept' }), 150); return () => clearTimeout(id) }, [beside])

  const undated = useMemo(() => [...new Set([...build.dayless, ...build.used, ...build.other, ...build.bare])], [build]), stateNames = { [DONE]: t('Finished'), [GOING]: t('Being built'), [NOT_YET]: t('Not yet'), [TAKING]: t('Being taken down'), [GONE]: t('Taken down') } as Record<number, string>
  const chip = (s: number, n: number, name = stateNames[s], kind: Open = { kind: 'state', s }): React.ReactNode => <button key={s} type="button" disabled={!n} aria-pressed={open?.kind === kind.kind && (open.kind !== 'state' || open.s === s)} onClick={() => setOpen(kind)} className={`group inline-flex items-center gap-2 min-h-[44px] sm:min-h-[28px] rounded-[6px] text-[13px] disabled:opacity-45 aria-pressed:font-medium ${press}`}><Mark s={s} />{name} <span className="tabular-nums font-medium underline decoration-[var(--border-strong,var(--border))] underline-offset-4 group-enabled:group-hover:decoration-current">{fmtInt(n)}</span></button>
  const inWeek = useMemo(() => { if (open?.kind !== 'week') return null; const b = between(build, open.from, open.to), { of } = open, only = (l: number[]): number[] => (of ? l.filter((i) => partOf(parts, pieces[i].t).stream === of) : l); return { begins: only(b.begins), ends: only(b.ends), down: only(b.down) } }, [open, build, parts, pieces])
  // The numbers are of what moves in sight, and it is said.
  const movers = useMemo(() => new Set(parts.filter(isMoving).map((p) => p.stream)), [parts]), { text: moverText } = useAbout({ projectId, models: j.rows, value: movers }), { text: seenText } = useAbout({ projectId, models: j.rows, value: j.seen })
  const take = useTake({ f, shown, names, first, last, day: at, project, about: several ? moverText : '', ask, onStart: () => { run.play(false); setFilming(true) }, onEnd: () => { setFilming(false); viewer.current?.change(now.current) } })
  const kinds = useMemo(() => { const has = new Set([...theirs.lanes.map((l) => l.kind), ...theirs.pins.map((q) => q.kind ?? 'issues')]), own: Array<[string, string]> = [['issues', t('Issues')], ['notes', t('Notes and tasks')]]; return [...own.filter(([k]) => has.has(k)), ...addedSources().filter((s) => has.has(s.kind)).map((s) => [s.kind, s.name(lang)] as [string, string])] }, [theirs.lanes, theirs.pins, t, lang])
  const scan3d = useScan3d(projectId, ask, ready, what.scan3d ? there?.on.scan.now?.p ?? null : null), somewhere = useSomewhere(parts.map((x) => x.delivery).join()), ground = useGround(ask, Object.keys(stood).length, useCallback(() => viewer.current?.unmoved() ?? [], []), (what.map ?? false) && somewhere && isGisEnabled(), () => see('map')(false))
  const scan = useMemo((): ScanAsk => ({
    projectId, basis, fileOf: blobOf,
    stands: (g, d) => { const i = pieceAt.get(find('', g)); if (i === undefined || steps) return null; const x = stateOf(pieces[i], d); return x === DONE ? true : x === NOT_YET ? false : null },
    show: (title, guids) => { const l = guids.map((g) => find('', g)).filter((i) => i >= 0); setOpen({ kind: 'marks', title, lit: l, marks: l.map((t0) => ({ id: String(t0), day: '', tone: 'plain' as const, label: nameOf(f, t0, lang), onPress: () => setOpen({ kind: 'piece', t: t0 }) })) }) },
  }), [projectId, basis, blobOf, pieceAt, find, steps, pieces, setOpen, f, lang])
  const layers: What[] = [...(isPointCloudEnabled() && there?.of.scan.list.length ? [{ id: 'scan3d', name: t('The scan of the day'), on: what.scan3d ?? false, set: see('scan3d'), why: scan3d || undefined }] : []), ...(isGisEnabled() && somewhere ? [{ id: 'map', name: t('The map under it'), on: what.map ?? false, set: see('map'), why: ground || undefined }] : []), ...(there?.lanes.some((l) => l.kind === 'photos') ? [{ id: 'photos', name: t('Photos and videos'), on: sees('photos'), set: see('photos') }] : [])]
  const ticks: What[] = [...layers, ...kinds.map(([id, name]) => ({ id, name, on: sees(id), set: see(id) })), { id: 'missing', name: t('See what is missing'), on: ghost, set: see('missing') }, ...(undated.length ? [{ id: 'undated', name: t('The ones without a date'), on: bare, set: see('undated') }] : [])]
  // The storey of most pieces: where the plan is cut the first time.
  const usual = useMemo(() => { const n = new Map<string, number>(); for (const x of f.things) if (x.shape && x.at) n.set(x.at, (n.get(x.at) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '' }, [f])
  const boxes = Object.values(stood).reduce((n, s) => n + s.boxes, 0), alone = view === 'plan' && !twin, sheet = 'h-[40vh] min-h-[250px] sm:h-full sm:min-w-0 sm:flex-1'
  return (
    <section aria-label={t('How it gets built')} className="[--build-going:#00a19b] [--build-taking:#d9541e] [--build-later:#d9541e] [--build-earlier:#2f6fd0]">{/* theme-allow-color: the colours of the 3D */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button type="button" data-testid="build-see" aria-expanded={left} onClick={() => { setOpenNow(null); setLeft((x) => !x) }} className={`inline-flex items-center gap-2 max-w-full min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-[8px] border border-[var(--border)] text-left text-[13px] hover:bg-[var(--surface-2)] aria-expanded:bg-[var(--surface-2)] ${press}`}><Eye aria-hidden size={15} className="shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{t('What is seen')}{several && <span className="text-[var(--text-dim)]"> · {seenText}</span>}</span></button>
        <p role="status" className="min-w-0 flex-1 px-1 text-[13px] text-[var(--text-dim)]">{ground}</p>
        {ready && !twin && <Track role="group" aria-label={t('How it is seen')}>{VIEWS.map((v) => <button key={v} type="button" data-on={view === v} aria-pressed={view === v} onClick={() => save({ view: v })} className={part(view === v)}>{v === '3d' ? t('3D') : v === 'plan' ? t('Plan') : t('Both')}</button>)}</Track>}
        <More width={290}>{(close) => <>
          {menu(close)}
          {!steps && theirs.menu?.(close)}
          {ready && take.lines(close)}
          {!steps && <div className="mt-1 pt-1 border-t border-[var(--hair,var(--border))]">{RATES.map((r) => <MenuItem key={r} checked={run.rate === r} onClick={() => { close(); run.setRate(r) }}>{r === 1 ? t('1 day per second') : r === 7 ? t('1 week per second') : t('1 month per second')}</MenuItem>)}</div>}
        </>}</More>
      </div>
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        {versus && <Moved v={versus} open={open?.kind === 'there' ? null : open} onOpen={setOpen} onClose={onAlone} beside={twin} onBeside={versus.older || steps ? undefined : setBesides} />}
        <div className="relative sm:flex" style={{ '--stage': `${(bar.open && lanes.length ? 540 : 390) + (versus ? 78 : 0)}px` } as React.CSSProperties}>
          <div className="relative min-w-0 flex-1 sm:flex sm:h-[clamp(260px,calc(100vh-var(--stage)),680px)]">
          {filming && <div aria-hidden className="absolute inset-0 z-10 bg-[var(--surface)] opacity-60" />}
          {left && <Seen projectId={projectId} looks={looks} j={j} odd={placed?.odd ?? new Map()} trouble={trouble} what={ticks} onClose={() => setLeft(false)} />}
          <div className="relative min-w-0 flex-1 sm:flex">
            <BuildViewer ref={viewer} models={models} now={() => now.current} onPick={pick} onPin={pressPin} onStood={(d, s) => setStood((x) => ({ ...x, [d]: s }))} onTrouble={(d, why) => setTrouble((x) => ({ ...x, [d]: why }))} className={sheet} />
            {twin && ready && <><PaneName name={planName} sub={sayCount(w, shown, counts.done, pieces.length)} /><TwinPane viewer={viewer} days={twinDays!} turn={`${Object.keys(stood).length}|${sight}`} label={versus!.name} sub={sayCount(w, versus!.job.shown!, thereDone, versus!.there.pieces.length)} /></>}
            {ready && !twin && view !== '3d' && <PlanPane viewer={viewer} turn={`${Object.keys(stood).length}|${sight}`} alone={alone} floor={kept.floor} onFloor={(floor) => save({ floor })} usual={usual} pins={pins} onPick={pick} onPin={pressPin} />}
          </div>
          {open?.kind === 'there' && there && <SideBox title={(() => { const k = there.find(open.id)?.proof.kind; return k && k !== 'document' ? kindName(w, k) : '' })()} onClose={() => setOpen(null)}><ThereSide projectId={projectId} there={there} id={open.id} day={at} onOpen={openThere} scan={scan} /></SideBox>}
          {open && open.kind !== 'there' && <Side f={f} shown={shown} names={names} day={at} open={open} week={inWeek} states={sweep.states} undated={undated} pieceAt={pieceAt} versus={versus} stateNames={stateNames} basis={basis} about={about} onOpen={setOpen} onDay={by} write={theirs.write} whose={(x) => partOf(parts, x)} several={several} />}
          {!open && !left && theirs.side && <SideBox title={theirs.side.title} onClose={theirs.side.close}>{theirs.side.body}</SideBox>}
          {!open && !left && !theirs.side && theirs.rest && <div className="max-sm:hidden contents"><SideBox title="">{theirs.rest}</SideBox></div>}
          </div>
        </div>
        <div className="border-t border-[var(--border)] pt-3 relative">
          <div className="flex items-center gap-x-4 px-3 sm:px-4 pb-2">
            <Primary aria-label={playing ? t('Stop') : t('Play')} onClick={() => run.play(!playing)} className="shrink-0 !w-11 !h-11 !px-0 !rounded-full active:scale-95 transition-transform motion-reduce:transition-none">{playing ? <Pause aria-hidden size={18} fill="currentColor" strokeWidth={0} /> : <Play aria-hidden size={18} fill="currentColor" strokeWidth={0} className="ml-0.5" />}</Primary>
            <div className="min-w-0 flex-1">
              <p data-testid="build-day" className="text-[20px] leading-[1.15] font-semibold tracking-[-0.015em] tabular-nums [overflow-wrap:anywhere]">{longDay(at, lang, names)}</p>
              <p className={`${small} tabular-nums`}>{!steps && <span className="max-sm:hidden">{weekDay(at, lang)} · </span>}<span data-testid="build-count">{job.shown ? sayCount(w, shown, counts.done, pieces.length) : t('What is seen does not say its days.')}</span>{several && job.shown && <span data-testid="build-about"> · {moverText}</span>}</p>
            </div>
            {take.told}{theirs.told}
          </div>
          <Bar first={first} last={last} day={at} today={today} weeks={weeks} other={others} names={names} label={t('Day in sight')} onDay={by} onWeek={week} open={barOpen} faces={theirs.faces} />
          {lanes.length > 0 && <button type="button" data-testid="build-open-bar" aria-expanded={bar.open} onClick={bar.toggle} className="k-row flex items-center gap-1 mx-3 sm:mx-4 mb-1 px-1 min-h-[44px] sm:min-h-[28px] rounded-[6px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><ChevronDown aria-hidden size={14} className={`transition-transform motion-reduce:transition-none ${bar.open ? 'rotate-180' : ''}`} />{bar.open ? t('Close the bar') : t('Open the bar')}</button>}
          <div data-testid="build-states" className="flex flex-wrap items-center gap-x-5 px-3 sm:px-4 py-1.5 border-t border-[var(--border)]">
            {basis && <span className={`${small} max-sm:basis-full max-sm:pt-1.5`}>{basis}:</span>}
            {chip(DONE, counts.done)}{chip(GOING, counts.going)}{chip(NOT_YET, counts.not)}{(counts.taking > 0 || pieces.some((p) => p.d0 >= 0)) && <>{chip(TAKING, counts.taking)}{chip(GONE, counts.gone)}</>}
            {undated.length > 0 && chip(UNDATED, undated.length, t('Without a date'), { kind: 'undated' })}
          </div>
        </div>
      </div>
      {/* On a phone a sheet that nobody asked for would cover the bar. */ !open && !left && !theirs.side && theirs.rest && <div className="sm:hidden mt-2 rounded-[12px] border border-[var(--border)]">{theirs.rest}</div>}
      {theirs.over}
      {there && !steps && sees('photos') && <ThereStrip there={there} day={at} onOpen={(id) => openThere(id, null)} onUndated={(l) => setOpen({ kind: 'marks', title: t('Without a day'), marks: l.map((p) => ({ id: p.id, day: '', tone: 'plain', label: p.name, onPress: () => openThere(p.id, null) })) })} />}
      {boxes > 0 && <p className={`mt-2 ${small}`}>{many('The model is very big: {{n}} piece is drawn as a box./The model is very big: {{n}} pieces are drawn as boxes.', boxes)}</p>}
    </section>
  )
}
