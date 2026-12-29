// The people on the bar of the job: what they put on its days, what is in the way
// of what begins soon, and where each one is. It is what the page asks for in
// ../theirs. docs/JOB_IN_TIME.md, "B. As it was built".

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { tellRows, untellRows, usePlaces } from '../../../../../lib/evidence/rows'
import { isRoundOn } from '../../../../../lib/workspace/round/flag'
import { beginsOf, isOnBar, isStage, movedOf, piecesOf, stops, tiedOf } from '../../../../../lib/workspace/build-people/bar'
import { changesOf } from '../../../../../lib/workspace/build-people/changes'
import { toldOf, type Told } from '../../../../../lib/workspace/build-people/history'
import { inTheWay, type Beginning, type InTheWay } from '../../../../../lib/workspace/build-people/way'
import { SOON } from '../../../../../lib/workspace/build/plans'
import { workRow } from '../../../../../lib/workspace/work/extra'
import { addDays, isOpen, issueIn, type Entry } from '../../../../../lib/workspace/work/work-all'
import { page } from '../../../page'
import { MenuItem } from '../../../Pop'
import { Undo } from '../../all-work/AllWork'
import { useAll } from '../../all-work/data'
import type { Undo as Back } from '../../../../../lib/workspace/work/write'
import { NOTHING, type Here, type Pin, type Theirs, type UseTheirs } from '../lanes'
import { isSiteOn } from '../../../../../lib/evidence/flag'
import { openWorkspace } from '../../MyChecklist'
import { ownPath } from '../../site/path'
import { besideOf, WEATHER_ID } from '../../../../../lib/evidence/own/said'
import { datedOf } from '../../../../../lib/evidence/own/then'
import { allGrounds } from '../../../../../lib/evidence/own-ground'
import { useMap } from '../../../../../lib/evidence/store'
import { groundLane, mapsLane } from './ground'
import { issueLane, notesLane, openIn, pinsOf, stagesLane, type Drawing } from './lines'
import Rest, { openText, piecesText } from './Rest'
import { Rows } from './Rows'
import { spanDays, useP } from './strings'
import Thing from './Thing'
import { useFaces } from './useFaces'
import { useWeather, weatherLane } from './useWeather'
import Write from './Write'

const Files = page(() => import('../../all-work/Files')), Changed = page(() => import('./Changed')), Weather = page(() => import('./Weather'))
type Open = { k: 'thing'; key: string; from?: Open } | { k: 'list'; title: string; keys: string[] } | { k: 'moved' } | { k: 'changed' } | { k: 'weather' } | null
const asked = (k: string): string => new URLSearchParams(location.search).get(k) ?? ''
const NONE: Beginning[] = []

const usePeopleOn: UseTheirs = (here: Here): Theirs => {
  const p = useP(), { t, lang } = p, { projectId, looks, day, first, last } = here, all = useAll(useMemo(() => ({ project: projectId }), [projectId])), places = usePlaces(projectId)
  const [open, setOpenNow] = useState<Open>(null), [files, setFiles] = useState<'bring' | 'bcf' | null>(null), take = useRef(here.take); take.current = here.take
  const setOpen = useCallback((o: Open): void => { if (o) take.current(); setOpenNow(o) }, []), thing = useCallback((key: string): void => setOpen({ k: 'thing', key }), [setOpen])

  // ── What there is of this project ───────────────────────────────────────────
  const mine = useMemo(() => all.entries.filter((e) => e.projectId === projectId && !e.aside), [all.entries, projectId])
  const issues = useMemo(() => mine.flatMap((e): Array<{ e: Entry; told: Told }> => { const i = issueIn(e); return i ? [{ e, told: toldOf(i) }] : [] }), [mine]), work = useMemo(() => mine.filter(isOnBar), [mine]), stages = useMemo(() => mine.filter(isStage), [mine])
  // All that begins, once for each plan: only when something is tied to a piece or a task.
  const tied = useMemo(() => mine.filter((e) => piecesOf(e).length > 0 || !!e.on?.tasks?.length), [mine]), some = tied.length > 0, { begins: ask, has, moving } = here
  const begin = useMemo(() => (some && first ? ask(first, last) : NONE), [some, ask, first, last]), begins = useMemo(() => beginsOf(begin, has, moving), [begin, has, moving])
  // A file of issues brings the pieces by their GlobalId alone: the plan knows how they are called.
  const names = useMemo(() => new Map(begin.map((b) => [b.guid, b.name])), [begin])
  const moved = useMemo(() => new Map(tied.flatMap((e) => { const m = movedOf(e, begins); return m ? [[e.key, m] as const] : [] })), [tied, begins])
  // What is done is not said again: only what a person may still have to look at.
  const told = useMemo(() => tied.filter((e) => moved.has(e.key) && (isOpen(e) || e.as === 'note')), [tied, moved])
  const stop = useMemo(() => tied.filter(stops).map(tiedOf), [tied]), near = useMemo(() => { const g = new Set(stop.flatMap((x) => x.pieces.map((y) => y.g))), n = new Set(stop.flatMap((x) => x.tasks)); return begin.filter((b) => g.has(b.guid) || b.tasks.some((x) => n.has(x))) }, [stop, begin])
  const way = useMemo(() => { if (!day) return []; const end = addDays(day, SOON); return inTheWay(stop, near.filter((b) => b.day >= day && b.day < end), day) }, [stop, near, day])

  // ── The bar and the 3D ──────────────────────────────────────────────────────
  const act = all.act, draw = useMemo((): Drawing => ({ p, all: { me: all.me, today: all.today, by: all.by, name: all.name }, thing, moved }), [p, all.me, all.today, all.by, all.name, thing, moved])
  const week = useCallback((monday: string): void => setOpen({ k: 'list', title: t('Open that week'), keys: openIn(issues, monday, all.today) }), [setOpen, issues, all.today, t])
  const shift = useCallback((e: Entry, from: string, to: string): void => { void act([[e, { start: from, due: to }]]) }, [act])
  const ground = useMemo(() => (first && isSiteOn() && places !== 'loading' ? groundLane(p, places.rows, first, last, (x) => openWorkspace(ownPath(projectId, x))) : null), [p, places, first, last, projectId])
  const map = useMap(projectId), maps = useMemo(() => (first && isSiteOn() && places !== 'loading' && map && map !== 'loading' ? mapsLane(p, datedOf(allGrounds(map.own), besideOf(places.rows), map.base?.id ?? null), first, last, (x) => openWorkspace(ownPath(projectId, x))) : null), [p, places, map, first, last, projectId])
  const said = places === 'loading' || !isSiteOn() ? null : places.rows, sky = useWeather(all.projects.find((x) => x.id === projectId), said, open?.k === 'weather'), rain = useMemo(() => (first ? weatherLane(p, sky.forecast, sky.limits, first, last, () => setOpen({ k: 'weather' })) : null), [p, sky.forecast, sky.limits, first, last, setOpen])
  const lanes = useMemo(() => (first ? [issueLane(draw, issues, first, last, week), stagesLane(draw, stages, mine, looks ? undefined : shift), notesLane(draw, work, first, last), ground, maps, rain].flatMap((l) => l ?? []) : []), [draw, issues, stages, mine, work, first, last, week, shift, looks, ground, maps, rain])
  const pins = useMemo((): Pin[] => (day ? pinsOf(draw, issues, work, day, has) : []), [draw, issues, work, day, has])
  const faces = useFaces(here)

  // An address that asks for one of them, on opening the page and while it is open.
  const wants = useRef(asked('on')), go = useRef(here.go); go.current = here.go
  // The models come one by one: a day of the address that the first of them does not reach waits for the rest, or for a hand on the bar.
  const late = useRef(asked('day')), was = useRef({ day, first, last })
  useEffect(() => { const w = was.current, x = late.current; was.current = { day, first, last }; if (!x || !first) return; if (x >= first && x <= last) { late.current = ''; if (x !== day) go.current(x) } else if (w.first === first && w.last === last && w.day !== day) late.current = '' }, [day, first, last])
  useEffect(() => { if (wants.current && all.ready && all.by.has(wants.current)) { setOpen({ k: 'thing', key: wants.current }); wants.current = '' } }, [all.ready, all.by, setOpen])
  useEffect(() => { const on = (): void => { if (asked('view') !== 'days') return; const d = asked('day'), k = asked('on'); if (/^\d{4}-/.test(d)) go.current(d); if (k) setOpen({ k: 'thing', key: k }) }; addEventListener('workspace:navigate', on); return () => removeEventListener('workspace:navigate', on) }, [setOpen])

  const stage = useCallback((e: Entry, key: string): void => { void tellRows(projectId, all.me, 'person', [{ id: workRow(e.key), kind: 'work', set: { in: key } }]).then((id) => { const back: Back | null = id ? () => untellRows(projectId, id) : null; all.say(id === null ? t('It was not saved: this browser has no room left.') : key ? t('“{{name}}” goes in “{{stage}}” now.', { name: e.title, stage: all.by.get(key)?.title ?? '' }) : t('“{{name}}” is in no stage now.', { name: e.title }), back, id === null) }) }, [projectId, all, t])
  const intoWay = (w: InTheWay): void => setOpen(w.open.length === 1 ? { k: 'thing', key: w.open[0] } : { k: 'list', title: `${piecesText(p, w)}: ${openText(p, w, all.by)}`, keys: w.open })
  const sideOf = (o: Exclude<Open, null>): { title: string; body: ReactNode } | null => {
    if (o.k === 'thing') { const e = all.by.get(o.key); return e ? { title: e.title, body: <Thing key={e.key} e={e} all={all} here={here} begins={begins} stages={stages} looks={looks} names={names} onOpen={thing} onStage={stage} /> } : null }
    if (o.k === 'list') return { title: o.title, body: <Rows looks={looks} list={o.keys.flatMap((k) => all.by.get(k) ?? [])} all={all} onOpen={thing} moved={(e) => moved.get(e.key) ?? null} /> }
    if (o.k === 'moved') return { title: t('What the plan has moved'), body: <Rows looks={looks} list={told} all={all} onOpen={thing} moved={(e) => moved.get(e.key) ?? null} more={(e) => { const m = moved.get(e.key); return !m ? '' : m.is === 'gone' ? t('Its piece is not there any more') : `${spanDays(m.was, m.was, lang)} → ${spanDays(m.now, m.now, lang)}` }} /> }
    if (o.k === 'weather') return { title: t('The weather here'), body: <Suspense fallback={null}><Weather w={sky} looks={looks} onPlace={() => openWorkspace(ownPath(projectId))} onLimits={async (limits) => (await tellRows(projectId, all.me, 'person', [{ id: WEATHER_ID, kind: 'brought', set: { of: 'weather', limits } }])) !== null} /></Suspense> }
    const project = all.projects.find((x) => x.id === projectId)
    return { title: t('What has changed'), body: <Suspense fallback={null}><Changed list={changesOf(places === 'loading' ? [] : places.rows, mine)} rows={places === 'loading' ? [] : places.rows} all={all} projectId={projectId} looks={looks} onOpen={thing} versions={(project?.deliveries ?? []).map((d) => ({ at: d.at, name: `${d.fileName} ${d.label}`.trim() }))} /></Suspense> }
  }
  const beside = open && sideOf(open)
  return {
    lanes, pins, ...faces,
    side: beside ? { ...beside, close: () => setOpenNow(null) } : null,
    rest: day && (near.length > 0 || told.length > 0) ? <Rest way={way} moved={told.length} all={all} day={day} onOpen={intoWay} onMoved={() => setOpen({ k: 'moved' })} /> : undefined,
    write: day && !looks && all.ready ? (at) => <Write key={at.pieces[0]?.guid ?? 'bar'} moved={moved} all={all} here={here} at={at} entries={mine} onOpen={thing} begins={at.pieces.length ? ask(first, last).find((b) => b.guid === at.pieces[0].guid && b.model === at.pieces[0].model)?.day ?? '' : ''} /> : undefined,
    menu: (close) => <>
      <MenuItem onClick={() => { close(); setOpen({ k: 'changed' }) }}>{t('What has changed')}</MenuItem>
      {said && <MenuItem onClick={() => { close(); setOpen({ k: 'weather' }) }}>{t('The weather here')}</MenuItem>}
      {!looks && <MenuItem onClick={() => { close(); setFiles('bring') }}>{t('Bring issues from a BCF file')}</MenuItem>}
      {issues.length > 0 && <MenuItem onClick={() => { close(); setFiles('bcf') }}>{t('Take the issues in a BCF file')}</MenuItem>}
    </>,
    over: <><Undo all={all} beside={false} />{files && <Suspense fallback={null}><Files doing={files} list={issues.map((x) => x.e)} all={all} narrow={false} onEnd={() => setFiles(null)} /></Suspense>}</>,
  }
}
const nothing: UseTheirs = () => NOTHING
/** With the list of work switched off there is nowhere to write it: nothing changes. */
export const usePeople: UseTheirs = isRoundOn() ? usePeopleOn : nothing
