// The photos of the site of a project. It answers one question: which photos are
// there, and where was each one taken? On the left the visits, on the right the
// plan. Press a wall and the left is its photos, from the oldest to the newest.

import { localDate } from '../../../../lib/site/local-date'
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Camera as CameraIcon, Check, ImagePlus, X } from 'lucide-react'
import { awayOf, cameraSaid, clockWrong, thingOf, thingSaid, deviceOf, fieldOf, floorTold, hasHour, later, linksOf, lookOf, placedByHand, repeats, sameClock, saidOf, seconds, storeyOf, whenOf, whereOf } from '../../../../lib/evidence/facts'
import { sightOf, sightWith, wayTo, type Eye, type Sight } from '../../../../lib/evidence/sees'
import type { LevelFloor as Floor } from '../../../../lib/evidence/levels'
import { awayFrom, buildingOf, type Plan } from '../../../../lib/evidence/plan'
import { mapIn, mapOut, proofIn, saidOut, usedTexts } from '../../../../lib/evidence/level-refs'
import { positionId } from '../../../../lib/evidence/positions'
import { tellRows, untellRows, usePlaces, type Row } from '../../../../lib/evidence/rows'
import Fits, { heightAsked } from './Fits'
import LevelsAsk from './LevelsAsk'
import { dropProofs, evidenceOf, isBare, putBack, say, setMap, takeBack, unsay, useEvidence, useMap } from '../../../../lib/evidence/store'
import { dropNote, leftOut } from '../../../../lib/evidence/left-out'
import { takePhotos } from '../../../../lib/evidence/take'
import { forgetTaking, startMending, startTaking, useTaking } from '../../../../lib/evidence/taking'
import { corners, walkPlaces } from '../../../../lib/evidence/walk'
import type { Fact, PlanPoint, Proof } from '../../../../lib/evidence/types'
import { visitsOf, type Visit } from '../../../../lib/evidence/visits'
import { LEVELS, type Level } from '../../../../lib/evidence/inspection'
import { official } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { wsLocale } from '../../i18n'
import { fmtInt, inputClass, notifyNav, Primary, Quiet, Skeleton } from '../../ui'
import HelpButton from '../../help/HelpButton'
import { useW } from '../../clean/strings'
import { FunctionPicture } from '../../../covers/WhatItDoes'
import { openWorkspace } from '../MyChecklist'
import { hasFiles } from '../round/drop'
import { namedIn } from '../../../../lib/evidence/levels'
import { searchPlaced } from '../round/clash/alone'
import { isScanFile } from '../../../../lib/evidence/scan'
import { mayPlace, readingOf, type Seat } from '../../../../lib/evidence/inside-scan'
import { isPaperFile, paperOf, takePaper } from '../../../../lib/evidence/paper'
import { acceptFor } from '../../../../lib/photos/heic'
import type { Pair } from '../../../../lib/evidence/place'
import type { Land, Over, SiteMap, Zone } from '../../../../lib/evidence/types'
import { areaOf, crosses, isIn, mayBeIn, notEntered, zoneOf, type Place } from '../../../../lib/evidence/rooms'
import PlaceIt from './PlaceIt'
import { allGrounds, shareGround, sharedGrounds, sourceOf, type OwnGround } from '../../../../lib/evidence/own-ground'
import { settledFrame, type WorldPair } from '../../../../lib/evidence/world'
import { useFocusLeft } from '../../focus'
import { alsoAhead, page } from '../../page'
import Lay, { noPaperText, type Laying } from './Lay'
import SheetList, { doubtText, offText, sinceText, useSheets, type Chain } from './Sheets'
import { doubtOf, ringsOf, type Doubt } from '../../../../lib/evidence/doubt'
import { climbOf, floorUp } from '../../../../lib/evidence/heights'
import { chainsOf, dayIn, docOf, inherit, lift, olderOf, sinceOf, validOn } from '../../../../lib/evidence/revisions'
import LandList, { useLands } from './Lands'
import PhotoPage, { type Known } from './PhotoPage'
import WallHoles, { isHost } from './WallHoles'
import RoomHolds from './RoomHolds'
import Built, { BuiltSaid, useBuilt } from './Built'
import PeopleSay, { SaidAgainst } from './PeopleSay'
import Posts, { PostSaid, usePosts } from './Posts'
import LevelsDialog from './LevelsDialog'
import { JoinForm, JoinHead, joiningOf, typeText, type Joining } from './Joins'
import { perWalk, besides, changedBetween, sameRound, type Floors } from '../../../../lib/evidence/again'
import { begun, placeAt, routesOf, sameWay, shotsOf, type Walked } from '../../../../lib/evidence/route'
import { isWhole } from '../../../../lib/evidence/sphere'
import { film, isFilming, stopFilming, useFilming } from '../../../../lib/evidence/filming'
import { isVideo } from '../../../../lib/evidence/video'
import { toldBefore } from '../../../../lib/evidence/same-walk'
import { stopsOf } from '../../../../lib/evidence/stops'
import { lookedWith, movesOf, readSets, setAt } from '../../../../lib/evidence/sets'
import { apart, handAxes, type HandAxis } from '../../../../lib/evidence/axis-hand'
import { isBeside, AT_STOP_M, connectorsOf, foundIn, newConnector } from '../../../../lib/evidence/connectors'
import CarryAsk, { LayAgainAsk } from './CarryAsk'
import { carried, carryOf, nothingIn, type Carried } from '../../../../lib/evidence/carry'
import Unmeasured from './Unmeasured'
import { useSeen } from '../../kit/seen/strings'
import BroughtTicks from '../own/Ticks'
import { useBrought } from '../own/useBrought'
import PlanView, { type JoinMark, type Mark, type Placing, type Seen, type Sheet } from './PlanView'
import PrintPlan from './PrintPlan'
import type { Printed } from './print'
import { looksDrawn } from '../../../../lib/evidence/drawn-picture'
import { photosFrom } from './drop'
import { lateOf } from '../../../../lib/evidence/arrive'
import { useNet } from './useNet'
import { useF } from '../../attach/strings'
import { storedIssues } from '../../../../lib/workspace/issues/store'
import { usePieceName } from './piece-name'
import { isPlanName, onPlans, plansFor } from './intake'
import { donePath, ownPath } from './path'
import DayLink from '../day/DayLink'
import { dateText } from '../day/words'
import { dayAsked, dayPath } from '../day/path'
import { useS } from './strings'
import Camera, { hasCamera } from './Camera'
import Room from './Room'
import Advice from './Advice'
import { saidAt, spanOf } from '../../../../lib/evidence/axis'
import AxisForm, { apartSaid, liningOf, type Lining } from './AxisForm'
import Find, { FoundList, kindText, partText, type Found } from './Find'
import AxisLine, { aimSaid, placeSaid, spanSaid } from './AxisLine'
import { nearestAxis, type AxisDrawn } from './AxisOn'
import { inspected, sidesSaid, type Thing, type Was } from './Inspection'
import InsideScan, { hasInside, type Brought } from './InsideScan'
import TakingBar from './TakingBar'
import useChoose from './useChoose'
import VideoAsk, { FilmingBar } from './VideoAsk'
import WalkPage from './WalkPage'
import { useR } from '../round/strings'
import { useSights, type ToSee } from './useSolid'
import { sideName } from './set-words'
import Stack from './Stack'
import { levelPicture, linesLaid, supportsOf } from './level-picture'
import MapButton from './photo-map/MapButton'
import ReportPage from './ReportPage'
import { isNight, offOf, signedBy, visitRow, newAfter, wroteAfter, writtenOf, type ShownPhoto } from '../../../../lib/evidence/report'
import { LookOnly } from '../../together/may'
import Thumb, { usePicture } from './Thumb'
import Here from './same-place/Here'
import { usePlacesHere } from './same-place/usePlaces'
import { useSite } from './useSite'
import { hoursOf, metres, momentText, shortText, visitText } from './words'

const SamePlace = page(() => import('./same-place/SamePlace'))
const GiveCopy = page(() => import('../round/GiveCopy')), Attached = page(() => import('../../attach/Attached'))

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
/** On a bridge or a road: how near of a thing a photo of it is taken. */
const BESIDE_M = 15
const NO_MARKS: Mark[] = [], NO_LIT: ReadonlySet<string> = new Set(), NO_OVERS: Over[] = [], NO_ROWS: Row[] = []
/** Only the day its name says: the day it is brought is another thing. */
const dated = (name: string): { since?: string } => { const d = dayIn(name); return d ? { since: d } : {} }
/** 2026-12-24, by the clock of here. */
const todayIs = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
/** The name of a level, out of the one of its drawing. */
const asLevel = (name: string): string => name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').trim()
const SIGHTS: Record<Sight, number> = { seen: 0, towards: 1, near: 2 }

/** Why the place is missing depends on how the photo got here, and so does how to bring it. */
function placeless(many: (text: string, n: number) => string, n: number): string {
  const phone = navigator.userAgent
  if (/Android/i.test(phone)) return many('{{n}} does not say where it was taken. Many phones take the place out when a photo is chosen from the gallery: try choosing it from the files app/{{n}} do not say where they were taken. Many phones take the place out when photos are chosen from the gallery: try choosing them from the files app', n)
  if (/iPhone|iPad/i.test(phone)) return many('{{n}} does not say where it was taken. When choosing it, press “Options” and leave “Location” on/{{n}} do not say where they were taken. When choosing them, press “Options” and leave “Location” on', n)
  return many('{{n}} does not say where it was taken. If it came through a chat, ask for the original/{{n}} do not say where they were taken. If they came through a chat, ask for the originals', n)
}

/** The names, and not a page of them. */
const listed = (l: readonly string[]): string => l.slice(0, 5).join(', ') + (l.length > 5 ? '…' : '')

/** What moves when the page is scrolled: here it is not the window. */
function scrollerOf(el: HTMLElement | null): Element {
  for (let e = el?.parentElement; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e
  return document.scrollingElement ?? document.documentElement
}

/** What is chosen lives in the address: going back undoes it, and it can be reloaded. */
function useAsk(): [URLSearchParams, (set: Record<string, string | null>, replace?: boolean) => void] {
  const [q, setQ] = useState(() => new URLSearchParams(location.search))
  useEffect(() => { const on = (): void => setQ(new URLSearchParams(location.search)); addEventListener('popstate', on); return () => removeEventListener('popstate', on) }, [])
  const go = useCallback((set: Record<string, string | null>, replace = false) => {
    const n = new URLSearchParams(location.search)
    for (const [k, v] of Object.entries(set)) if (v === null) n.delete(k); else n.set(k, v)
    if (!n.get('photo')) n.delete('day')
    const s = n.toString()
    history[replace ? 'replaceState' : 'pushState'](null, '', `${location.pathname}${s ? `?${s}` : ''}`); setQ(n); notifyNav()
  }, [])
  return [q, go]
}

/** The edges of the sheets, to have something to look at and to press on. */
function sheetPlan(floor: Floor, sheets: readonly Sheet[]): Plan | null {
  if (!sheets.length) return null
  const lines: number[] = []
  for (const { placement: p, tall } of sheets) { const c = Math.cos(p.rotation) * p.scale, n = Math.sin(p.rotation) * p.scale, at = [[0, 0], [1, 0], [1, -tall], [0, -tall]].map(([x, y]) => [c * x - n * y + p.x, n * x + c * y + p.y]); at.forEach((q, i) => lines.push(...q, ...at[(i + 1) % 4])) }
  return { v: 1, storey: { key: floor.key, name: floor.name, z: floor.z }, cut: null, origin: [0, 0], lines: Float32Array.from(lines), of: new Uint16Array(lines.length / 4), elements: [{ g: '', n: '', c: '' }] }
}

// Down there they are needed too: they come while there is network.
alsoAhead(() => import('../../../../lib/evidence/frames'), () => import('../../../../lib/evidence/take'), () => import('../../../../lib/evidence/page'), () => import('./print'), () => import('./walk-file'), () => import('./walk-html'))

export default function SitePage({ project }: { project: Project }) {
  const net = useNet()
  const { t: seenWord } = useSeen(), w = useW(), [looking, setLooking] = useState(false), { t, many } = useS(), r = useR(), paperT = useF(), lang = wsLocale(), saved = useEvidence(project.id), savedMap = useMap(project.id), said = usePlaces(project.id), [q, ask] = useAsk()
  const used = useMemo(() => (saved === 'loading' || savedMap === 'loading' ? null : usedTexts([...saved.proofs, ...saved.papers], savedMap)), [saved, savedMap]), site = useSite(project, said === 'loading' ? null : said.rows, used), { resolve } = site.levels
  // On this page a floor is its level; on the disk, its name with the level beside it (level-refs.ts).
  const all = useMemo(() => (saved === 'loading' || !used || said === 'loading' ? 'loading' as const : { ...saved, proofs: saved.proofs.map((p) => proofIn(p, resolve)) }), [saved, used, said, resolve]), map = useMemo(() => (savedMap === 'loading' ? 'loading' as const : savedMap && mapIn(savedMap, resolve)), [savedMap, resolve]), textOf = (level: string): string | null => site.floors.find((f) => f.ids.includes(level))?.text ?? null
  // The heights are kept while there is a file to read them from.
  useEffect(() => { if (site.whole && said !== 'loading' && said.ok && site.levels.tell.length) void tellRows(project.id, '', 'deduced', site.levels.tell) }, [project.id, site.whole, site.levels, said])
  const [shut, setShut] = useState(() => leftOut(project.id))
  const [carrying, setCarrying] = useState(false), intake = useTaking(project.id), taking = intake?.at ?? null, busy = !!intake?.busy, [over, setOver] = useState(false), [placing, setPlacing] = useState<string | null>(null), [walking, setWalking] = useState<string | null>(null), [hover, setHover] = useState<string | null>(null), [only, setOnly] = useState<string | null>(null), [last, setLast] = useState<{ text: string; undo: (() => Promise<boolean>) | null } | null>(null), [laying, setLaying] = useState<Laying | null>(null), [zoning, setZoning] = useState<{ id: string | null; name: string; points: PlanPoint[] } | null>(null), [failed, setFailed] = useState(''), [camera, setCamera] = useState<string | null>(null)
  const proofs = useMemo(() => (all === 'loading' ? [] : all.proofs), [all])
  const { box, floors, planOf } = site, put0 = map === 'loading' ? null : map?.place ?? null
  /** What somebody pressed on the map wins over what the file says. */
  const frame = useMemo(() => (put0 && settledFrame(put0.pairs)) ?? site.frame, [put0, site.frame]), [settling, setSettling] = useState(false), [doubt, setDoubt] = useState<Doubt | null>(null)
  // What a person pressed is not judged; what a file says may be what its program writes by itself.
  useEffect(() => {
    setDoubt(null); const w = !put0 && map !== 'loading' && site.frame && box ? site.frame.toWorld({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 }) : null; if (!w) return
    let here = true; void import('../../../../tracker/land-data').then(({ LAND }) => { if (here) setDoubt(doubtOf(w.lat, w.lon, ringsOf(LAND))) }, () => undefined); return () => { here = false }
  }, [put0, map, site.frame, box])
  /** Below ground a phone says the last place it had in the street. */
  const spotOf = useCallback((p: Proof) => { const w = whereOf(p, frame, box); return w?.from === 'file' && storeyOf(p, floors) && floors.find((f) => f.key === storeyOf(p, floors)!.value.key)?.under ? null : w }, [frame, box, floors])
  const said0 = said === 'loading' ? NO_ROWS : said.rows, joined = useMemo(() => connectorsOf(said0, site.levels), [said0, site.levels]), routes = useMemo(() => routesOf(said0), [said0])
  /** Where each panorama of a walk was, by its hour. What somebody said of one alone wins. */
  const routed = useMemo(() => { const out = new Map<string, { r: string; via: string | null; where: Fact<PlanPoint> | null; floor: Floor | undefined }>(), of = new Map(proofs.map((p) => [p.id, p])); for (const r of routes) { const at = placeAt(r, joined); for (const s of r.shots) { const a = at?.(s.t), l = a && (a.level ?? r.legs[a.leg + (a.part < 0.5 ? -1 : 1)]?.level), p = of.get(s.proof); if (p) out.set(s.proof, { r: r.id, via: a?.via ?? null, floor: l ? floors.find((f) => f.ids.includes(l)) : undefined, where: a?.at && !saidOf(p, 'where') ? { value: a.at, from: 'deduced', how: 'walk', margin: a.margin } : null }) } } return out }, [routes, joined, floors, proofs])
  const known = useMemo(() => { const walked = walkPlaces(proofs, spotOf); return new Map(proofs.map((p): [string, Known] => {
    const f = storeyOf(p, floors), w = routed.get(p.id)
    if (w?.where) return [p.id, { p, when: whenOf(p), where: w.where, away: null, look: null, floor: w.floor ? { value: w.floor, from: 'deduced', how: 'walk', margin: null } : null }]
    return [p.id, { p, when: whenOf(p), where: walked.get(p.id) ?? spotOf(p), away: doubt || walked.has(p.id) || (f && floors.find((x) => x.key === f.value.key)?.under) ? null : awayOf(p, frame, box), look: lookOf(p, frame), floor: f && { ...f, value: floors.find((x) => x.key === f.value.key)! } as Fact<Floor> }]
  })) }, [proofs, frame, box, floors, spotOf, routed, doubt])
  // The corners that several photos were taken from: one mark on the plan, and a page of their own.
  const spots = usePlacesHere(known, routed, q.get('spot'), (id) => ask({ spot: id }, true))
  const { visits, tray } = useMemo(() => visitsOf(proofs.map((p) => ({ id: p.id, at: known.get(p.id)!.when?.value ?? null, place: p.read.place }))), [proofs, known])
  const order = useMemo(() => [...visits.flatMap((v) => v.ids), ...tray], [visits, tray]), visitOf = useMemo(() => new Map(visits.flatMap((v) => v.ids.map((id) => [id, v] as const))), [visits])
  const onPlan = useCallback((k: Known) => !!k.where && !!k.floor, [])

  // The floor with most photos, and without any the one with most to see.
  const asks = q.get('floor'), floor = floors.find((f) => f.key === asks) ?? (asks ? floors.find((f) => f.key === resolve({ text: asks })) : undefined) ?? [...floors].sort((a, b) => { const n = (f: Floor): number => proofs.filter((p) => known.get(p.id)?.floor?.value.key === f.key).length; return n(b) - n(a) || planOf(b).of.length - planOf(a).of.length })[0]
  const shownOnly = only && visits.some((v) => v.id === only) ? only : null
  // The sheets laid on this floor.
  const allSheetsHere = useMemo(() => (map === 'loading' ? [] : map?.over ?? []), [map]), allLaid = useMemo(() => allSheetsHere.filter((o) => !o.loose), [allSheetsHere]), /** Without a length: only to look at (Unmeasured.tsx). */ onlySeen = allSheetsHere.filter((o) => o.loose && o.storey === floor?.key), seenDay = shownOnly ? visits.find((v) => v.id === shownOnly)?.day ?? null : null
  /** Of each sheet, the version of today, or the one of the visit that is looked at. */
  const chains = useMemo((): Chain[] => chainsOf(allLaid.filter((o) => o.storey === floor?.key)).map((all) => { const { o, doubt, who } = validOn(all, seenDay ?? todayIs()); return { all, now: o, doubt, who } }), [allLaid, floor?.key, seenDay])
  const [facing, setFacing] = useState<{ a: Over; b: Over } | null>(null), [cut, setCut] = useState(0.5), faced = useMemo(() => (facing && [facing.a, facing.b].every((o) => allLaid.some((x) => x.id === o.id) && o.storey === floor?.key) ? [facing.a, facing.b].map((o) => ({ ...o, on: true })) : NO_OVERS), [facing, allLaid, floor?.key]), two = useSheets(faced)
  const here = useMemo(() => (faced.length ? NO_OVERS : chains.map((c) => c.now)), [chains, faced]), { sheets, gone, coming } = useSheets(here), built = useBuilt(here, floor ? planOf(floor) : null, (o) => { const all = chains.find((c) => c.now.id === o.id)?.all ?? [], i = all.findIndex((x) => x.id === o.id); return i > 0 ? all[i - 1] : null })
  // A level with nothing of a model on it is as big as its sheets.
  const ofModel = useMemo(() => (floor ? planOf(floor) : null), [floor, planOf]), plan = useMemo(() => (ofModel && !ofModel.lines.length && floor ? sheetPlan(floor, sheets) ?? ofModel : ofModel), [ofModel, floor, sheets]), paperOnly = !!plan && plan !== ofModel
  const wall = q.get('wall'), photo = q.get('photo'), spot = q.get('spot'), room = q.get('room'), join = q.get('join'), open = photo ? known.get(photo) : undefined

  const places = useMemo(() => (floor ? [...site.roomsOn(floor), ...(map === 'loading' ? [] : map?.zones ?? []).filter((z) => z.storey === floor.key).map(zoneOf)] : []), [floor, site, map]), asked = room ? places.find((p) => p.id === room) : undefined
  /** The rooms and zones a photo is in, the smallest first. */
  const roomsOf = (k: Known): Array<{ p: Place; sure: boolean }> => { const w = k.where, f = k.floor?.value; return !w || !f ? [] : [...site.roomsOn(f), ...(map === 'loading' ? [] : map?.zones ?? []).filter((z) => z.storey === f.key).map(zoneOf)].flatMap((p) => { const i = isIn(p, w.value, w.margin); return i ? [{ p, sure: i === 'sure' }] : [] }).sort((a, b) => areaOf(a.p.ring) - areaOf(b.p.ring)) }

  const eyeOf = useCallback((k: Known): Eye | null => (k.where ? { at: k.where.value, deg: isWhole(k.p) ? null : k.look?.value ?? null, field: isWhole(k.p) ? 360 : fieldOf(k.p).h, margin: { metres: k.where.margin, degrees: k.look?.margin ?? null }, byHand: isWhole(k.p) ? !!saidOf(k.p, 'where') : placedByHand(k.p) } : null), [])
  /** The ones laid over the model are looked at in three dimensions, with what counted on their day. */
  const laidOver = useMemo((): ToSee[] => proofs.flatMap((p) => { const c = cameraSaid(p); return c ? [{ id: p.id, camera: c.value, files: lookedWith(project, known.get(p.id)?.when?.value.slice(0, 10) ?? null).map((x) => x.d) }] : [] }), [proofs, known, project]), three = useSights(laidOver, site.models.move, !!wall && !photo)
  /** What each photo of a floor has in sight, worked out when it is asked for. */
  const sights = useRef(new Map<string, Map<string, { sight: Sight; metres: number }>>()), base = useRef<{ plan: Plan | null; known: unknown }>({ plan: null, known: null })
  if (base.current.known !== known) { sights.current = new Map(); base.current = { plan, known } }
  const sight = useCallback((k: Known): ReadonlyMap<string, { sight: Sight; metres: number; d?: string }> => { let s = sights.current.get(k.p.id); if (!s) { const e = eyeOf(k); s = e && k.floor ? sightOf(planOf(k.floor.value), e) : new Map(); sights.current.set(k.p.id, s) } return cameraSaid(k.p) ? sightWith(s, three.of.get(k.p.id)) : s }, [eyeOf, planOf, known, three]) // eslint-disable-line react-hooks/exhaustive-deps

  const posts = usePosts(site.models)
  const element = wall && plan ? plan.elements.find((e) => e.g === wall) : undefined, unseen = usePieceName(project, wall && !element ? wall : null)
  // The axes of its roads, tracks and bridges, and what was pressed near one.
  const byHand = useMemo(() => handAxes(said0), [said0]), [lining, setLining] = useState<Lining | null>(null)
  const axes = useMemo((): AxisDrawn[] => [...byHand, ...site.axes.map((x) => ({ id: `${streamOf(x.d)}|${x.g}`, axis: { ...x.axis, facing: '' } }))], [site, byHand]), [axisId, setAxisId] = useState<string | null>(null), [pressed, setPressed] = useState<PlanPoint | null>(null), [going, setGoing] = useState<(PlanPoint & { wide?: number }) | null>(null)
  const axis = axes.find((a) => a.id === axisId) ?? (pressed && nearestAxis(axes, [pressed.x, pressed.y])) ?? axes[0] ?? null
  useEffect(() => { setPressed(null); setGoing(null) }, [floor?.key]); const [under, setUnder] = useState<string[]>([])
  const ofElement = useMemo(() => { const k = wall && plan ? plan.elements.findIndex((e) => e.g === wall) : -1; if (k < 0) return []; const out: number[] = [], [x, y] = plan!.origin; plan!.of.forEach((e, i) => { if (e === k) for (const j of [0, 2]) out.push(plan!.lines[i * 4 + j] + x, plan!.lines[i * 4 + j + 1] + y) }); return out }, [wall, plan])
  // What a photo shows is said by a person, and a bridge is told apart by its pieces.
  const eachPlans = useMemo(() => floors.flatMap((f) => { const p = planOf(f); return p?.each ? [p] : [] }), [floors, planOf]), streamFor = useCallback((d?: string): string => { const v = site.versions.find((x) => x.id === d) ?? site.versions[0]; return v ? streamOf(v) : '' }, [site.versions])
  const things = useMemo(() => {
    const had = new Map<string, Thing | null>()
    return (id: string): Thing | null => {
      const got = had.get(id); if (got !== undefined) return got
      let out: Thing | null = null
      for (const p of eachPlans) { const i = p.elements.findIndex((e) => `${streamFor(e.d)}|${e.g}` === id); if (i < 0) continue; const lines: number[] = [], [x, y] = p.origin; p.of.forEach((e, j) => { if (e === i) for (const k of [0, 2]) lines.push(p.lines[j * 4 + k] + x, p.lines[j * 4 + k + 1] + y) }); out = { name: p.elements[i].n || t('Element without a name'), part: [kindText(lang, p.elements[i].k ?? p.elements[i].c), partText(lang, p.elements[i])].filter(Boolean).join(' · '), lines }; break }
      had.set(id, out); return out
    }
  }, [eachPlans, streamFor, t, lang]),
    /** All that can be asked for by its name, once each: a piece that is on two levels is one. */
    allThings = useMemo((): Array<Found & { floor: string }> => { const out = new Map<string, Found & { floor: string }>(); for (const f of floors) { const p = planOf(f); if (p?.each) for (const e of p.elements) { const id = `${streamFor(e.d)}|${e.g}`; if (e.g && !out.has(id)) out.set(id, { id, g: e.g, c: e.c, name: e.n || t('Element without a name'), part: [kindText(lang, e.k ?? e.c), partText(lang, e)].filter(Boolean).join(' · '), floor: f.key }) } } return [...out.values()] }, [floors, planOf, streamFor, t, lang]), thing = element && plan?.each ? `${streamFor(element.d)}|${element.g}` : null
  const inTurn = useMemo((): Array<{ k: Known; sight?: Sight; /** The version it is seen with, in three dimensions. */ d?: string; beside?: boolean; /** Others of the same walk, that are not so near. */ more?: number }> => {
    const old = (a: { k: Known }, b: { k: Known }): number => { const x = a.k.when?.value ?? '9', y = b.k.when?.value ?? '9'; return x < y ? -1 : x > y ? 1 : 0 }
    // On a bridge or a road nobody says what a photo sees: the ones that were taken beside it.
    if (wall && plan?.each) return order.flatMap((id) => { const k = known.get(id)!; return thingOf(k.p) === thing || (k.where && k.floor?.value.key === floor?.key && awayFrom(ofElement, k.where.value) <= BESIDE_M) ? [{ k }] : [] }).sort((a, b) => Number(thingOf(b.k.p) === thing) - Number(thingOf(a.k.p) === thing) || old(a, b))
    if (wall) return perWalk(order.flatMap((id) => { const k = known.get(id)!, s = sight(k).get(wall); return s ? [{ k, sight: s.sight, metres: s.metres, d: s.d }] : [] }), (x) => routed.get(x.k.p.id)?.r, (a, b) => SIGHTS[a.sight] - SIGHTS[b.sight] || a.metres - b.metres).sort((a, b) => old(a, b) || SIGHTS[a.sight] - SIGHTS[b.sight])
    if (asked) return order.flatMap((id) => { const k = known.get(id)!, i = k.where && k.floor?.value.key === floor?.key ? isIn(asked, k.where.value, k.where.margin) : null; return i ? [{ k, beside: i === 'maybe' }] : [] }).sort(old)
    if (join) return order.flatMap((id) => { const k = known.get(id)!; return routed.get(id)?.via === join || linksOf(k.p).some((l) => l.value.to === 'connector' && l.value.id === join) ? [{ k }] : [] }).sort(old)
    return (spots.place?.list ?? []).flatMap((s) => { const k = known.get(s.id); return k ? [{ k }] : [] })
  }, [wall, spots.place, asked, join, floor, order, known, sight, routed, plan, ofElement, thing])
  /** With which version, and that it came after the photo when it did. */
  const seenWith = (k: Known, id: string): string => { const x = lookedWith(project, k.when?.value.slice(0, 10) ?? null).find((o) => o.d.id === id); if (!x) return ''; const v = `${sideName(r, project, streamOf(x.d))} · ${x.d.label}`; return `. ${x.late ? t('Looked at with {{v}}, that came after the photo', { v }) : t('Looked at with {{v}}', { v })}` }
  const maybe = asked ? order.filter((id) => { const k = known.get(id)!; return k.where && k.floor?.value.key === floor?.key && mayBeIn(asked, k.where.value, k.where.margin) }) : [], perhaps = maybe.length
  /** All of them show it: said under each one it says nothing. */
  const plainSeen = inTurn.length > 1 && inTurn.every((x) => x.sight === 'seen' && !x.d)
  /** The one under the mouse, or the last one that was open. */
  const chosen = hover ?? q.get('at'), lit = useMemo(() => { const k = chosen ? known.get(chosen) : undefined; return new Set(k ? sight(k).keys() : []) }, [chosen, known, sight])

  const marks = useMemo((): Mark[] => order.flatMap((id) => {
    const k = known.get(id)!
    if ((shownOnly && visitOf.get(id)?.id !== shownOnly) || !k.where || k.floor?.value.key !== floor?.key) return []
    return [spots.mark({ id, at: k.where.value, deg: k.look?.value ?? null, field: fieldOf(k.p).h, byHand: placedByHand(k.p), margin: k.where.margin, label: `${k.when ? shortText(k.when.value, lang) : t('No date')}. ${k.where.how === 'over-model' ? t('Laid over the model') : k.where.from === 'person' ? t('Put by hand') : k.where.how === 'walk' ? t('By its hour, along the walk') : t('As the phone says')}` }, !!shownOnly)]
  }), [order, known, floor, lang, t, shownOnly, visitOf, spots.mark])

  const saidBox = useRef<HTMLDivElement>(null); useFocusLeft(saidBox, last)
  const hadAt = useMemo(() => { const m = placing ? marks.find((x) => x.id === placing) : undefined; return m ? { at: m.at, deg: m.deg } : null }, [placing, marks])
  // What joins the levels, and what the models have that nobody has spoken of.
  const found = useMemo(() => foundIn(floors.flatMap((f) => { const p = planOf(f); return p.elements.length ? [{ level: f.key, stream: '', plan: p }] : [] }), said0), [floors, planOf, said0])
  const one = joined.find((c) => c.id === join), [joining, setJoining] = useState<Joining | null>(null)
  const joins = useMemo((): JoinMark[] => [...joined.flatMap((c) => c.at.filter((s) => s.floor.key === floor?.key).map((s) => ({ id: c.id, at: { x: s.x, y: s.y }, code: c.code, type: c.type, out: !!c.out }))), ...found.flatMap((f) => f.at.filter((s) => s.level === floor?.key).map((s) => ({ id: f.id, at: { x: s.x, y: s.y }, code: f.code, type: f.type ?? 'lift' as const, out: false, pale: true as const })))], [joined, found, floor])
  const tellAll = async (what: Parameters<typeof tellRows>[3], text: string): Promise<boolean> => { const id = await tellRows(project.id, loadPerson(), 'person', what); setFailed(id ? '' : t('It could not be saved, and nothing changed. Try again.')); if (id) { stay.current = true; setLast({ text, undo: () => untellRows(project.id, id) }) } return !!id }
  const [naming, setNaming] = useState(false)
  /** Photos of a visit being picked, to give several their level at once. */
  const [some, setSome] = useState<{ visit: string; ids: ReadonlySet<string> } | null>(null)
  const startJoin = (v: Joining): void => { setLast(null); setJoining(v); ask({ join: null, wall: null, spot: null, room: null }) }
  const pressJoin = (id: string): void => { const f = found.find((x) => x.id === id); if (f) startJoin(joiningOf(f)); else ask({ join: id, wall: null, spot: null, room: null, at: null }) }
  const keepJoin = async (): Promise<void> => {
    if (!joining?.type) return
    const { id, type, ...rest } = joining, v = { ...rest, type, code: rest.code.trim() }, was = joined.find((c) => c.id === id), to = id ?? `cn${crypto.randomUUID()}`
    if (await tellAll([was ? { id: to, kind: 'connector', set: v } : newConnector(to, v)], t('“{{name}}” is saved', { name: v.code }))) { setJoining(null); ask({ join: to }) }
  }
  /** A photo said to be at a stair, a lift or a zone. The last one used goes first. */
  const lastAt = useMemo(() => proofs.flatMap((p) => linksOf(p).filter((l) => l.value.to === 'connector')).sort((a, b) => (a.at < b.at ? 1 : -1)).map((l) => l.value.id), [proofs])
  const nearby = floor ? joined.flatMap((c) => c.at.filter((s) => s.floor.key === floor.key).map((s) => ({ c, s }))).sort((a, b) => { const n = (id: string): number => { const i = lastAt.indexOf(id); return i < 0 ? 1e9 : i }; return n(a.c.id) - n(b.c.id) }) : []
  /** One that is taken back is the one in the hand again, not the next. From its own page there is nothing in the hand. */
  const again = (id: string): (() => void) | undefined => (home.current ? undefined : () => placeNext(id))
  /** On to another photo, and the plan to the level that one is on. */
  const placeNext = (id: string | null): void => { setPlacing(id); const f = id && known.get(id)?.floor; if (f && f.value.key !== floor?.key) ask({ floor: f.value.key }, true) }
  const putAt = async (c: (typeof joined)[number], s: (typeof c.at)[number]): Promise<void> => {
    if (!placing || !floor) return
    const id = placing, had = known.get(id), rest = waiting(visitOf.get(id)), next = rest[rest.indexOf(id) + 1] ?? null
    if (!(await told(new Map([[id, [{ what: 'where', value: { x: s.x, y: s.y }, d: site.versions[0]?.id ?? '', margin: AT_STOP_M, how: 'at-connector' }, { what: 'link', value: { to: 'connector', id: c.id }, from: 'person' }, ...floorTold(had?.p, floor.key)]]]), t('Photo at {{name}}', { name: c.code }), again(id)))) return
    if (home.current) { stay.current = true; setPlacing(null); ask({ photo: id, at: id }, true) } else placeNext(next)
  }

  const [videos, setVideos] = useState<File[]>([]), filming = useFilming(project.id)
  const add = async (files: File[]): Promise<void> => {
    // A plan dropped here goes on the level that is seen.
    const plans = files.filter((f) => isPlanName(f.name)); if (plans.length) { files = files.filter((f) => !plans.includes(f)); setPapers((l) => [...l, ...plans]) }
    const films = files.filter(isVideo); if (films.length) { files = files.filter((f) => !films.includes(f)); setVideos((l) => [...l, ...films]) }
    // A plan in PNG went in as a photo without a date. It is asked, and nothing is kept until it is answered.
    const is = await Promise.all(files.map(looksDrawn)), drawings = files.filter((_, i) => is[i]); if (drawings.length) { files = files.filter((_, i) => !is[i]); setLikePlan((l) => [...l, ...drawings]) }
    if (!files.length) return
    setLast(null); setFailed('')
    await startTaking(project.id, files, loadPerson())
  }
  const choose = useChoose((f) => void add(f))
  // Photos that are here and were never seen, because nothing opened them the day they came: now something does.
  useEffect(() => { if (all !== 'loading' && !busy && !isFilming(project.id)) void startMending(project.id, proofs) }, [all, proofs, busy, project.id])
  const unopened = !!taking?.later.length, missed = useRef(proofs); missed.current = proofs
  // What opens them did not come for the network, and it is back.
  useEffect(() => { if (net && unopened && !busy) void startMending(project.id, missed.current, true) }, [net]) // eslint-disable-line react-hooks/exhaustive-deps
  const laidScans = useMemo(() => allLaid.filter((o) => o.storey === floor?.key && !o.tilt && isScanFile(o)).map((o) => ({ name: o.name, proof: o.proof, page: o.page, pairs: o.pairs, doc: docOf(o) })).reverse(), [allLaid, floor?.key])
  const laidElse = useMemo(() => allLaid.filter((o) => o.storey !== floor?.key && !o.tilt).map((o) => ({ name: o.name, proof: o.proof, page: o.page, pairs: o.pairs })), [allLaid, floor?.key])
  const paperInput = useRef<HTMLInputElement>(null)
  const remap = async (what: (m: SiteMap) => Partial<SiteMap>): Promise<boolean> => { const ok = await setMap(project.id, (m) => mapOut(m, what(mapIn(m, resolve)), resolve, textOf)); setFailed(ok ? '' : t('It could not be saved, and nothing changed. Try again.')); return ok }
  const own = useMemo(() => allGrounds(map === 'loading' ? [] : map?.own), [map])
  const toOwn = (): void => openWorkspace(ownPath(project.id))
  const dropOwn = (g: OwnGround): void => { const shared = sharedGrounds().some((x) => x.url === g.url); void remap((m) => ({ own: (m.own ?? []).filter((x) => x.id !== g.id), base: m.base?.id === g.id ? null : m.base })).then((ok) => { if (!ok) return; shareGround(g, false); setLast({ text: t('{{name}} is not among the maps any more', { name: g.name }), undo: () => { if (shared) shareGround(g, true); return remap((m) => ({ own: [...(m.own ?? []), g], base: m.base ?? (map !== 'loading' && map?.base?.id === g.id ? map.base : null) })) } }) }) }
  const lost = (n: number): string => many('{{n}} piece of the ground did not come, and its place is blank./{{n}} pieces of the ground did not come, and their place is blank.', n)
  const seen = useRef<Seen | null>(null), [printing, setPrinting] = useState(false)
  const onPaper = async (paper: 'A4' | 'A3'): Promise<Printed> => {
    if (!plan || !floor || !seen.current) throw new Error('no plan')
    const byHour = marks.filter((m) => known.get(m.id)?.where?.how === 'walk').length, { printPlan } = await import('./print'), under = map !== 'loading' && frame && map?.base ? sourceOf(map.base.id, own, false) : null, days = marks.flatMap((m) => known.get(m.id)?.when?.value.slice(0, 10) ?? []).sort(), day = (d: string): string => new Date(`${d}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' })
    return printPlan({
      plan, marks, places, room: asked?.id ?? null, wall, sheets: laidAll, lands, maps: brought.maps, seen: seen.current, frame, source: under, opacity: (map !== 'loading' && map?.base?.opacity) || 1, paper, lang,
      title: `${project.name} · ${floor.name || floor.key}`, date: new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }),
      under: [marks.length ? `${many('{{n}} photo/{{n}} photos', marks.length)}${days.length ? ` · ${[...new Set([day(days[0]), day(days[days.length - 1])])].join(' – ')}` : ''}` : '', site.versions.filter((d) => !site.without.some((x) => x.d.id === d.id)).map((d) => d.fileName).join(', ')].filter(Boolean).join(' · '),
      north: t('N'), noNorth: t('The north is not known: this model has no place on the map.'), metres: (m) => metres(m, lang),
      notes: (scale, missing, came) => [t('At {{scale}} when it is printed on {{paper}} at its real size.', { scale, paper }), ...(marks.length ? [t('Sharp cone: put by hand. Cone that fades: what the phone said. Ring: nobody knows which way it looks.')] : []), ...(byHour ? [many('{{n}} photo is where its hour puts it, along a walk drawn by hand./{{n}} photos are where their hour puts them, along a walk drawn by hand.', byHour)] : []), ...chains.filter((c) => c.now.on && !faced.length).map((c) => t('Plan laid on it: {{name}}.', { name: c.now.name }) + (seenDay && c.doubt ? ` ${doubtText({ o: c.now, doubt: c.doubt, who: c.who }, t)}` : ` ${sinceText(c.now, t, (d) => shortText(d, lang))}.`)), ...(missing ? [lost(missing)] : []), ...(came ? [[...new Set([under?.attribution, ...brought.maps.map((x) => x.source.attribution)].filter(Boolean))].join(' · ')] : []), ...brought.drawings.filter((d) => brought.sheets.some((x) => x.id === d.id)).map((d) => t('Plan laid on it: {{name}}.', { name: d.name })), ...allLand.filter((l) => lands.some((x) => x.id === l.id && x.n)).map((l) => (l.from ? `${l.name}: ${l.from.host}, ${day(l.at.slice(0, 10))}` : l.name)), t('Made with IFC Viewer Online')],
    })
  }
  // Reading a plan takes some seconds: it is said, and another one waits its turn.
  const [reading, setReading] = useState('')
  const newPaper = async (f: File | undefined): Promise<void> => {
    if (!f || reading) return
    setReading(f.name); setLast(null)
    try { await bringPaper(f) } catch (e) { setFailed(noPaperText(t, lateOf(e) ?? 'broken')) } finally { setReading('') }
  }
  // Several at once: one after another, each one with its level.
  const [papers, setPapers] = useState<File[]>([])
  const [likePlan, setLikePlan] = useState<File[]>([])
  useEffect(() => { const take = (): void => { const l = plansFor(project.id), v = l.filter(isVideo); if (v.length) setVideos((x) => [...x, ...v]); const p = l.filter((f) => !isVideo(f) && isPlanName(f.name)), q = l.filter((f) => !isVideo(f) && !isPlanName(f.name)); if (p.length) setPapers((x) => [...x, ...p]); if (q.length) setLikePlan((x) => [...x, ...q]) }; take(); return onPlans(take) }, [project.id])
  useEffect(() => { if (!papers.length || reading || laying || !site.whole) return; if (!floors.length) { setNaming(true); return } if (naming) return; const [f, ...rest] = papers; setPapers(rest); void newPaper(f) }, [papers, reading, laying, naming, floors.length, site.whole]) // eslint-disable-line react-hooks/exhaustive-deps
  const bringPaper = async (f: File): Promise<void> => {
    setFailed(''); const got = isPaperFile(f) ? await takePaper(project.id, f, loadPerson()).catch(() => 'broken' as const) : 'not-one'
    if (typeof got === 'string') { setFailed(noPaperText(t, got)); return }
    const twin = allLaid.find((o) => o.proof === got.id); if (twin && !(typeof got.paper === 'object' && got.paper.pages > 1)) { setFailed(t('{{name}} is on the plan already.', { name: twin.name })); return }
    const same0 = allSheetsHere.find((o) => o.loose && o.proof === got.id); if (same0) { sayLong(same0); return }
    // The same file again is another page of it, and not a new version of itself.
    const old = twin ? undefined : olderOf(allLaid, f.name, floor?.key ?? ''), on = old && floors.find((x) => x.key === old.storey)
    if (old && on) {
      const now = old.page === 1 ? got.paper : await paperOf(got.id, f.name, old.page), was = await paperOf(old.proof, old.name, old.page), same = typeof now === 'object' && typeof was === 'object' && !old.tilt ? inherit(old.pairs, was.lines, now.lines, planOf(on)) : null
      if (same) { await follow(old, { id: crypto.randomUUID(), proof: got.id, name: f.name, page: old.page, pairs: same.pairs, storey: old.storey, d: site.versions[0]?.id ?? '', opacity: old.opacity, on: old.on, doc: docOf(old), ...dated(f.name), at: new Date().toISOString(), by: loadPerson() }, same.share); return }
      if (old.storey === floor?.key) { // Each scan has its own zero: where the one before went says nothing, and it finds its place by its walls.
        const there = typeof now === 'object' && !now.scan; setLaying({ id: null, proof: got.id, name: f.name, page: typeof now === 'object' ? old.page : 1, pairs: there ? old.pairs : [], tilt: there ? old.tilt : undefined, doc: docOf(old) }); return }
    }
    const like = namedIn(f.name, floors); if (like && like.key !== floor?.key) ask({ floor: like.key }, true)
    const used = new Set(allLaid.flatMap((o) => (o.proof === got.id ? [o.page] : []))), pages = typeof got.paper === 'object' ? got.paper.pages : 1
    setLaying({ id: null, proof: got.id, name: f.name, page: Array.from({ length: pages }, (_, i) => i + 1).find((n) => !used.has(n)) ?? 1, pairs: [], ...(twin ? { also: twin.page } : {}) })
  }
  const sayLong = (o: Over): void => { if (o.storey !== floor?.key) ask({ floor: o.storey }, true); setLaying({ id: o.id, proof: o.proof, name: o.name, page: o.page, pairs: [] }) }
  /** Nobody knows a length of it: it stays on its level, and nothing is measured on it. */
  const keepLoose = async (): Promise<void> => {
    if (!laying || !floor) return
    const one: Over = { id: crypto.randomUUID(), proof: laying.proof, name: laying.name, page: laying.page, pairs: [], loose: true, opacity: 1, on: true, storey: floor.key, d: '', at: new Date().toISOString(), by: loadPerson() }
    if (await remap((m) => ({ over: [...(m.over ?? []), one] }))) { setLaying(null); setLast({ text: t('{{name}} is on {{floor}}, without measures', { name: one.name, floor: floor.name || floor.key }), undo: () => remap((m) => ({ over: (m.over ?? []).filter((o) => o.id !== one.id) })) }) }
  }
  /** It says that it did it, why, and from when it counts: one that is older goes before. */
  const follow = async (old: Over, one: Over, share: number): Promise<void> => {
    let twin = false
    if (!(await remap((m) => { twin = !!m.over?.some((o) => o.proof === one.proof && o.page === one.page && o.storey === one.storey); return twin ? {} : { over: [...(m.over ?? []), one] } }))) return
    if (twin) { setFailed(t('{{name}} is on the plan already.', { name: one.name })); return }
    ask({ floor: one.storey }, true)
    setLast({ text: `${old.since && sinceOf(one) < old.since ? t('{{name}} goes where {{old}} was, as an older version: {{n}} % of its corners agree.', { name: one.name, old: old.name, n: Math.floor(share * 100) }) : t('{{name}} goes where {{old}} was: {{n}} % of its corners agree.', { name: one.name, old: old.name, n: Math.floor(share * 100) })} ${sinceText(one, t, (d) => shortText(d, lang))}.`, undo: () => remap((m) => ({ over: (m.over ?? []).filter((o) => o.id !== one.id) })) })
  }
  const keepLaid = async ({ page, pairs, tilt, doc, fit }: { page: number; pairs: Pair[]; tilt?: true; doc?: string; fit?: number }): Promise<boolean> => {
    if (!laying || !floor) return false
    const had = allSheetsHere.find((o) => o.id === laying.id), { loose: _none, fit: _old, ...was } = had ?? { loose: undefined, fit: undefined }, one: Over = { /** With nothing under it there is nothing to let through. */ opacity: !isScanFile(laying) && (planOf(floor).lines.length || chains.length) ? 0.6 : 1, on: true, ...(doc ? { doc, ...dated(laying.name) } : {}), ...was, id: had?.id ?? crypto.randomUUID(), proof: laying.proof, name: laying.name, page, pairs, tilt, ...(fit ? { fit } : {}), storey: floor.key, d: site.versions[0]?.id ?? '', at: new Date().toISOString(), by: loadPerson(), ...(had && !had.d && had.pairs.length > 1 && !had.tilt && !tilt && site.versions.length ? { was: had.was ?? had.pairs } : {}) }
    const ok = await remap((m) => ({ over: had ? (m.over ?? []).map((o) => (o.id === one.id ? one : o)) : [...(m.over ?? []), one] }))
    if (ok) { const off = offText(one, many, t, lang); setLaying(null); setLast({ text: [t('{{name}} is laid on {{floor}}', { name: one.name, floor: floor.name || floor.key }), off].filter(Boolean).join('. '), undo: () => remap((m) => ({ over: (m.over ?? []).flatMap((o) => (o.id !== one.id ? [o] : had ? [had] : [])) })) }) }
    return ok
  }
  // The model came after the drawings: what was put on them is in the metres of before.
  const early = site.versions.length && site.whole ? allLaid.find((o) => o.storey === floor?.key && !o.d && o.pairs.length > 1) : undefined
  const carry = useMemo((): { o: Over; x: Carried } | null => {
    if (!floor || !site.versions.length || !site.whole || said === 'loading' || map === 'loading') return null
    const since = official(project).reduce((a, d) => (a && a < d.at ? a : d.at), '')
    for (const o of allLaid) {
      const c = o.was && o.storey === floor.key ? carryOf(o.was, o.pairs) : null; if (!c) continue
      const x = carried(c, { ids: floor.ids, floorOf: (p) => storeyOf(p, floors)?.value.key ?? null }, proofs, map, said.rows, since, site.versions[0].id); if (!nothingIn(x)) return { o, x }
    }
    return null
  }, [floor, floors, site.versions, site.whole, said, map, allLaid, proofs, project.deliveries])
  const forget = (id: string) => (m: SiteMap): Partial<SiteMap> => ({ over: (m.over ?? []).map((o) => { if (o.id !== id) return o; const { was: _w, ...rest } = o; return rest }) })
  const answerCarry = async (yes: boolean): Promise<void> => {
    if (!carry) return
    const { o, x } = carry, had = map === 'loading' ? [] : map?.zones ?? [], back = (m: SiteMap): Partial<SiteMap> => ({ over: (m.over ?? []).map((y) => (y.id === o.id ? { ...y, was: o.was } : y)), ...(yes && x.zones.length ? { zones: (m.zones ?? []).map((z) => (x.zones.some((y) => y.id === z.id) ? had.find((y) => y.id === z.id) ?? z : z)) } : {}) })
    if (!yes) { if (await remap(forget(o.id))) setLast({ text: t('They stay where they were'), undo: () => remap(back) }); return }
    const by = loadPerson(), a = x.photos.size ? await say(project.id, by, new Map([...x.photos].map(([p, l]) => [p, l.map((s) => saidOut(s, textOf))]))) : '', b = a === null ? null : x.rows.length ? await tellRows(project.id, by, 'person', x.rows) : ''
    const undo = async (): Promise<boolean> => (!a || (await unsay(project.id, a))) && (!b || (await untellRows(project.id, b)))
    // All of it or nothing: half of the things on each side would be worse than none.
    if (b === null || !(await remap((m) => ({ ...forget(o.id)(m), ...(x.zones.length ? { zones: (m.zones ?? []).map((z) => x.zones.find((y) => y.id === z.id) ?? z) } : {}) })))) { await undo(); setFailed(t('It could not be saved, and nothing changed. Try again.')); return }
    if (a) forgetTaking(project.id)
    setLast({ text: t('They went with {{name}}', { name: o.name }), undo: async () => (await undo()) && remap(back) })
  }
  const dropLaid = (o: Over): void => { void remap((m) => ({ over: (m.over ?? []).filter((x) => x.id !== o.id) })).then((ok) => { if (ok) setLast({ text: t('{{name}} is not on the plan any more', { name: o.name }), undo: () => remap((m) => ({ over: [...(m.over ?? []), o] })) }) }) }
  // Data with a place of its own goes over every floor.
  const allLand = useMemo(() => (map === 'loading' ? [] : map?.land ?? []), [map]), around = useMemo(() => (plan ? buildingOf(plan) : null), [plan]), { lands, bad } = useLands(allLand, frame, plan?.origin ?? null, around), brought = useBrought(said === 'loading' ? undefined : said.rows, own, frame), laidAll = useMemo(() => [...sheets, ...brought.sheets], [sheets, brought.sheets])
  const dropLand = (l: Land): void => { void remap((m) => ({ land: (m.land ?? []).filter((x) => x.id !== l.id) })).then((ok) => { if (ok) setLast({ text: t('{{name}} is not on the plan any more', { name: l.name }), undo: () => remap((m) => ({ land: [...(m.land ?? []), l] })) }) }) }
  /** Over the next one of its floor. */
  const liftLaid = (doc: string): void => void remap((m) => ({ over: lift(m.over ?? [], doc) }))
  /** From the camera: one after another, each one kept before the next. `like`: the photo it repeats. */
  const shots = useRef(Promise.resolve()), lastShot = useRef(''), [raise, setRaise] = useState('')
  const wrong = async (): Promise<void> => { setCamera(null); await shots.current; const id = lastShot.current; if (id) { setRaise(id); ask({ photo: id, at: id }, true) } }
  const shot = (f: File, like: Proof | null): void => {
    shots.current = shots.current.then(async () => {
      const got = await takePhotos(project.id, [f], loadPerson(), () => undefined), id = got.ids[0]
      if (!id || got.noRoom.length) { setFailed(t('The photo could not be kept: there is no room in this browser.')); return }
      lastShot.current = id
      if (like && await told(new Map([[id, repeats(like, known.get(like.id)?.floor?.how === 'over-model' ? known.get(like.id)!.floor!.value.key : undefined)]]), t('Photo repeated'))) ask({ photo: id, at: id }, true)
    }).catch(() => setFailed(t('The photo could not be kept: there is no room in this browser.')))
  }
  // Seen once: the next time, the page says nothing of them.
  useEffect(() => () => forgetTaking(project.id), [project.id])

  /** `back`: once it is undone. */
  const told = async (what: Parameters<typeof say>[2], text: string, back?: () => void): Promise<boolean> => { const id = await say(project.id, loadPerson(), new Map([...what].map(([p, l]) => [p, l.map((s) => saidOut(s, textOf))]))); setFailed(id ? '' : t('It could not be saved, and nothing changed. Try again.')); if (id) { forgetTaking(project.id); setLast({ text, undo: async () => { const ok = await unsay(project.id, id); if (ok) back?.(); return ok } }) } return !!id }
  /** From the scan that has it inside, on the floor where the scan is. */
  const seatSaid = (o: Over, id: string, s: Seat | null): [string, Parameters<typeof say>[2] extends ReadonlyMap<string, infer X> ? X : never] => [id, [...(s ? [{ what: 'where' as const, value: s.at, d: o.d, margin: s.margin, how: 'in-scan' as const }, ...(s.look === null ? [] : [{ what: 'look' as const, value: s.look, margin: s.degrees, how: 'in-scan' as const }])] : []), ...floorTold(known.get(id)?.p, o.storey)]]
  const bringInside = async (o: Over, l: readonly Brought[]): Promise<void> => {
    setLast(null); setFailed('')
    const files = new Map<File, { id: string; x: Brought }>(); let bad = 0
    for (const x of l) try { const b = await x.photo.read(), id = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer())), (n) => n.toString(16).padStart(2, '0')).join(''); files.set(new File([b], x.name, { type: x.photo.type }), { id, x }) } catch { bad++ }
    const had = new Set(missed.current.map((p) => p.id)); if (files.size) await startTaking(project.id, [...files.keys()], loadPerson(), (f) => readingOf(files.get(f)!.x.photo))
    const now = new Map((await evidenceOf(project.id)).proofs.map((p) => [p.id, p])), its = [...files.values()].filter((f) => now.has(f.id)), fresh = its.filter((f) => !had.has(f.id)).map((f) => f.id), said = its.filter((f) => mayPlace(now.get(f.id)))
    if (its.length) await told(new Map(said.map((f) => seatSaid(o, f.id, f.x.seat))), many('{{n}} photo brought from {{name}}/{{n}} photos brought from {{name}}', its.length, { name: o.name }), () => { if (fresh.length) void dropProofs(project.id, fresh) })
    const lost = bad + files.size - its.length; if (lost) setFailed(many('{{n}} photo of the scan could not be brought/{{n}} photos of the scan could not be brought', lost))
  }
  const moveInside = async (o: Over, l: ReadonlyMap<string, Seat>): Promise<void> => { await told(new Map([...l].map(([id, s]) => seatSaid(o, id, s))), many('{{n}} photo put where the scan is/{{n}} photos put where the scan is', l.size)) }
  const toFloor = (ids: readonly string[], key: string, whole: boolean): Promise<boolean> => told(new Map(ids.map((id) => [id, [{ what: 'storey', value: key, how: whole ? 'whole-visit' : 'by-hand' }]])), many('{{n}} photo to {{floor}}/{{n}} photos to {{floor}}', ids.length, { floor: floors.find((f) => f.key === key)?.name || key }))
  /** The ones of a visit that a walk on this floor would put: with an hour, and not said to be on another floor. The panoramas have a walk of their own, that goes through several. */
  const walkers = (v: Visit | undefined): string[] => (v?.ids ?? []).filter((id) => { const k = known.get(id)!; return !(isWhole(k.p) && roaming(v!).length > 2) && !!k.when && !routed.has(id) && hasHour(k.when.value) && (!k.floor || k.floor.value.key === floor?.key) })
  const loose = (v: Visit): number => walkers(v).filter((id) => { const h = known.get(id)!.where?.how; return h !== 'by-hand' && h !== 'repeated' && h !== 'over-model' && h !== 'in-scan' && !saidOf(known.get(id)!.p, 'walk') }).length
  const walk = async (path: PlanPoint[]): Promise<void> => {
    const ids = walkers(visits.find((v) => v.id === walking)), way = corners(path)
    if (!floor || !ids.length || way.length < 2) return
    const said = { what: 'walk' as const, value: { path: way, storey: floor.key }, d: site.versions[0]?.id ?? '' }, free = ids.filter((id) => !saidOf(known.get(id)!.p, 'where'))
    const n = walkPlaces(ids.map((id) => { const p = known.get(id)!.p; return { ...p, said: [...p.said, { ...said, id: '-', at: '', by: '' }] } }), spotOf).size, stay = free.length - n
    if (await told(new Map(ids.map((id) => [id, [said, ...(saidOf(known.get(id)!.p, 'storey') ? [] : [{ what: 'storey' as const, value: floor.key, how: 'walk' as const }])]])), many('{{n}} photo put along the walk, by its hour. If one is not right, open it and press “Correct”: the ones beside it follow./{{n}} photos put along the walk, by their hour. If one is not right, open it and press “Correct”: the ones beside it follow.', n) + (stay > 0 ? ` ${many('{{n}} stays where the phone says: the walk is less sure, or does not match it./{{n}} stay where the phone says: the walk is less sure, or does not match it.', stay)}` : ''))) setWalking(null)
  }
  const redate = (k: Known, at: string, whole: boolean): Promise<boolean> => {
    const old = k.when?.value
    if (!whole || !old || !hasHour(old)) return told(new Map([[k.p.id, [{ what: 'when', value: at, how: 'by-hand' }]]]), t('Date corrected'))
    // The form has no seconds: what counts is how much it was moved.
    const by = seconds(at) - seconds(`${old.slice(0, 16)}:00`), list = [k.p, ...sameClock(k.p, proofs)]
    return told(new Map(list.map((p) => [p.id, [{ what: 'when', value: later(whenOf(p)!.value, by), how: 'clock-corrected' }]])), many('Clock corrected in {{n}} photo/Clock corrected in {{n}} photos', list.length))
  }
  /** The ones whose floor was said for the whole visit; what was said of one alone stays, unless all were. */
  const movable = (v: Visit): string[] => { const l = v.ids.filter((id) => known.get(id)!.floor?.how === 'whole-visit' || known.get(id)!.floor?.how === 'walk'); return l.length ? l : v.ids }
  const waiting = (v: Visit | undefined): string[] => (v?.ids ?? tray).filter((id) => { const k = known.get(id)!; return !onPlan(k) && !(thingOf(k.p) && things(thingOf(k.p)!)) })
  /** From its own page it goes back there; from a visit it goes on with the next one. */
  const home = useRef(false), /** What was said goes along to the page it goes back to. */ stay = useRef(false)
  const begin = (id: string): void => { home.current = photo === id; const f = known.get(id)?.floor; /* What is told of the ones that came would go with the first press, and the plan would move under the hand. */ forgetTaking(project.id); setLast(null); setPlacing(id); ask({ photo: null, wall: null, spot: null, room: null, at: null, ...(f ? { floor: f.value.key } : {}) }) }
  const put = async (d: Placing): Promise<void> => {
    if (!placing || !floor) return
    const id = placing, had = known.get(id), rest = waiting(visitOf.get(id)), next = rest[rest.indexOf(id) + 1] ?? null
    const ok = await told(new Map([[id, [{ what: 'where', value: d.at, d: site.versions[0]?.id ?? '', margin: 0.5 }, ...(d.deg === null ? [] : [{ what: 'look' as const, value: d.deg, margin: 10 }]), ...floorTold(had?.p, floor.key)]]]), had?.floor && had.floor.value.key !== floor.key ? t('Photo put on {{floor}}', { floor: floor.name || floor.key }) : t('Photo put on the plan'), again(id))
    if (!ok) return
    if (home.current) { stay.current = true; setPlacing(null); ask({ photo: id, at: id }, true) } else placeNext(next)
  }
  useEffect(() => { if (!placing && !walking && !zoning && !joining && !lining) return; const on = (e: KeyboardEvent): void => { if (e.key === 'Escape') { setPlacing(null); setWalking(null); setZoning(null); setJoining(null); setLining(null) } }; addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [placing, walking, zoning, joining, lining])

  const drawZone = (z: Zone | null): void => { setLast(null); setZoning({ id: z?.id ?? null, name: z?.name ?? '', points: z ? z.ring.flatMap((x, i) => (i % 2 ? [] : [{ x, y: z.ring[i + 1] }])) : [] }) }
  const edge = zoning?.points.flatMap((p) => [p.x, p.y]) ?? [], crossed = edge.length > 6 && crosses(edge)
  const keepZone = async (): Promise<void> => {
    if (!zoning || !floor || edge.length < 6 || crossed || !zoning.name.trim()) return
    const had = map === 'loading' ? undefined : map?.zones?.find((z) => z.id === zoning.id), one: Zone = { id: had?.id ?? crypto.randomUUID(), name: zoning.name.trim(), storey: floor.key, ring: edge, d: site.versions[0]?.id ?? '', at: new Date().toISOString(), by: loadPerson() }
    if (await remap((m) => ({ zones: had ? (m.zones ?? []).map((z) => (z.id === one.id ? one : z)) : [...(m.zones ?? []), one] }))) { stay.current = true; setZoning(null); ask({ room: one.id, wall: null, spot: null, at: null }); setLast({ text: t('{{name}} is on the plan', { name: one.name }), undo: () => remap((m) => ({ zones: (m.zones ?? []).flatMap((z) => (z.id !== one.id ? [z] : had ? [had] : [])) })) }) }
  }
  const keepAxis = async (made: HandAxis): Promise<void> => { const id = lining!.id ?? crypto.randomUUID(); if (await tellAll([{ id, kind: 'axis', set: made }], t('The axis is on the plan'))) { setLining(null); setAxisId(id) } }
  const dropZone = (id: string): void => { const had = map === 'loading' ? undefined : map?.zones?.find((z) => z.id === id); if (had) void remap((m) => ({ zones: (m.zones ?? []).filter((z) => z.id !== id) })).then((ok) => { if (ok) { stay.current = true; ask({ room: null }); setLast({ text: t('{{name}} is not on the plan any more', { name: had.name }), undo: () => remap((m) => ({ zones: [...(m.zones ?? []), had] })) }) } }) }

  /** The panoramas of a visit that are in no walk yet. */
  const roaming = (v: Visit): Proof[] => v.ids.flatMap((id) => { const k = known.get(id)!; return !routed.has(id) && isWhole(k.p) && k.when && hasHour(k.when.value) ? [k.p] : [] })
  const trip = routes.find((r) => r.id === q.get('walk')), sets = useMemo(() => readSets(said0), [said0])
  const makeWalk = async (v: Visit): Promise<void> => {
    const id = `rt${crypto.randomUUID()}`, shots = shotsOf(roaming(v)), set = begun(v.day, sets.find((s) => s.day === v.day)?.id ?? null, shots)
    if (!(await tellAll([{ id, kind: 'route', set }], many('Walk of {{n}} panorama/Walk of {{n}} panoramas', shots.length)))) return
    ask({ walk: id, at: shots[0].proof, wall: null, spot: null, room: null, join: null, photo: null })
    const still = await stopsOf(shots); if (still) void tellRows(project.id, '', 'deduced', [{ id, kind: 'route', set: { still } }])
  }
  const openWalk = (id: string, first?: string): void => ask({ walk: id, at: first ?? null, with: null, wall: null, spot: null, room: null, join: null, photo: null, report: null })
  const nextVideo = (): void => setVideos((l) => l.slice(1))
  const shoot = (f: File, v: Parameters<typeof film>[0]['video'], id: string, began: string, had: Walked | null): void => {
    nextVideo(); setFailed(''); const day = (had?.video?.began ?? began).slice(0, 10)
    if (had) openWalk(had.id)
    void film({ projectId: project.id, by: loadPerson(), name: f.name, id, video: v, began, set: sets.find((s) => s.day === day)?.id ?? null, had, stops: stopsOf, onWalk: openWalk })
  }
  /** What counted the day of a walk: the set that was fixed then, or what had come by that day. */
  const countedOn = useCallback((w: Walked): Delivery[] => { const set = sets.find((s) => s.id === w.set); return set ? set.sides.flatMap((s) => project.deliveries.filter((d) => d.id === s.delivery)) : setAt(project, w.day).flatMap((s) => s.d ?? []) }, [sets, project])
  const roundHours = useCallback((r: Walked): [string, string] | null => { const h = [r.shots[0], r.shots[r.shots.length - 1]].map((s) => known.get(s.proof)?.when?.value ?? ''); return h.every((x) => x && hasHour(x)) ? [h[0], h[1]] : null }, [known])
  const tripOthers = useMemo(() => (trip ? besides(trip, routes).filter((x) => !sameRound(roundHours(x), roundHours(trip))) : []), [trip, routes, roundHours])
  const tripRooms = useMemo((): Floors => {
    const floorOf = (level: string): Floor | undefined => floors.find((f) => f.ids.includes(level))
    // Of two outlines around the same point, the smaller is the room.
    return { floorOf: (level) => floorOf(level)?.key, roomOf: (level, x, y) => { const f = floorOf(level); return f ? site.roomsOn(f).filter((p) => isIn(p, { x, y }, 0)).sort((a, b) => areaOf(a.ring) - areaOf(b.ring))[0]?.id ?? null : null } }
  }, [floors, site])
  const tripBetween = useCallback((other: Walked) => {
    const l = trip ? [other, trip].sort((a, b) => (a.day < b.day ? -1 : 1)).map((w) => new Map(countedOn(w).map((d) => [streamOf(d), d.id]))) : [], label = (id: string): string => project.deliveries.find((d) => d.id === id)?.label ?? ''
    return { came: l.length ? changedBetween(l[0], l[1]) : null, text: (c: { stream: string; from: string | null; to: string | null }) => `${sideName(r, project, c.stream)}: ${c.from && c.to ? `${label(c.from)} → ${label(c.to)}` : c.to ? t('{{label}}, new', { label: label(c.to) }) : t('no longer there')}` }
  }, [trip, countedOn, project, r, t])
  const tripModels = useMemo(() => {
    const set = trip && sets.find((s) => s.id === trip.set), moves = set && movesOf(set), that = trip ? countedOn(trip) : []
    return { versions: that.length ? that : site.versions, now: !that.length, name: set?.name ?? null, move: moves && that.length ? (s: string) => moves.get(s) ?? null : site.models.move }
  }, [trip, sets, countedOn, site.versions, site.models.move])

  // The report of a visit: what is known of each photo, as it would be said.
  const reported = visits.find((v) => v.id === q.get('report')), noteOf = (p: Proof): string => saidOf(p, 'note')?.value.trim() ?? ''
  /** A platform has no rooms: near the foot of a stair or an escalator, that is what everybody calls it by. */
  const besideOf = (k: Known): string | null => {
    const w = k.where?.value, key = k.floor?.value.key; if (!w || !key) return null
    const l = joined.flatMap((c) => c.at.filter((s) => s.floor.key === key).map((s) => ({ c, d: Math.hypot(s.x - w.x, s.y - w.y) }))).sort((a, b) => a.d - b.d)[0]
    if (!l || l.d > AT_STOP_M) return null
    const off = k.where!.margin
    // A place worked out from the hour is not a fact: whoever signs the report has to see how far off it may be.
    return isBeside(l.d, k.where!) ? t('Next to {{name}}', { name: l.c.code }) : t('Perhaps near {{name}}', { name: l.c.code }) + (off === null ? '' : `: ${t('it may be off by {{m}}', { m: metres(off, lang) })}`)
  }
  const shownName = (p: Proof): string | null => { const l = thingSaid(p); return l && (things(l.id)?.name ?? l.name ?? null) }
  const shownIn = (v: Visit): ShownPhoto[] => v.ids.filter((id) => !routed.has(id)).map((id) => { const k = known.get(id)!, at = linksOf(k.p).find((l) => l.value.to === 'connector'), c = at && joined.find((x) => x.id === at.value.id), r = roomsOf(k)[0]; return { id, at: k.when && hasHour(k.when.value) ? k.when.value : null, note: noteOf(k.p), level: k.floor?.value.key ?? null, place: c ? c.code : r ? (r.sure ? r.p.name : t('{{room}}, or just beside it', { room: r.p.name })) : besideOf(k) ?? shownName(k.p), placed: !!k.where, ...(k.floor?.how === 'only-storey' ? { guess: true as const } : {}), ...(k.where?.how === 'by-hand' || k.where?.how === 'at-connector' || k.where?.how === 'over-model' || k.where?.how === 'in-scan' ? { hand: true as const } : {}) } })
  /** The pieces nearest to a photo: which one it shows is chosen among them. */
  const unsaid = thing ? [...order].reverse().filter((id) => { const k = known.get(id)!; return !k.where && !thingOf(k.p) && !routed.has(id) }) : [], [every, setEvery] = useState(false); useEffect(() => setEvery(false), [thing])
  const shown = thing ? inTurn.filter(({ k }) => thingOf(k.p) === thing).length : 0
  const toThing = (x: Found): void => { const l = things(x.id)?.lines ?? [], xs = l.filter((_, i) => i % 2 === 0), ys = l.filter((_, i) => i % 2 === 1), to = l.length ? { x: (xs.reduce((a, v) => Math.min(a, v), Infinity) + xs.reduce((a, v) => Math.max(a, v), -Infinity)) / 2, y: (ys.reduce((a, v) => Math.min(a, v), Infinity) + ys.reduce((a, v) => Math.max(a, v), -Infinity)) / 2 } : null; setUnder([]); ask({ wall: x.g, floor: (x as (typeof allThings)[number]).floor, spot: null, room: null, at: null }); if (to) { setPressed(axes.length ? to : null); setGoing(to) } }
  const nearThings = (k: Known): Array<{ id: string; name: string }> => {
    if (!k.where || !eachPlans.length) return []
    const l = eachPlans.flatMap((p) => { const [x0, y0] = p.origin, at = { x: k.where!.value.x - x0, y: k.where!.value.y - y0 }, far = p.elements.map(() => Infinity); p.of.forEach((e, i) => { far[e] = Math.min(far[e], awayFrom(p.lines.subarray(i * 4, i * 4 + 4), at)) }); return p.elements.map((e, i) => ({ id: `${streamFor(e.d)}|${e.g}`, name: [e.n || t('Element without a name'), kindText(lang, e.c), e.part].filter(Boolean).join(' · '), far: far[i] })) })
    return l.filter((x) => x.far <= 2 * BESIDE_M).sort((a, b) => a.far - b.far).slice(0, 30)
  }
  /** With its name and its place of now: the model may move it, or lose it, and what was seen was seen there. */
  const wasOf = (of: string): Was => { const x = things(of), a = x?.lines.length ? nearestAxis(axes, [x.lines[0], x.lines[1]]) ?? axes[0] : undefined, s = a && spanOf(a.axis, x!.lines); return { ...(x ? { name: x.name } : {}), ...(s ? { along: [saidAt(a.axis, s.from).says, saidAt(a.axis, s.to).says, s.off] } : {}) } }
  const sayThing = (id: string, of: string | null): Promise<boolean> => told(new Map([[id, [{ what: 'link', value: { to: 'element', id: of ?? '', ...(of ? wasOf(of) : {}) }, from: 'person' }]]]), of ? t('It is said what the photo shows') : t('It is not said any more what the photo shows'))
  const settledIn = (p: Proof): { settled?: number } => { const v = saidOf(p, 'settled')?.value, at = v ? visitOf.get(v) : undefined, i = at ? visits.findIndex((x) => x.id === at.id) : -1; return i < 0 ? {} : { settled: i } }
  const levelOf = (p: Proof): Level | undefined => { const v = saidOf(p, 'level')?.value; return LEVELS.find((x) => x === v) }, sayLevel = (ids: string[], v: Level | ''): void => { void told(new Map(ids.map((id) => [id, [{ what: 'level', value: v }]])), v ? t('It is said how serious it is') : t('It is not said any more how serious it is')) }
  const settle = (ids: string[], yes: boolean): void => { if (reported) void told(new Map(ids.map((id) => [id, [{ what: 'settled', value: yes ? reported.ids[0] : '' }]])), yes ? t('It is solved') : t('It is watched again')) }
  const inspection = useMemo(() => (reported ? inspected(proofs.map((p) => ({ id: p.id, note: noteOf(p), of: thingOf(p), at: known.get(p.id)?.where?.value ?? null, ...settledIn(p), level: levelOf(p), ...((): { was?: Was } => { const l = thingSaid(p); return l?.name || l?.along ? { was: { name: l.name, along: l.along } } : {} })() })), visits, reported, axes, things, t, lang, eachPlans.length > 0 || site.versions.length > 0) : []), [reported, proofs, known, visits, axes, things, t, lang]) // eslint-disable-line react-hooks/exhaustive-deps
  const tellVisit = async (photo: string, set: { text?: string; after?: string[]; off?: boolean; sign?: string }): Promise<string | null> => { const id = await tellRows(project.id, loadPerson(), 'person', [{ id: visitRow(photo), kind: 'visit', set: { photo, ...set } }]); setFailed(id ? '' : t('It could not be saved, and nothing changed. Try again.')); return id }
  const inReport = reported?.ids.join(), written = useMemo(() => writtenOf(said0, new Set(inReport?.split(',') ?? [])), [said0, inReport]), signature = useMemo(() => signedBy(said0, new Set(inReport?.split(',') ?? [])), [said0, inReport]), signedOver = useMemo(() => wroteAfter(said0, new Set(inReport?.split(',') ?? [])), [said0, inReport]), addedText = useMemo(() => newAfter(said0, new Set(inReport?.split(',') ?? [])).join(' '), [said0, inReport]), offReport = useMemo(() => offOf(said0, new Set(proofs.map((p) => p.id))), [said0, proofs])

  const onHand = !!placing || !!walking || !!zoning || !!joining || !!lining
  // What was just said belongs to the place where it was said.
  /** One thing is open: what is said of all the photos waits. */
  const inPlace = !open && !trip && !reported && !onHand && !wall && !asked ? spots.place : null, aside = !!open || !!trip || !!reported || !!inPlace
  /** The first day there is one thing to do: bring photos. The plan, its levels and what is asked about them wait until somebody wants to see them. */
  const firstDay = !looking && !onHand && !aside && !proofs.length && !busy && !joined.length && !routes.length && !put0 && all !== 'loading' && !all.papers.length && site.versions.length > 0 && map !== 'loading' && !map?.zones?.length && ![...q.keys()].some((k) => ['floor', 'fits', 'join', 'wall', 'room', 'spot', 'stack', 'axis', 'visit'].includes(k))
  const stacked = q.get('stack') === '1' && !onHand && floors.length > 1
  /** What is laid on every level, for the drawing of all of them. */
  const /** All the levels: today, or the day of the visit in its report. */ onDay = stacked ? todayIs() : reported?.day ?? null, everywhere = useMemo(() => (onDay ? floors.flatMap((f) => chainsOf(allLaid.filter((o) => o.storey === f.key)).map((all) => validOn(all, onDay).o)) : NO_OVERS), [onDay, floors, allLaid]), { sheets: allSheets } = useSheets(everywhere)
  const sheetsOf = useCallback((f: Floor): Sheet[] => allSheets.filter((s) => everywhere.some((o) => o.id === s.id && o.storey === f.key)), [allSheets, everywhere])
  const head = photo ? 'photo' : trip ? 'photo-walk' : reported ? 'photo-report' : onHand ? 'placing' : 'list'
  const where = `${head}|${wall ?? ''}|${spot ?? ''}|${room ?? ''}|${join ?? ''}`; const place = where.replace('placing', 'list')
  useEffect(() => { if (stay.current) stay.current = false; else setLast(null) }, [place])
  // What is opened begins at its top; going back leaves the page before where it was. On a phone the plan is above: what was pressed on it is brought into view.
  const left = useRef<Record<string, number>>({}), leave = (): void => { left.current[head === 'placing' ? 'list' : head] = scrollerOf(page.current).scrollTop }, page = useRef<HTMLDivElement>(null), side = useRef<HTMLElement>(null), was = useRef(where)
  useLayoutEffect(() => {
    const before = was.current; was.current = where
    if (before === where) return
    const view = scrollerOf(page.current)
    const deep = (h: string): number => (h.startsWith('photo|') || h === 'photo' ? 2 : h.startsWith('photo-') ? 1 : 0), now = deep(head), then = deep(before)
    if (onHand || now > then) view.scrollTop = 0
    else if (now < then) view.scrollTop = left.current[head] ?? 0
    else if ((wall || spot || room || join) && !matchMedia('(min-width: 1024px)').matches) side.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [where, head, wall, spot, room, join, onHand])
  const k0 = (id: string): PlanPoint | undefined => known.get(id)?.where?.value
  const see = (id: string): void => { leave(); const w = routed.get(id); const to = w && wall && plan && k0(id) ? wayTo(plan, k0(id)!, wall) : null; ask(w ? { walk: w.r, photo: null, at: id, to: to === null ? null : String(Math.round(to)) } : { photo: id, at: id }) }
  const back = (label: string, run: () => void) => <button type="button" onClick={run} data-testid="site-back" className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] mb-2 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`}><ArrowLeft size={14} aria-hidden />{label}</button>
  const lastPick = useRef(''), pick = (id: string, upTo = false): void => {
    // With Shift, from the last one that was pressed to this one.
    const l = visitOf.get(id)?.ids.filter((x) => !routed.has(x)) ?? [], a = l.indexOf(lastPick.current), b = l.indexOf(id), run = upTo && a >= 0 && b >= 0 ? l.slice(Math.min(a, b), Math.max(a, b) + 1) : null; lastPick.current = id
    setSome((s) => { if (!s) return s; const ids = new Set(s.ids); if (run) run.forEach((x) => ids.add(x)); else if (!ids.delete(id)) ids.add(id); return { ...s, ids } })
  }
  const tile = (id: string, picking = false) => { const on = picking && !!some?.ids.has(id), k = known.get(id)!, name = `${k.when ? shortText(k.when.value, lang) : t('No date')}${onPlan(k) ? '' : `. ${t('Not on the plan')}`}`; return (
    <button key={id} type="button" data-do="photo" data-testid="site-tile" onClick={(e) => (picking ? pick(id, e.shiftKey) : see(id))} aria-pressed={picking ? on : undefined} onMouseEnter={() => setHover(onPlan(k) ? id : null)} onMouseLeave={() => setHover(null)} aria-label={name} title={name} className={`relative aspect-square overflow-hidden rounded-[7px] bg-[var(--surface-2)] ${on || (!picking && chosen === id) ? 'outline outline-2 outline-offset-1 outline-[var(--accent)]' : ''} ${ring}`}>
      <Thumb id={id} alt="" turn={k.p.kept.work ? 1 : 0} wait={busy && !k.p.kept.work} />
      {/* theme-allow-color: over a photo, that is the same in light and dark */}
      {picking && <span aria-hidden className={`absolute left-1 top-1 w-[18px] h-[18px] grid place-items-center rounded-full border-2 ${on ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]' : 'border-white bg-black/30'}`}>{on && <Check size={12} strokeWidth={3} />}</span>}
      {!picking && !onPlan(k) && <span aria-hidden className="absolute right-1 bottom-1 w-3.5 h-3.5 rounded-full border-2 border-dashed border-[var(--accent)] bg-[var(--surface)]" />}
    </button>) }

  const here0 = floor ? floors.indexOf(floor) : 0, drawnBy = floors.flatMap((f, i) => { const p = f.key === floor?.key ? null : planOf(f); return p?.lines.length ? [{ key: f.key, name: f.name || f.key, plan: p, far: Math.abs(i - here0) }] : [] }).sort((a, b) => a.far - b.far)
  // One that arrives has its picture a moment after its data: only the ones that stay without it were left half way.
  const bareNow = busy || isFilming(project.id) ? 0 : proofs.filter(isBare).length, [bare, setBare] = useState(0)
  useEffect(() => { if (!bareNow) { setBare(0); return } const h = setTimeout(() => setBare(bareNow), 2500); return () => clearTimeout(h) }, [bareNow])
  if (all === 'loading') return <Skeleton rows={5} />
  if (settling && plan) {
    // Without a place of its own, where most photos were taken.
    const mid = buildingOf(plan), there = frame && mid && frame.toWorld({ x: (mid.x0 + mid.x1) / 2, y: (mid.y0 + mid.y1) / 2 }), seen = proofs.flatMap((p) => p.read.place ?? []), half = (l: number[]): number => l.sort((a, b) => a - b)[l.length >> 1], start = there || (seen.length ? { lat: half(seen.map((p) => p.lat)), lon: half(seen.map((p) => p.lon)) } : null)
    const save = async (pairs: WorldPair[] | null): Promise<boolean> => { const ok = await remap(() => ({ place: pairs && { pairs, d: site.versions[0]?.id ?? '', at: new Date().toISOString(), by: loadPerson() } })); if (ok) { setSettling(false); setLast({ text: pairs ? t('The project is on the map') : t('What was pressed on the map is taken off'), undo: () => remap(() => ({ place: put0 })) }) } return ok }
    return <PlaceIt plan={plan} sheets={paperOnly ? sheets : undefined} had={put0?.pairs ?? []} own={own} start={start} byPhotos={!there && !!start} onKeep={save} onOff={put0 ? () => void save(null) : undefined} onLeave={() => setSettling(false)} />
  }
  if (laying && floor && ofModel) return <>{!laying.id && !isScanFile(laying) && !ofModel.lines.length && !chains.length && !onlySeen.length && <p data-testid="site-lay-loose" className="mb-4 max-w-[72ch] text-[14px] text-[var(--text-dim)]">{t('One length is enough: the width of a door or of a platform. Without it, {{name}} can stay on its level to be looked at, but no photos can be put on it.', { name: laying.name })} <button type="button" onClick={() => void keepLoose()} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('Keep it without measures')}</button></p>}<Lay onNewFloor={() => setNaming(true)} key={`${laying.id ?? laying.proof}|${floor.key}`} laying={laying} bases={drawnBy} mates={laidElse} scans={laidScans.filter((o) => o.proof !== laying.proof)} floors={floors} floor={floor.key} onFloor={(key) => ask({ floor: key }, true)} others={chains.map((c) => { const o = c.all[c.all.length - 1]; return { doc: docOf(o), name: o.name, pairs: o.pairs } })} plan={ofModel.lines.length ? ofModel : paperOnly && laying.id === null && plan ? plan : ofModel} under={paperOnly && laying.id === null ? sheets : undefined} onKeep={keepLaid} onLeave={() => setLaying(null)} />{levelsDialog(namedIn(laying.name, floors) ? '' : asLevel(laying.name))}</>
  const newPaperInput = <input ref={paperInput} type="file" accept={`.pdf,.png,.jpg,.jpeg,.webp,.svg,.dxf,.dwg,.las,.laz,.e57,.ply,.pcd,.xyz,.pts${acceptFor('files').includes('.heic') ? ',.heic,.heif' : ''}`} className="sr-only" tabIndex={-1} aria-hidden data-testid="site-paper" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (floors.length) void newPaper(f); else if (f) setPapers((l) => [...l, f]) }} />
  // A plan that is still being read is not a level with nothing on it.
  const arriving = floor && (coming || map === 'loading') && ofModel && !ofModel.lines.length ? <div data-testid="site-arriving" role="status" className="h-[40dvh] rounded-[10px] bg-[var(--surface-2)] grid place-items-center px-8 text-center text-[14px] text-[var(--text-dim)]">{coming ? t('Reading {{name}}…', { name: coming }) : ''}</div> : null
  const off = proofs.filter((p) => known.get(p.id)!.when?.how === 'camera-clock' && clockWrong(p)), ahead = proofs.filter((p) => (known.get(p.id)!.when?.value.slice(0, 10) ?? '') > localDate())
  /** On a phone an empty plan does not go before the photos that have just come. */
  const bareFloor = proofs.length > 0 && site.whole && !plan?.lines.length && !allSheetsHere.length && !arriving
  const placed = proofs.filter((p) => onPlan(known.get(p.id)!)).length, dateless = tray.length, trouble = taking?.done ? [
    ...(taking.had ? [many('{{n}} was already here/{{n}} were already here', taking.had)] : []), ...(taking.healed ? [many('{{n}} has its picture again/{{n}} have their picture again', taking.healed)] : []), ...(taking.unsaved ? [many('This browser could not keep {{n}}: free some room and drop it again/This browser could not keep {{n}}: free some room and drop them again', taking.unsaved)] : []), ...(taking.not.length ? [`${many('{{n}} file is not a photo/{{n}} files are not photos', taking.not.length)} (${listed(taking.not)})`] : []),
    ...(taking.left ? [many('Stopped: {{n}} photo was left out. Choose it again to add it/Stopped: {{n}} photos were left out. Choose them again to add them', taking.left)] : []),
    ...(['damaged', 'cannot'] as const).flatMap((why) => { const l = taking.mending ? [] : taking.blind.filter((x) => x.why === why).map((x) => x.name); return !l.length ? [] : [why === 'damaged' ? t('The picture of {{list}} is damaged or not complete. Copy it again from the phone. The file is kept as it came', { list: listed(l) }) : t('This browser cannot open {{list}}. Save it as JPG and add it again. The file is kept as it came', { list: listed(l) })] }),
    ...(taking.later.length ? [t('Without a network {{list}} cannot be opened yet. The file is kept, and its picture is made when the network is back', { list: listed(taking.later) })] : []),
    ...(taking.noRoom.length ? [many('There was no room for the picture of {{n}}: only its data is here/There was no room for the picture of {{n}}: only their data is here', taking.noRoom.length)] : []), ...(taking.noOriginal ? [many('Of {{n}} only a smaller copy is kept, to leave room/Of {{n}} only a smaller copy is kept, to leave room', taking.noOriginal)] : []),
    ...(taking.noPlace ? [placeless(many, taking.noPlace)] : []),
    ...(taking.lost.length ? [t('Damaged, or not photos: {{list}}. If they are photos, copy them again from the phone', { list: listed(taking.lost) })] : []),
  ] : []

  /** Only while they are neither put by hand nor along a walk. */
  const away = proofs.flatMap((p) => known.get(p.id)!.away ?? [])
  /** The ones after it in its visit that were on the same floor, or on none. What somebody said of one by itself stays. */
  const its = open && visitOf.get(open.p.id), after = its ? its.ids.slice(its.ids.indexOf(open.p.id) + 1).filter((id) => { const x = known.get(id)!; return x.floor?.value.key === open.floor?.value.key && x.floor?.how !== 'by-hand' && !saidOf(x.p, 'where') }) : []
  const backToFile = async (k: Known): Promise<void> => { const at = await takeBack(project.id, k.p.id, cameraSaid(k.p) ? ['camera'] : ['where', 'look', 'walk']); setFailed(at ? '' : t('It could not be saved, and nothing changed. Try again.')); if (at) setLast({ text: t('What was put is taken off'), undo: () => putBack(project.id, k.p.id, at) }) }
  const sorted = open && inTurn.length ? inTurn.map((x) => x.k.p.id) : order, i = open ? sorted.indexOf(open.p.id) : -1
  return (
    <div ref={page} data-testid="site-page" className={`relative ${over ? 'outline outline-2 outline-dashed outline-offset-8 outline-[var(--accent)] rounded-[10px]' : ''}`}
      onDragOver={(e) => { if (hasFiles(e.dataTransfer)) { e.preventDefault(); e.stopPropagation(); setOver(true) } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
      onDrop={(e) => { if (!hasFiles(e.dataTransfer)) return; e.preventDefault(); e.stopPropagation(); setOver(false); void photosFrom(e.dataTransfer).then(add) }}>
      {choose.picker}{newPaperInput}
      {!open && !onHand && proofs.length > 0 && <button type="button" onClick={() => page.current?.querySelector<HTMLElement>('[data-testid=site-plan]')?.focus()} className={`sr-only focus:not-sr-only focus:absolute focus:z-10 focus:right-0 focus:top-0 focus:px-3 focus:h-[36px] focus:rounded-[8px] focus:bg-[var(--surface)] focus:border focus:border-[var(--border)] text-[14px] ${ring}`}>{t('Go to the plan')}</button>}
      {trip ? back(t('Photos of the site'), () => ask({ walk: null, photo: null, with: null })) : open && dayAsked(`?on=${q.get('day') ?? ''}`) ? back(t('Back to {{day}}', { day: dateText(q.get('day')!, lang) }), () => openWorkspace(dayPath(project.id, q.get('day')!), true)) : open && reported ? back(t('Back to the report'), () => ask({ photo: null })) : reported ? back(t('Photos of the site'), () => ask({ report: null })) : inPlace ? back(t('Photos of the site'), () => ask({ spot: null, at: null })) : open ? back(wall ? t('Photos of this element') : asked ? asked.name : spot ? t('From the same spot') : t('Photos of the site'), () => ask({ photo: null })) : back(project.name, () => openWorkspace(`projects/${project.id}`))}
      {!onHand && <LookOnly adds project={project.id} className="mb-4" />}
      {!open && !trip && !reported && !inPlace && <header className={`mb-5 flex-wrap items-end justify-between gap-3 ${onHand ? 'hidden lg:flex' : 'flex'}`}>
        <div className="min-w-0"><div className="flex items-center gap-1.5"><h1 className="text-[24px] sm:text-[28px] leading-tight font-semibold tracking-[-0.015em]">{q.has('fits') && !onHand ? t('How the models fit') : t('Photos of the site')}</h1>{!q.has('fits') && <HelpButton id="photos" name={t('Photos of the site')} />}</div>
          {proofs.length > 0 && <p data-testid="site-count" className="mt-1.5 text-[14px] text-[var(--text-dim)]">{[many('{{n}} photo/{{n}} photos', proofs.length), ...(floors.length || !site.reading ? [t('{{n}} on the plan', { n: fmtInt(placed) })] : []), ...((floors.length || !site.reading) && proofs.length - placed ? [t('{{n}} still to be put', { n: fmtInt(proofs.length - placed) })] : []), ...(dateless ? [many('{{n}} without a date/{{n}} without a date', dateless)] : [])].join(' · ')}</p>}</div>
        {(proofs.length > 0 || hasCamera()) && <div className="flex flex-wrap gap-2"><MapButton projectId={project.id} />{project.deliveries.length > 0 && <Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => openWorkspace(donePath(project.id))}>{t('What is built')}</Quiet>}{proofs.length > 0 && <DayLink projectId={project.id} />}{hasCamera() && <Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => setCamera('')}><CameraIcon size={15} aria-hidden />{t('Take a photo')}</Quiet>}{proofs.length > 0 && <Quiet className="!h-[44px] sm:!h-[36px]" onClick={choose.open}><ImagePlus size={15} aria-hidden />{t('Add photos or plans')}</Quiet>}</div>}
        {proofs.length > 0 && <button type="button" data-testid="site-carry" onClick={() => setCarrying(true)} className="sm:hidden basis-full min-h-[44px] text-left text-[14px] text-[var(--accent-text)] hover:underline rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{r('Take it to the computer')}</button>}
        {carrying && <Suspense fallback={null}><GiveCopy own project={project} onClose={() => setCarrying(false)} /></Suspense>}
        {choose.asking && proofs.length > 0 && <div className="basis-full">{choose.doors}</div>}
      </header>}

      {!onHand && videos[0] && filming?.state !== 'going' && <VideoAsk key={`${videos[0].name}|${videos[0].size}|${videos.length}`} file={videos[0]} routes={routes} onTake={(v, id, began, had) => shoot(videos[0], v, id, began, had)} onLeave={nextVideo} />}
      {!onHand && <FilmingBar projectId={project.id} here={trip?.id ?? null} onOpen={(id) => openWalk(id)} />}
      <div role="status" className="empty:hidden mb-4 text-[14px]">
        {!net && <p data-testid="site-no-net">{t('There is no network. You can go on here, and what you do is kept in this browser. Do not reload the page until it is back.')}</p>}
        {busy && taking && <TakingBar projectId={project.id} first={taking} />}
        {trouble.length > 0 && !trip && !reported && !inPlace && <p data-testid="site-trouble" className="text-[var(--text-dim)]">{trouble.join('. ')}.</p>}
        {intake?.at && !busy && intake.at.fresh.length > 0 && !aside && !onHand && <p className="flex flex-wrap items-center gap-x-3 text-[var(--text-dim)]">{many('{{n}} photo added/{{n}} photos added', intake.at.fresh.length)}<Quiet className="!h-[44px] sm:!h-[30px]" onClick={() => { const ids = intake.at!.fresh; void dropProofs(project.id, ids).then((ok) => (ok ? forgetTaking(project.id) : setFailed(t('It could not be saved, and nothing changed. Try again.')))) }}>{t('Undo')}</Quiet></p>}
        {bare > 0 && !aside && !onHand && <p data-testid="site-bare" className="max-w-[72ch] font-medium">{many('{{n}} photo is here without its picture: the page was closed while it was being kept. Drop it again and it comes back./{{n}} photos are here without their picture: the page was closed while they were being kept. Drop them again and they come back.', bare)}</p>}
        {shut > 0 && !intake && !aside && !onHand && <p data-testid="site-left" className="max-w-[72ch] font-medium">{many('{{n}} photo did not get in: the page was closed while they were being added. Drop them all again and only what is missing is added./{{n}} photos did not get in: the page was closed while they were being added. Drop them all again and only what is missing is added.', shut)} <button type="button" onClick={() => { dropNote(project.id); setShut(0) }} className="min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[5px]">{t('Leave it')}</button></p>}
        {ahead.length > 0 && !aside && !onHand && <p data-testid="site-ahead" className="max-w-[72ch]">{many('{{n}} photo has a date that has not come yet, so it is on no day./{{n}} photos have a date that has not come yet, so they are on no day.', ahead.length)} <button type="button" onClick={() => see(ahead[0].id)} className="min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[5px]">{t('Look at it')}</button></p>}
        {off.length > 0 && !aside && !onHand && <p data-testid="site-clock" className="max-w-[72ch]">{many('The clock of {{n}} photo does not match its satellites, so its hour may be wrong./The clock of {{n}} photos does not match their satellites, so their hour may be wrong.', off.length)} <button type="button" onClick={() => see(off[0].id)} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('See the first one')}</button></p>}
        {doubt && !firstDay && !aside && !onHand && !settling && <p data-testid="site-doubt" className="max-w-[72ch]">{doubt === 'default' ? t('The model says that it is in the middle of Boston. Many programs write that when nobody has put the place.') : t('The place that the model says falls in the sea, or on a small island: check it.')} <button type="button" onClick={() => setSettling(true)} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline ${ring}`}>{t('Correct its place on the map')}</button>{away.length > 0 && <span className="block">{many('While it is like that, {{n}} photo cannot be on the plan: its phone says another place. It is here, and it comes back when the place is right./While it is like that, {{n}} photos cannot be on the plan: their phone says another place. They are here, and they come back when the place is right.', away.length)}</span>}</p>}
        {away.length > 0 && !doubt && !aside && !onHand && <p data-testid="site-away" className="max-w-[72ch]">{many('{{n}} was taken {{m}} from this building, by what the phone says. If that is not right, put it on the plan by hand./{{n}} were taken {{m}} or more from this building, by what the phone says. If that is not right, the model may be in another place on the map: put them by hand.', away.length, { m: metres(Math.min(...away), lang) })}</p>}
      </div>
      {intake && !intake.at && <p role="alert" className="mb-4 text-[14px] text-[var(--danger)]">{t('Something failed while adding them. What was already kept is here: drop them again and only what is missing is added.')}</p>}
      {failed && <p role="alert" className="mb-4 text-[14px] text-[var(--danger)]">{failed}</p>}
      {!all.ok && <p role="alert" className="mb-4 text-[14px]">{t('This browser does not let us read what is kept here. Nothing was lost: close the other tabs of this page and try again.')}</p>}

      {trip ? <WalkPage key={trip.id} r={trip} home={project} moved={site.versions.some((v) => !!site.models.move(streamOf(v)))} told={filming?.state === 'going' && filming.walk === trip.id ? null : toldBefore(trip, routes)} like={sameWay(trip, routes, new Set(floors.flatMap((f) => f.ids)), joined)} known={known} floors={floors} floor={floor} joined={joined} north={frame?.northDeg ?? null} models={tripModels} at={q.get('at')} toward={q.get('to')} unentered={floor && trip ? notEntered(places, trip.legs, floor.ids) : null} onRoom={(id) => ask({ walk: null, with: null, at: null, to: null, room: id })} onAt={(id) => ask({ at: id, to: null }, true)} onFloor={(key) => ask({ floor: key }, true)}
        again={{ others: tripOthers, with: q.get('with'), onWith: (id) => ask({ with: id }, true), onOpen: (id, at) => ask({ walk: id, at, with: trip.id }), rooms: tripRooms, between: tripBetween, onTell: (id, set, text) => void tellAll([{ id, kind: 'route', set }], text) }}
        onTell={async (set, text) => (text ? tellAll([{ id: trip.id, kind: 'route', set }], text) : !!(await tellRows(project.id, loadPerson(), 'person', [{ id: trip.id, kind: 'route', set }]).then((x) => { setFailed(x ? '' : t('It could not be saved, and nothing changed. Try again.')); return x })))}
        onOff={() => { if (filming?.walk === trip.id) stopFilming(project.id); void tellAll([{ id: trip.id, kind: 'route', set: { off: true } }], t('It is not a walk any more, and its pictures are still here')).then((ok) => { if (ok) ask({ walk: null, with: null }) }) }}
        project={project.name} drawn={(key) => { const f = floors.find((x) => x.key === key), p = f && planOf(f); return !f ? null : p && p.lines.length ? { name: f.name || f.key, lines: p.lines, origin: p.origin } : linesLaid(f.name || f.key, sheetsOf(f)) }}
        onRemove={trip.video && !(filming?.state === 'going' && filming.walk === trip.id) ? () => void (async () => {
          const ids = trip.shots.map((s) => s.proof), ok = !!(await tellRows(project.id, loadPerson(), 'person', [{ id: trip.id, kind: 'route', set: { off: true } }])) && await dropProofs(project.id, ids)
          setFailed(ok ? '' : t('It could not be saved, and nothing changed. Try again.')); if (ok) ask({ walk: null, with: null, at: null })
        })() : undefined}
        plan={(o) => (plan && plan.lines.length ? <PlanView plan={plan} marks={NO_MARKS} chosen={null} wall={null} lit={NO_LIT} onPhoto={see} onSpot={() => undefined} onWall={() => undefined} placing={false} onPlace={() => undefined} frame={frame} base={map === 'loading' ? null : map?.base ?? null} own={own} sheets={sheets} places={places} joins={joins.filter((j) => !j.pale)} onJoin={o.onJoin ?? ((id) => ask({ walk: null, join: id }))} track={o.track} pick={o.pick} className={`${o.pick ? 'h-[46dvh]' : 'h-[32dvh]'} lg:h-[62dvh]`} />
          : arriving ? arriving
          : <div className="h-[40dvh] rounded-[10px] border border-dashed border-[var(--border)] grid place-items-center px-8 text-center"><div><p className="text-[15px]">{site.reading ? t('Making the plan of {{name}}: {{n}} %', { name: site.reading.d.fileName, n: Math.round(site.reading.f * 100) }) : !site.whole ? '' : floor ? t('Nothing is drawn on {{floor}} yet', { floor: floor.name || floor.key }) : t('Without a level there is no plan to draw the way on')}</p><div hidden={!site.whole || !!site.reading} className="mt-4">{floor ? <Quiet onClick={() => paperInput.current?.click()}>{t('Lay a plan')}</Quiet> : <Quiet onClick={() => setNaming(true)}>{t('Levels')}</Quiet>}</div></div></div>)} />
        : reported && !open ? <ReportPage key={reported.id} of={project} projectId={project.id} project={project.name} visit={reported} photos={shownIn(reported)} floors={floors} joined={joined} walks={routes.filter((r) => r.shots.some((s) => reported.ids.includes(s.proof))).map((r) => ({ ...r, hours: roundHours(r) }))} signed={signature} after={signedOver} added={addedText} me={loadPerson()} onSign={async (sign) => !!(await tellVisit(reported.ids[0], { sign }))} written={written} onWrite={(text, after) => tellVisit(reported.ids[0], { text, after })} off={offReport} onOff={(id, off) => void tellVisit(id, { off })} onSee={(id) => ask({ photo: id, at: id })} rows={site.whole ? inspection : []} hold={!site.whole && site.versions.length > 0} onLevel={sayLevel} onSettle={settle} wait={!site.whole && site.versions.length > 0 ? t('The models are still being read. Then the things that were looked at are put in their order.') : !axes.length && proofs.some((p) => thingOf(p)) ? t('There is no axis now, so there is no table of what was looked at: the photos go by what they show. It comes back with its model.') : ''} sides={sidesSaid(axes, t, lang)} fileName={(id) => known.get(id)?.p.name ?? ''}
          planAlong={async (l) => {
            // A level that is not drawn would leave numbers that are nowhere: then none is given.
            const by = new Map<string, Array<{ n: number; x: number; y: number; deg: null }>>(), out: string[] = []
            for (const { key, n, x, y } of l) { const r = inspection.find((v) => v.key === key), first = r && [...r.now, ...r.before.flatMap((b) => b.photos)].map((v) => known.get(v.id)?.floor?.value.key).find((v) => !!v), k = allThings.find((v) => v.id === key)?.floor ?? first ?? floor?.key ?? ''; by.set(k, [...(by.get(k) ?? []), { n, x, y, deg: null }]) }
            for (const [k, at] of by) { const f = floors.find((v) => v.key === k), own = f && planOf(f), one = f && own ? await levelPicture(own.lines.length ? own : null, sheetsOf(f), at, supportsOf(own)) : ''; if (!one) return []; out.push(one) }
            return out
          }}
          planOf={async (level, l) => {
            const f = floors.find((x) => x.key === level); if (!f) return ''
            const own = planOf(f), at = l.flatMap(({ id, n }) => { const k = known.get(id); return k?.where ? [{ n, x: k.where.value.x, y: k.where.value.y, deg: k.look?.value ?? null }] : [] })
            return levelPicture(own.lines.length ? own : null, sheetsOf(f), at, [...supportsOf(own), ...joined.flatMap((c) => c.at.flatMap((s) => (s.floor.key === level ? [{ text: c.code, x: s.x, y: s.y }] : [])))])
          }} />
        : inPlace ? <SamePlace project={project} place={inPlace} at={spots.at} known={known} level={known.get(spots.at)?.floor?.value.name ?? ''} rows={said0} versions={site.versions} move={site.models.move} nameOf={(d) => `${sideName(r, project, streamOf(d))} · ${d.label}`} gone={spots.gone} onAt={(id) => ask({ spot: id }, true)} onOpen={(id) => ask({ photo: id, at: id })} onTell={(what, text) => tellAll(what, text)} />
        : open ? <>{!spot && spots.places.of(open.p.id) && <Here n={spots.places.of(open.p.id)!.list.length} onOpen={() => ask({ photo: null, wall: null, room: null, join: null, spot: open.p.id })} />}<PhotoPage k={open} raise={raise === open.p.id} onRaised={() => setRaise('')} along={((): string => { const w = open.where?.value; if (!w) return ''; const a = nearestAxis(axes, [w.x, w.y]); return a ? placeSaid(a.axis, [w.x, w.y], t, lang) : '' })()} aim={((): string => { const w = open.where?.value, a = w && open.look && nearestAxis(axes, [w.x, w.y]); return a ? aimSaid(a.axis, [w!.x, w!.y], open.look!.value, t, lang) : '' })()} project={project} shows={eachPlans.length || thingOf(open.p) ? { all: allThings, said: thingOf(open.p), name: shownName(open.p), at: ((): string => { const id = thingOf(open.p), x = id ? things(id) : null, a = x?.lines.length ? nearestAxis(axes, [x.lines[0], x.lines[1]]) ?? axes[0] : null; return a && x ? spanSaid(a.axis, x.lines, t, lang, true) : '' })(), near: nearThings(open), onSay: (id) => void sayThing(open.p.id, id) } : null} moved={site.versions.some((v) => !!site.models.move(streamOf(v)))} spot={[open.floor?.value.name, ...roomsOf(open).slice(0, 1).map((x) => (x.sure ? x.p.name : t('{{room}}, or just beside it', { room: x.p.name })))].filter(Boolean).join(' · ')} note={noteOf(open.p)} onNote={(value) => told(new Map([[open.p.id, [{ what: 'note', value }]]]), t('Note saved'))} plans={open.floor && open.when ? chainsOf(allLaid.filter((o) => o.storey === open.floor!.value.key)).filter((c) => c.length > 1 || c[0].since).map((c) => validOn(c, open.when!.value.slice(0, 10))) : []} room={roomsOf(open)[0] ?? null} floors={floors} versions={site.versions} nameOf={(d) => `${sideName(r, project, streamOf(d))} (${d.label})`} move={site.models.move} turn={open.p.kept.work ? 1 : 0} place={open.floor?.value.name ?? ''} prev={sorted[i - 1] ?? null} next={sorted[i + 1] ?? null} onGo={(id) => ask({ photo: id, at: id }, true)} onPlace={() => begin(open.p.id)}
        before={cameraSaid(open.p) ? spotOf({ ...open.p, said: open.p.said.filter((s) => s.what !== 'camera') }) : open.where} onCamera={(value, d) => told(new Map([[open.p.id, [{ what: 'camera', value, d }]]]), t('Photo laid over the model'))}
        onPhotosOf={(x) => { const f = x.g ? [...(open.floor ? [open.floor.value] : []), ...floors].find((y) => planOf(y).elements.some((e) => e.g === x.g)) : undefined; return f ? () => ask({ wall: x.g, floor: f.key, photo: null, spot: null, room: null, join: null }) : null }}
        pair={pairOf(open.p)} onRepeat={hasCamera() ? () => setCamera(open.p.id) : undefined}
        onDrop={() => void Promise.all([import('../../attach/remove'), storedIssues()]).then(([m, l]) => m.removeFile(project, open.p, loadPerson(), paperT, l ?? [])).catch(() => null).then((gone) => { setFailed(gone ? '' : t('It could not be saved, and nothing changed. Try again.')); if (gone) { stay.current = true; setLast({ text: [paperT('{{name}} is deleted.', { name: open.p.name }), !gone.kept && paperT('There was no room for a copy: you can undo it until you leave this page.')].filter(Boolean).join(' '), undo: gone.back }); ask({ photo: null, at: null }) } })}
        after={after.length} onFloor={(key, rest) => void toFloor([open.p.id, ...(rest ? after : [])], key, rest)}
        onBack={saidOf(open.p, 'where') || saidOf(open.p, 'look') || open.where?.how === 'walk' ? () => void backToFile(open) : undefined} onWhen={(at, whole) => void redate(open, at, whole)} clock={{ device: deviceOf(open.p), n: open.when?.how === 'camera-clock' || open.when?.how === 'clock-corrected' ? sameClock(open.p, proofs).length : 0 }} /></>
        : firstDay ? (
          <div data-testid="site-first" className="rounded-[12px] border border-dashed border-[var(--border-control)] px-6 py-10 sm:text-center">
            <span className="block sm:mx-auto mb-5 max-w-[360px]"><FunctionPicture id="photos" small className="rounded-[10px] border border-[var(--border-subtle)]" /></span>
            <p className="text-[19px] font-semibold tracking-[-0.01em]">{choose.doors ? t('Add the photos and the plans of the site') : w('Drop here the photos and plans of the site')}</p>
            <p className="mt-1.5 text-[14.5px] text-[var(--text-dim)]">{w('They sort themselves by visit and by place.')}</p>
            <div className="mt-4 flex flex-wrap sm:justify-center gap-2">{choose.doors ?? <Primary className="!h-[44px] sm:!h-[34px]" onClick={choose.open}>{w('Choose photos')}</Primary>}<Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setLooking(true)}>{w('See the plan of the model')}</Quiet></div>
          </div>
        ) : !proofs.length && !busy && !plan?.lines.length && !site.levels.floors.some((f) => f.made) ? (<>
          <EmptySite choose={choose} />
          <div className="mt-4 text-center"><Advice className="!text-center" example={!routes.length} /></div>
          {site.whole && <p className="mt-4 text-center text-[14px] text-[var(--text-dim)]">{site.versions.length ? t('Are there levels that the model does not have?') : t('No model? Write the levels and lay their plans.')} <button type="button" onClick={() => setNaming(true)} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('Levels')}</button></p>}
          </>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8 items-start">
            <section ref={side} className={`${onHand || bareFloor ? 'order-1' : 'order-2 lg:order-1'} min-w-0 scroll-mt-16`} aria-label={zoning ? t('Draw a zone') : lining ? t('Mark the axis') : wall ? t('Photos of this element') : asked ? asked.name : t('Visits')}>
              {/* Beside the plan, and on a phone just under it: at the end of the photos nobody found it. */}
              {!stacked && !onHand && !one && !wall && !spot && !asked && <div className="mb-6 empty:hidden [&>:first-child]:mt-0 [&>:first-child>:first-child]:mt-0">
                {plan && built.length > 0 && <Built list={built} plan={plan} name={`${project.name} ${floor?.name ?? ''}`} lang={lang} onSee={(g, at) => { ask({ wall: g, spot: null, room: null, join: null, photo: null }); setPressed(at); setGoing({ ...at, wide: 12 }) }} />}
                {plan && built.length > 0 && <SaidAgainst project={project} list={built} plan={plan} lang={lang} onSee={(g) => ask({ wall: g, spot: null, room: null, join: null, photo: null })} />}
                {here.filter((o) => hasInside(o) && !gone.has(o.id)).map((o) => <InsideScan key={o.id} o={o} proofs={proofs} busy={busy} onBring={(l) => bringInside(o, l)} onMove={(l) => moveInside(o, l)} />)}
              </div>}
              {placing && known.has(placing) ? (
                <div data-testid="site-placing" className="grid grid-cols-[112px_minmax(0,1fr)] lg:block gap-x-4">
                  <div className="row-span-3 h-[84px] lg:h-auto lg:aspect-[4/3] lg:max-h-[44dvh] rounded-[8px] lg:rounded-[10px] overflow-hidden"><Thumb id={placing} alt={known.get(placing)!.p.name} turn={1} className="!object-contain bg-[var(--surface-2)]" /></div>
                  <p className="lg:mt-3 text-[16px] font-medium">{t('Where was it taken?')}</p><p className="mt-0.5 lg:mt-1 text-[14px] leading-snug lg:leading-relaxed text-[var(--text-dim)]">{plan && plan.lines.length > 0 && <>{t('Press the place on the plan and, without letting go, drag towards where it looked.')}<span className="hidden mt-1 [@media(hover:hover)]:block">{t('With the keyboard, on the plan: the arrows move it, Shift and the arrows turn it, and Enter leaves it.')}</span></>}{!(plan && plan.lines.length > 0) && onlySeen.length > 0 && <span role="alert" data-testid="site-placing-loose" className="text-[var(--text)]">{t('It cannot be put on this plan yet: nobody has said how long anything in it is. Say one length and go on.')}</span>}{(() => { const on = known.get(placing)!.floor?.value; return on && floor && on.key !== floor.key && <span role="status" data-testid="site-other-level" className="block mt-1 text-[var(--text)]">{t('This one is said to be on {{a}}. Pressing here puts it on {{b}}.', { a: on.name || on.key, b: floor.name || floor.key })}</span> })()}</p>
                  {nearby.length > 0 && <div data-testid="site-near" className="col-span-2 mt-3"><p className="text-[14px]">{t('Or say what it is next to:')}</p><div className="mt-1.5 flex flex-wrap gap-2">{nearby.map(({ c, s }) => <Quiet key={c.id} className="!h-[44px] sm:!h-[34px]" onClick={() => void putAt(c, s)}>{c.code}</Quiet>)}</div></div>}
                  <div className="col-span-2 mt-3 flex flex-wrap gap-2">{(() => { const rest = waiting(visitOf.get(placing)), n = rest.indexOf(placing); return rest[n + 1] ? <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => placeNext(rest[n + 1])}>{t('Skip this one')}</Quiet> : null })()}<Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setPlacing(null)}>{t('Leave it')}</Quiet></div>
                </div>
              ) : walking ? (
                <div data-testid="site-walking">
                  <p className="text-[16px] font-medium">{t('Which way did you go?')}</p><p className="mt-1 text-[14px] leading-relaxed text-[var(--text-dim)] max-w-[52ch]">{t('Draw it on the plan without letting go, from the first photo to the last one. Each photo goes to its place by its hour.')}{walkers(visits.find((v) => v.id === walking)).some((id) => known.get(id)!.where?.how === 'device-place') && ` ${t('Those with a place from the phone only move if the walk is surer and matches it.')}`}</p>
                  <div className="mt-3"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setWalking(null)}>{t('Leave it')}</Quiet></div>
                </div>
              ) : joining ? (
                <JoinForm v={joining} floors={floors} floor={floor} onChange={setJoining} onFloor={(key) => ask({ floor: key }, true)} onKeep={() => void keepJoin()} onLeave={() => setJoining(null)} onOff={joining.id ? () => { const v = joining; void tellAll([joined.some((c) => c.id === v.id) ? { id: v.id!, kind: 'connector', set: { off: true } } : newConnector(v.id!, { code: v.code, type: v.type ?? 'lift', stops: [], from: v.from, off: true })], t('“{{name}}” is off the list', { name: v.code })).then((ok) => { if (ok) { setJoining(null); ask({ join: null }) } }) } : undefined} />
              ) : lining ? (
                <AxisForm v={lining} lang={lang} onChange={setLining} onLeave={() => setLining(null)} onKeep={(made) => void keepAxis(made)} onOff={lining.id ? () => { const id = lining.id!; void tellAll([{ id, kind: 'axis', set: { off: true } }], t('The axis is not on the plan any more')).then((ok) => { if (ok) setLining(null) }) } : undefined} />
              ) : zoning ? (
                <form data-testid="site-zoning" onSubmit={(e) => { e.preventDefault(); void keepZone() }}>
                  <p className="text-[16px] font-medium">{t('Press the corners of the zone, one after another')}</p>
                  <label className="mt-3 block text-[14px]">{t('What is it called?')}<input value={zoning.name} onChange={(e) => setZoning({ ...zoning, name: e.target.value })} maxLength={80} className={`${inputClass} mt-1 w-full max-w-[320px]`} /></label>
                  {/* Its room is always there: the plan does not move under the finger while it is being drawn. */}
                  <p role="status" className="mt-2 min-h-[42px] sm:min-h-[21px] text-[14px] text-[var(--text-dim)]">{crossed ? t('Its sides cross: take the last corner back.') : edge.length >= 6 ? `${areaOf(edge).toLocaleString(lang, { maximumFractionDigits: 1 })} m²` : ''}</p>
                  <div className="mt-3 flex flex-wrap gap-2"><Primary type="submit" className="!h-[44px] sm:!h-[34px]" disabled={edge.length < 6 || crossed || !zoning.name.trim()}>{t('Keep the zone')}</Primary><Quiet type="button" className="!h-[44px] sm:!h-[34px]" disabled={!edge.length} onClick={() => setZoning({ ...zoning, points: zoning.points.slice(0, -1) })}>{t('Take the last corner back')}</Quiet><Quiet type="button" className="!h-[44px] sm:!h-[34px]" onClick={() => setZoning(null)}>{t('Leave it')}</Quiet></div>
                </form>
              ) : one ? (
                <div data-testid="site-wall">
                  {back(t('All the visits'), () => ask({ join: null }))}
                  <JoinHead key={one.id} c={one} floor={floor} onFloor={(key) => ask({ floor: key }, true)} onOut={(out, back) => tellAll([{ id: one.id, kind: 'connector', set: out ? { out } : { out, back } }], out === null ? t('{{name}} works again', { name: one.code }) : t('{{name}} is out of service', { name: one.code }))} onEdit={() => startJoin({ id: one.id, code: one.code, type: one.type, runs: one.runs, stops: one.at.map((s) => ({ level: s.floor.key, x: s.x, y: s.y })), ...(one.from ? { from: one.from } : {}) })} />
                  <p className="mt-4 text-[14px] text-[var(--text-dim)]">{inTurn.length ? many('{{n}} photo/{{n}} photos, from the oldest to the newest', inTurn.length) : t('No photo hangs from it yet.')}</p>
                  <ol className="mt-3 flex flex-col gap-3">{inTurn.map(({ k }) => <li key={k.p.id}><button type="button" onClick={() => see(k.p.id)} onMouseEnter={() => setHover(k.p.id)} onMouseLeave={() => setHover(null)} className={`w-full flex items-center gap-4 text-left rounded-[9px] hover:bg-[var(--surface-2)] ${ring}`}><span className="shrink-0 w-[112px] h-[84px] rounded-[7px] overflow-hidden"><Thumb id={k.p.id} alt="" turn={k.p.kept.work ? 1 : 0} /></span><span className="min-w-0 text-[14.5px]">{k.when ? shortText(k.when.value, lang) : t('No date')}{k.floor && <span className="block text-[13px] text-[var(--text-dim)]">{k.floor.value.name || k.floor.value.key}</span>}</span></button></li>)}</ol>
                </div>
              ) : wall || asked ? (
                <div data-testid="site-wall" data-attach-host={asked ? '' : undefined}>
                  {back(t('All the visits'), () => ask({ wall: null, spot: null, room: null }))}
                  <h2 className="text-[18px] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">{wall ? element?.n || unseen || t('Element without a name') : asked?.name}</h2>
                  <p className="mt-1 text-[14px] text-[var(--text-dim)]">{wall && (element?.part || plan?.each || (axis && ofElement.length > 0)) && <span data-testid="site-element-along" className="block tabular-nums">{[plan?.each && element ? kindText(lang, element.k ?? element.c) : '', element ? partText(lang, element) : '', axis && ofElement.length ? spanSaid(axis.axis, ofElement, t, lang) : ''].filter(Boolean).join(' · ')}</span>}{asked && <span className="block">{[asked.code, `${areaOf(asked.ring).toLocaleString(lang, { maximumFractionDigits: 1 })} m²`].filter(Boolean).join(' · ')}</span>}{wall && plan?.each ? (inTurn.length ? [shown > 0 && many('{{n}} photo shows it/{{n}} photos show it', shown), inTurn.length > shown && many('{{n}} photo taken less than {{m}} away/{{n}} photos taken less than {{m}} away', inTurn.length - shown, { m: metres(BESIDE_M, lang) })].filter(Boolean).join(' · ') : t('No photo shows it, and none was taken less than {{m}} away.', { m: metres(BESIDE_M, lang) })) : inTurn.length ? many('{{n}} photo/{{n}} photos, from the oldest to the newest', inTurn.length) : asked ? t('No photo is known to be here.') : t('No photo that is on the plan looks at it.')}{perhaps > 0 && <span className="block mt-0.5">{many('{{n}} may be here: its place is only known to a few metres./{{n}} may be here: their place is only known to a few metres.', perhaps)}</span>}{wall && !unsaid.length && proofs.length - placed > 0 && <span className="block mt-0.5">{many('{{n}} is not counted: it is not on the plan./{{n}} are not counted: they are not on the plan.', proofs.length - placed)}</span>}</p>
                  {wall && plan?.each && under.length > 1 && under.includes(wall) && <details key={under.join()} data-testid="site-under" className="mt-2 text-[14px]"><summary className={`cursor-pointer min-h-[44px] sm:min-h-[28px] content-center text-[var(--accent-text)] rounded-[5px] ${ring}`}>{many('There is {{n}} thing more in the same place/There are {{n}} things more in the same place', under.length - 1)}</summary><FoundList key={under.join()} list={under.flatMap((g) => (g === wall ? [] : allThings.filter((x) => x.g === g && x.floor === floor?.key).slice(0, 1)))} onPick={(x) => ask({ wall: x.g })} /></details>}
                  {wall && element && isHost(element.c) && <WallHoles project={project} wall={wall} of={element.d} seats={JSON.stringify(site.versions.map((d) => site.models.move(streamOf(d))))} lang={lang} />}
                  {wall && <BuiltSaid list={built} g={wall} lang={lang} />}
                  {wall && element?.d && <PeopleSay project={project} d={element.d} g={wall} scans={built} lang={lang} />}
                  {wall && <PostSaid project={project} pairs={posts} g={wall} lang={lang} />}
                  {asked && floor && <RoomHolds key={asked.id} project={project} place={asked} floor={floor} floors={floors} models={site.models} lang={lang} />}
                  {asked && <div className="mt-4"><Suspense fallback={null}><Attached key={asked.id} projectId={project.id} spot={{ to: 'zone', id: asked.id, name: asked.name }} onAll={(path) => openWorkspace(path)} /></Suspense></div>}
                  {asked?.hand && <div className="mt-3 flex flex-wrap gap-2"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => drawZone((map === 'loading' ? undefined : map?.zones?.find((z) => z.id === asked.id)) ?? null)}>{t('Change it')}</Quiet><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => dropZone(asked.id)}>{t('Remove the zone')}</Quiet></div>}
                  {wall && three.f !== null && <p role="status" className="mt-3 text-[14px] text-[var(--text-dim)]">{t('Reading the models… {{n}} %', { n: Math.round(three.f * 100) })}</p>}
                  <ol className="mt-4 flex flex-col gap-3">{[...inTurn, ...maybe.map((id): (typeof inTurn)[number] & { away?: number | null } => ({ k: known.get(id)!, away: known.get(id)!.where!.margin }))].map(({ k, sight: s, d: by, beside, away: off, more }: (typeof inTurn)[number] & { away?: number | null }) => <li key={k.p.id}><button type="button" onClick={() => see(k.p.id)} onMouseEnter={() => setHover(k.p.id)} onMouseLeave={() => setHover(null)} className={`w-full flex items-center gap-4 text-left rounded-[9px] hover:bg-[var(--surface-2)] ${ring}`}><span className="shrink-0 w-[112px] h-[84px] rounded-[7px] overflow-hidden"><Thumb id={k.p.id} alt="" turn={k.p.kept.work ? 1 : 0} /></span><span className="min-w-0"><span className="block text-[15px] font-medium">{k.when ? shortText(k.when.value, lang) : t('No date')}</span>{noteOf(k.p) && <span className="block mt-0.5 text-[14px] [overflow-wrap:anywhere]">{noteOf(k.p)}</span>}{s && !(s === 'seen' && !by && plainSeen) && <span className="block mt-0.5 text-[13.5px] text-[var(--text-dim)]">{s === 'seen' ? t('It is seen') : s === 'towards' ? t('Taken near: it may be in the photo') : t('Taken near')}{by && seenWith(k, by)}</span>}{!!more && <span className="block mt-0.5 text-[13.5px] text-[var(--text-dim)]">{many('Of a walk, with {{n}} more near it/Of a walk, with {{n}} more near it', more)}</span>}{off !== undefined && <span className="block mt-0.5 text-[13.5px] text-[var(--text-dim)]">{off === null ? t('It may be here') : t('It may be here: its place may be off by {{m}}', { m: metres(off, lang) })}</span>}{beside && <span className="block mt-0.5 text-[13.5px] text-[var(--text-dim)]">{t('By the wall: it may be the room beside')}</span>}{thing && thingOf(k.p) === thing && <span className="block mt-0.5 text-[13.5px]">{t('It shows this')}</span>}</span></button>{thing && <button type="button" onClick={() => { stay.current = true; void sayThing(k.p.id, thingOf(k.p) === thing ? null : thing) }} className={`ml-[128px] min-h-[44px] sm:min-h-[26px] text-[13.5px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{thingOf(k.p) === thing ? t('It does not show it') : t('This photo shows it')}</button>}</li>)}</ol>
                  {thing && unsaid.length > 0 && <div data-testid="site-loose" className="mt-6"><p className="text-[15px] font-medium">{t('Does any of these show it?')}</p><p className="mt-0.5 text-[13.5px] text-[var(--text-dim)]">{t('They are not on the plan, and nobody has said what they show.')}</p>
                    <div className="mt-2.5 grid grid-cols-4 gap-2">{unsaid.slice(0, every ? undefined : 12).map((id) => <button key={id} type="button" onClick={() => { stay.current = true; void sayThing(id, thing) }} aria-label={`${t('This photo shows it')}: ${known.get(id)!.p.name}`} title={known.get(id)!.p.name} className={`aspect-square rounded-[7px] overflow-hidden ${ring}`}><Thumb id={id} alt="" turn={0} /></button>)}</div>
                    {unsaid.length > 12 && !every && <Quiet className="mt-2.5 !h-[44px] sm:!h-[34px]" onClick={() => setEvery(true)}>{t('Show more ({{n}})', { n: unsaid.length - 12 })}</Quiet>}</div>}
                </div>
              ) : <>
                {!proofs.length && !busy && <EmptySite choose={choose} small low={allSheetsHere.length > 0} />}
                {[...visits].reverse().map((v, nth, l) => { const same = !!l[nth - 1] && visitText(l[nth - 1], t, lang) === visitText(v, t, lang), wait = waiting(v), homeless = v.ids.filter((id) => !known.get(id)!.floor), f = new Set(v.ids.flatMap((id) => known.get(id)!.floor?.value.key ?? [])), picked = some?.visit === v.id ? v.ids.filter((id) => some.ids.has(id)) : null; return (
                  <section key={v.id} data-testid="site-visit" className="mb-8">
                    <div className="flex items-baseline justify-between gap-3"><h2 className="text-[16.5px] font-semibold tracking-[-0.01em]">{same && hoursOf(v, lang) ? hoursOf(v, lang) : visitText(v, t, lang)}</h2>{visits.length > 1 && v.ids.some((id) => onPlan(known.get(id)!)) && <button type="button" aria-pressed={shownOnly === v.id} onClick={() => setOnly(shownOnly === v.id ? null : v.id)} className={`shrink-0 min-h-[44px] sm:min-h-[28px] px-1 text-[13.5px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{shownOnly === v.id ? t('See all of them on the plan') : t('Only these on the plan')}</button>}</div>
                    <p className="mt-0.5 mb-2.5 text-[13.5px] text-[var(--text-dim)]">{[same && hoursOf(v, lang) ? '' : hoursOf(v, lang) || t('Without an hour'), many('{{n}} photo/{{n}} photos', v.ids.length)].filter(Boolean).join(' · ')}</p>
                    {routes.filter((r) => r.shots.some((s) => visitOf.get(s.proof)?.id === v.id)).map((r) => <button key={r.id} type="button" data-testid="site-walk-line" onClick={() => { leave(); ask({ walk: r.id, at: r.shots[0].proof, wall: null, spot: null, room: null, join: null }) }} className={`mb-3 w-full flex items-center gap-4 text-left rounded-[9px] hover:bg-[var(--surface-2)] ${ring}`}><span className="shrink-0 w-[128px] h-[64px] rounded-[7px] overflow-hidden"><Thumb id={r.shots[0].proof} alt="" turn={1} /></span><span className="min-w-0 text-[14.5px] font-medium">{r.name || t('Walk')}<span className="block font-normal text-[13.5px] text-[var(--text-dim)]">{many('{{n}} panorama/{{n}} panoramas', r.shots.length)} · {[r.shots[0], r.shots[r.shots.length - 1]].map((s) => momentText(known.get(s.proof)?.when?.value ?? '', lang)).join(' – ')}{!r.legs.length && ` · ${t('its way is not drawn yet')}`}</span></span></button>)}
                    {roaming(v).length > 2 && <div data-testid="site-roaming" className="mb-3"><Primary className="!h-[44px] sm:!h-[36px]" onClick={() => void makeWalk(v)}>{many('Walk again through its {{n}} panorama/Walk again through its {{n}} panoramas', roaming(v).length)}</Primary></div>}
                    {floors.length > 1 && <div className="mb-3 flex flex-wrap items-center gap-2"><label className="text-[14px] font-medium" htmlFor={`floor-${v.id}`}>{picked ? many('Level of the {{n}} chosen/Level of the {{n}} chosen', picked.length) : homeless.length ? t('On which level was it?') : t('Level')}</label><select id={`floor-${v.id}`} disabled={picked?.length === 0} value={!picked && !homeless.length && f.size === 1 ? [...f][0] : ''} onChange={(e) => { const to = e.target.value; if (!to) return; if (picked) void toFloor(picked, to, false).then((ok) => { if (ok) setSome((s) => (s && homeless.some((id) => !s.ids.has(id)) ? { ...s, ids: new Set() } : null)) }); else void toFloor(homeless.length ? homeless : movable(v), to, true) }} className={`${inputClass} !w-auto`}><option value="" disabled>{picked || homeless.length ? t('Choose') : t('Several')}</option>{floors.map((x) => <option key={x.key} value={x.key}>{x.name || x.key}</option>)}</select>{v.ids.filter((id) => !routed.has(id)).length > 1 && <button type="button" aria-pressed={!!picked} onClick={() => setSome(picked ? null : { visit: v.id, ids: new Set() })} className={`min-h-[44px] sm:min-h-[34px] px-1.5 text-[14px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{picked ? t('Done') : t('Choose some of them')}</button>}</div>}
                    {!homeless.length && f.size === 1 && (() => { const up = climbOf(v.ids.map((id) => ({ id, alt: known.get(id)!.p.read.altM }))), to = up && floorUp(floors.filter((x) => !x.unknown), [...f][0], up.metres); return up && to && <p data-testid="site-climb" className="mb-3 text-[13.5px]">{many('{{n}} was taken {{m}} higher than the rest, by the altitude of the phone./{{n}} were taken {{m}} higher than the rest, by the altitude of the phone.', up.up.length, { m: metres(up.metres, lang) })} <button type="button" onClick={() => void toFloor(up.up, to.key, false)} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('Put them on {{floor}}', { floor: to.name || to.key })}</button></p> })()}
                    <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-5 gap-1.5">{v.ids.filter((id) => !routed.has(id)).map((id) => tile(id, !!picked))}</div>
                    <div className="mt-3 empty:hidden flex flex-wrap gap-2">
                      {plan && plan.lines.length > 0 && loose(v) > 2 && (floors.length < 2 || !homeless.length) && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { setOnly(null); setWalking(v.id) }}>{f.size > 1 && floor ? t('Draw the walk of {{floor}}', { floor: floor.name || floor.key }) : t('Draw the walk')}</Quiet>}
                      {wait.length > 0 && !homeless.length && drawn(known.get(wait[0])!.floor?.value) && (() => { const B = v.ids.some((id) => onPlan(known.get(id)!)) ? Quiet : Primary; return <B className="!h-[44px] sm:!h-[34px]" onClick={() => begin(wait[0])}>{many('Put {{n}} on the plan/Put {{n}} on the plan', wait.length)}</B> })()}
                      <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { leave(); ask({ report: v.id, wall: null, spot: null, room: null, join: null }) }}>{isNight(v.from, v.to) ? t('Report of the night') : t('Report of the visit')}</Quiet>
                    </div>
                  </section>) })}
                {tray.length > 0 && <section data-testid="site-tray" className="mb-8"><h2 className="text-[16.5px] font-semibold tracking-[-0.01em]">{t('Without a date')}</h2><p className="mt-0.5 mb-2.5 text-[13.5px] text-[var(--text-dim)] max-w-[52ch]">{t('The file does not say it. A photo that has been through a chat usually loses its date and its place: ask for the original.')}</p><div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-5 gap-1.5">{tray.map((id) => tile(id))}</div></section>}
                {proofs.length > 0 && <div className="mb-3"><Advice example={!routes.length} /></div>}
                {!busy && <Room projectId={project.id} proofs={proofs} onFailed={() => setFailed(t('It could not be saved, and nothing changed. Try again.'))} />}
              </>}
            </section>
            <section className={`${onHand || bareFloor ? 'order-2' : 'order-1 lg:order-2'} min-w-0 lg:sticky lg:top-4`} aria-label={t('Plan')}>
              {!onHand && <Posts project={project} pairs={posts} floors={floors} lang={lang} onSee={(g, key) => ask({ wall: g, floor: key, spot: null, room: null, join: null, photo: null })} />}
              {!onHand && <Fits project={project} models={site.models} lang={lang} open={q.has('fits')} onCopied={(ok) => (ok ? setLast({ text: t('The message is copied'), undo: null }) : setFailed(t('It could not be copied. Try again.')))} onSay={(what, text) => void tellRows(project.id, loadPerson(), 'person', what).then((id) => { if (!id) { setFailed(t('It could not be saved, and nothing changed. Try again.')); return } const moved = what[0]?.set.from; if (moved) searchPlaced(project.id, moved); setLast({ text, undo: () => untellRows(project.id, id).then((ok) => { if (ok && moved) searchPlaced(project.id, moved); return ok }) }) })} onUndo={(d) => { const row = said === 'loading' ? undefined : said.rows.find((x) => x.id === positionId(streamOf(d))), line = row?.said.filter((l) => !l.undone && l.from === 'person').pop(); if (line) void untellRows(project.id, line.id).then(() => searchPlaced(project.id, d.id)) }} />}
              {early && !onHand && <LayAgainAsk o={early} onLay={() => setLaying({ id: early.id, proof: early.proof, name: early.name, page: early.page, pairs: [] })} onRight={() => void remap((m) => ({ over: (m.over ?? []).map((o) => (o.id === early.id ? { ...o, d: site.versions[0].id } : o)) })).then((ok) => { if (ok) setLast({ text: t('{{name}} stays as it is', { name: early.name }), undo: () => remap((m) => ({ over: (m.over ?? []).map((o) => (o.id === early.id ? early : o)) })) }) })} />}
              {carry && !onHand && <CarryAsk o={carry.o} x={carry.x} onAnswer={(yes) => void answerCarry(yes)} />}
              {site.whole && !onHand && <LevelsAsk project={project} asked={site.levels.asked.filter((q) => q.ask === 'renamed' || !q.streams.some((x) => heightAsked(site.models).has(x)))} onAnswer={(what, yes) => void tellRows(project.id, loadPerson(), 'person', what).then((id) => { if (!id) { setFailed(t('It could not be saved, and nothing changed. Try again.')); return } setLast({ text: yes ? t('The floors are joined') : t('The floors stay apart'), undo: () => untellRows(project.id, id) }) })} />}
              {!onHand && !one && joined.some((c) => c.out) && <p data-testid="site-outs" className="mb-2.5 text-[14px]"><span className="font-medium text-[var(--danger)]">{t('Out of service')}:</span> {joined.filter((c) => c.out).map((c, i) => <span key={c.id}>{i > 0 && ', '}<button type="button" onClick={() => ask({ join: c.id, stack: null, wall: null, spot: null, room: null, at: null, ...(!c.at.some((s) => s.floor.key === floor?.key) && c.at[0] ? { floor: c.at[0].floor.key } : {}) })} className={`min-h-[44px] sm:min-h-[26px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{c.code}</button> {t('since {{day}}', { day: shortText(c.out!.since.slice(0, 10), lang) })}</span>)}</p>}
              {found.length > 0 && site.whole && !onHand && !one && <p data-testid="site-found" className="mb-2.5 text-[13.5px] text-[var(--text-dim)]">{t('In the model, and nobody has said which levels they join:')} {found.slice(0, 6).map((f, i) => <span key={f.id}>{i > 0 && ' '}<button type="button" onClick={() => { ask({ floor: f.at[0].level }, true); startJoin(joiningOf(f)) }} className={`min-h-[44px] sm:min-h-[26px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{f.code || (f.type ? typeText(f.type, t) : t('Without a name'))}{i < Math.min(found.length, 6) - 1 && ','}</button></span>)}{found.length > 6 && ` ${t('and {{n}} more', { n: found.length - 6 })}`}</p>}
              {floors.length > 1 && <div role="group" aria-label={t('Floor')} className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1">{floors.map((f) => { const n = marksOn(f); return <button key={f.key} type="button" aria-pressed={!stacked && f.key === floor?.key} onClick={() => ask({ floor: f.key, stack: null, wall: null, spot: null, room: null }, true)} className={`shrink-0 min-h-[44px] sm:min-h-[32px] px-3 rounded-[8px] text-[13.5px] border ${!stacked && f.key === floor?.key ? 'border-[var(--accent)] text-[var(--text)] font-medium' : 'border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'} ${ring}`}>{f.name || f.key}{n > 0 && <span className="ml-1.5 tabular-nums text-[var(--text-dim)]">{n}</span>}</button> })}{!onHand && <button type="button" aria-pressed={stacked} onClick={() => ask({ stack: stacked ? null : '1' }, true)} className={`shrink-0 min-h-[44px] sm:min-h-[32px] px-3 rounded-[8px] text-[13.5px] ${stacked ? 'font-medium border border-[var(--accent)]' : 'text-[var(--accent-text)] hover:underline'} ${ring}`}>{t('All the levels')}</button>}</div>}
              {faced.length > 0 && <div data-testid="site-compare" className="mb-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px]">
                <div className="flex items-start justify-between gap-4">{faced.map((o, i) => <p key={o.id} className={`min-w-0 [overflow-wrap:anywhere] ${i ? 'text-right' : ''}`}><span className="font-medium">{o.name}</span><span className="block text-[12.5px] text-[var(--text-dim)]">{two.gone.has(o.id) ? t('Its file is not in this browser.') : sinceText(o, t, (d) => shortText(d, lang))}</span></p>)}</div>
                <div className="mt-1 flex items-center gap-3"><input type="range" min={0} max={100} value={Math.round(cut * 100)} onChange={(e) => setCut(Number(e.target.value) / 100)} aria-label={t('How much is seen of each one')} className="flex-1 min-w-0 min-h-[44px] sm:min-h-[30px] accent-[var(--accent)]" /><Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => setFacing(null)}>{t('Stop comparing')}</Quiet></div>
              </div>}
              {stacked ? <Stack floors={floors} planOf={planOf} sheetsOf={sheetsOf} joined={joined} walks={routes} floor={floor?.key ?? null} onFloor={(key) => ask({ floor: key, stack: null }, true)} onJoin={(id) => { const c = joined.find((x) => x.id === id); ask({ join: id, stack: null, wall: null, spot: null, room: null, at: null, ...(c && !c.at.some((s) => s.floor.key === floor?.key) ? { floor: c.at[0].floor.key } : {}) }) }} />
                : plan && plan.lines.length > 0 ? <PlanView seen={seen} axes={axes} axis={axis?.id ?? null} onPress={axes.length ? setPressed : undefined} pin={pressed} go={going} split={faced.length ? { left: two.sheets.find((x) => x.id === faced[0].id) ?? null, right: two.sheets.find((x) => x.id === faced[1].id) ?? null, at: cut } : null} plan={plan} marks={marks} chosen={chosen} wall={wall} lit={lit} onPhoto={see} places={places} room={room} onRoom={(id) => ask({ room: id, join: null, wall: null, spot: null, at: null })} joins={joins} join={join} onJoin={pressJoin} pick={joining && floor ? { points: joining.stops.filter((s) => floor.ids.includes(s.level)), label: t('Plan of {{floor}}. The arrows move the point, with Shift little by little, and Enter leaves it.', { floor: floor.name || floor.key }), onPick: (p) => setJoining({ ...joining, stops: [...joining.stops.filter((s) => !floor.ids.includes(s.level)), { level: floor.key, x: p.x, y: p.y }] }) } : lining ? { points: lining.points, line: true, loose: true, label: t('Plan of {{floor}}. The arrows move the point, with Shift little by little, and Enter leaves it.', { floor: floor?.name || '–' }), onPick: (p) => setLining((l) => l && { ...l, points: [...l.points, p] }) } : zoning && { points: zoning.points, ring: true, label: t('Plan of {{floor}}. The arrows move the corner, with Shift little by little, and Enter leaves it.', { floor: floor?.name || '–' }), onPick: (p) => setZoning((z) => z && { ...z, points: [...z.points, p] }) }} onSpot={(id) => ask({ spot: id, wall: null, room: null, at: null })} onWall={(g, under) => { setUnder(under ?? []); ask({ wall: g, spot: null, room: null, at: null }) }} placing={!!placing} had={hadAt} onPlace={(d) => void put(d)} walking={!!walking} onWalk={(w) => void walk(w)} frame={frame} base={map === 'loading' ? null : map?.base ?? null} sheets={laidAll} maps={brought.maps} lands={lands} full={chains.length + allLand.length + brought.drawings.length + brought.maps.length > 0} over={<><SheetList projectId={project.id} chains={chains} gone={gone} onChange={(doc, what) => void remap((m) => ({ over: (m.over ?? []).map((o) => (docOf(o) === doc ? { ...o, ...what } : o)) }))} onSince={(o, since) => void remap((m) => ({ over: (m.over ?? []).map((x) => (x.id === o.id ? { ...x, since } : x)) }))} onCompare={(a, b) => { setCut(0.5); setFacing({ a, b }) }} onUp={liftLaid} onAgain={(o) => setLaying(o)} onDrop={dropLaid} onNew={() => paperInput.current?.click()} /><BroughtTicks projectId={project.id} brought={brought} own={own} /><LandList list={allLand} lands={lands} bad={bad} onBring={toOwn} onChange={(id, what) => void remap((m) => ({ land: (m.land ?? []).map((l) => (l.id === id ? { ...l, ...what } : l)) }))} onDrop={dropLand} /></>} own={own} onBring={toOwn} onOwnGone={dropOwn} onBase={(base) => void remap((m) => { const g = own.find((x) => x.id === base?.id); return { base, ...(g && !m.own?.some((x) => x.id === g.id) ? { own: [...(m.own ?? []), g] } : {}) } })} className={`${onHand ? 'h-[48dvh]' : 'h-[36dvh]'} lg:h-[calc(100dvh-190px)] lg:min-h-[420px]`} />
                : onlySeen.length ? <Unmeasured list={onlySeen} onLong={sayLong} onPage={(o, page) => void remap((m) => ({ over: (m.over ?? []).map((x) => (x.id === o.id ? { ...x, page } : x)) }))} onDrop={dropLaid} />
                : arriving && !onlySeen.length ? arriving
                : site.whole && floor && (!floor.gone || !site.versions.length) ? <div data-testid="site-blank" className="h-[48dvh] rounded-[10px] border border-dashed border-[var(--border)] grid place-items-center px-8 text-center"><div className="max-w-[44ch]"><p className="text-[16px] font-medium">{floor.gone ? t('{{floor}} has no plan: its model is not in the project any more', { floor: floor.name || floor.key }) : t('Nothing is drawn on {{floor}} yet', { floor: floor.name || floor.key })}</p><p className="mt-1 text-[14px] text-[var(--text-dim)]">{floor.gone && marksOn(floor) > 0 ? t('Its photos keep their place. Add the model again, or lay a plan on it.') : t('Lay a plan on it: a PDF, a picture, an SVG or a DXF.')}</p><div className="mt-4 flex flex-wrap justify-center gap-2"><Primary className="!h-[44px] sm:!h-[36px]" onClick={() => paperInput.current?.click()}>{t('Lay a plan')}</Primary><Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => setNaming(true)}>{t('Levels')}</Quiet></div></div></div>
                : <div className="h-[48dvh] rounded-[10px] border border-dashed border-[var(--border)] grid place-items-center px-8 text-center text-[14px] text-[var(--text-dim)]"><div className="max-w-[48ch]">{site.reading ? t('Making the plan of {{name}}: {{n}} %', { name: site.reading.d.fileName, n: Math.round(site.reading.f * 100) }) : site.flat.length && !site.without.length ? t('This model has no floors, so there is no plan of them. Its photos are kept, sorted by visit.') : site.versions.length ? (site.without.some((x) => x.why === 'no-network') ? t('The plan of this model cannot be made without network. It will be made by itself when there is; the photos can be added now.') : t('There is no plan: the file of this project is not in this browser, or it could not be read.')) : t('It works with no model too: write the levels, lay a plan on each one and put the photos.')}{site.whole && !floors.length && <div data-testid="site-no-level" className="mt-4 flex flex-wrap justify-center gap-2"><Primary className="!h-[44px] sm:!h-[36px]" onClick={() => setNaming(true)}>{t('Add a level')}</Primary><Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => paperInput.current?.click()}>{t('Lay a plan')}</Quiet></div>}</div></div>}
              {!stacked && seenDay && chains.some((c) => c.all.length > 1 && c.now.on) && <p data-testid="site-plan-day" className="mt-2 text-[13.5px]">{chains.filter((c) => c.all.length > 1 && c.now.on).map((c) => (c.doubt ? doubtText({ o: c.now, doubt: c.doubt, who: c.who }, t) : t('On the day of this visit, {{name}} counted.', { name: c.now.name }))).join(' ')}</p>}
              <p className={`mt-2 text-[13px] leading-relaxed text-[var(--text-dim)] ${stacked ? 'hidden' : ''}`}>{plan && plan.lines.length > 0 && [paperOnly ? '' : plan.cut === null ? t('Nothing stands on this floor: only its edges are drawn.') : onHand ? '' : places.length ? t('Press a wall or a room to see its photos.') : plan.each ? (axes.length ? t('Press anything to know where it is along the axis, and to see the photos taken beside it.') : t('Press anything to see the photos taken beside it.')) : t('Press a wall to see its photos.'), ...(frame ? [] : [(site.versions.length ? t('This model has no place on the map, so photos are put by hand.') : t('Nobody has said where this is on the map, so the photos are put by hand.'))]), ...(site.reading ? [t('Making the plan of {{name}}: {{n}} %', { name: site.reading.d.fileName, n: Math.round(site.reading.f * 100) })] : []), ...(site.flat.length ? [t('Not on the plan, because they have no floors: {{list}}.', { list: site.flat.map((d) => d.fileName).join(', ') })] : []), ...(floor?.gone ? [site.lastOf(floor) ? t('This floor is not in the current version. Its plan is the one of {{version}}.', { version: site.lastOf(floor)!.label }) : t('This floor is not in the current version, and its last plan is not in this browser.')] : []), ...(site.without.length ? [t('Not on the plan, because their file could not be read: {{list}}.', { list: site.without.map((x) => x.d.fileName).join(', ') })] : [])].join(' ')}</p>
              {!stacked && !onHand && plan && plan.lines.length > 0 && (axes.length > 0 || site.noAxis.length > 0) && <AxisLine axes={axes} chosen={axis} onChoose={setAxisId} declared={!!site.axes.find((x) => `${streamOf(x.d)}|${x.g}` === axis?.id)?.says || typeof byHand.find((x) => x.id === axis?.id)?.first === 'number'} hand={byHand.some((x) => x.id === axis?.id)} off={((): string => { const a = byHand.find((x) => x.id === axis?.id), far = a && apart(a); return far ? apartSaid(far, t, lang) : '' })()} onEdit={() => { const a = byHand.find((x) => x.id === axis?.id); if (a) { setLast(null); setPressed(null); setLining(liningOf(a, lang)) } }} not={site.noAxis} at={pressed} onGo={(p) => { setPressed(p); setGoing(p) }} things={allThings} onThing={toThing} lang={lang} />}
              {!stacked && !onHand && plan?.each && !axes.length && !site.noAxis.length && allThings.length > 0 && <Find all={allThings} onPick={toThing} />}
              {!stacked && !onHand && plan && plan.lines.length > 0 && onlySeen.length > 0 && <p data-testid="site-loose" className="mt-2 text-[13.5px]">{t('Without measures, so it is not on the plan:')} {onlySeen.map((o, i) => <span key={o.id}>{i > 0 && ', '}<button type="button" onClick={() => sayLong(o)} className={`min-h-[44px] sm:min-h-[26px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{o.name}</button></span>)}</p>}
              {!stacked && plan && plan.lines.length > 0 && !onHand && <div className="mt-2 flex sm:flex-wrap items-center gap-2 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0 [&>*]:shrink-0">
                {places.length > 0 && <select aria-label={t('Rooms and zones')} data-testid="site-rooms" value={asked?.id ?? ''} onChange={(e) => ask({ room: e.target.value || null, wall: null, spot: null, at: null })} className={`${inputClass} !w-auto max-w-[240px]`}><option value="">{t('Rooms and zones')}</option>{[...places].sort((a, b) => a.name.localeCompare(b.name, lang, { numeric: true })).map((p) => <option key={p.id} value={p.id}>{p.code ? `${p.name} · ${p.code}` : p.name}</option>)}</select>}
                <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => drawZone(null)}>{t('Draw a zone')}</Quiet>
                {!plan.each && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => startJoin({ id: null, code: '', type: null, runs: null, stops: [] })}>{t('Mark a stair or a lift')}</Quiet>}
                {floor && (plan.each || (paperOnly && !site.versions.length)) && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { setLast(null); setPressed(null); setLining({ id: null, name: '', facing: '', first: '', last: '', points: [], level: floor.key }) }}>{t('Mark the axis')}</Quiet>}
                <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setNaming(true)}>{t('Levels')}</Quiet>
                {map !== 'loading' && (!frame || put0 || frame.margin === null) && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setSettling(true)}>{frame ? t('Correct its place on the map') : t('Put it on the map')}</Quiet>}
                <Quiet className="!h-[44px] sm:!h-[34px]" onClick={toOwn}>{seenWord('Maps and drawings')}</Quiet>
                {!printing && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setPrinting(true)}>{t('Share the plan')}</Quiet>}
              </div>}
              {!stacked && printing && plan && plan.lines.length > 0 && !onHand && <PrintPlan name={`${project.name} · ${floor?.name || floor?.key || ''}`} make={onPaper} onClose={() => setPrinting(false)} />}
            </section>
          </div>
        )}
      {levelsDialog(papers[0] && !floors.length ? asLevel(papers[0].name) : '')}
      {camera !== null && <CameraOver like={known.get(camera)?.p ?? null} onShot={shot} onWrong={() => void wrong()} onClose={() => setCamera(null)} />}
      {reading && <p role="status" data-testid="site-reading" className="sticky bottom-[calc(72px+var(--dock,0px)+env(safe-area-inset-bottom))] md:bottom-[calc(12px+var(--dock,0px))] z-[5] mt-4 mx-auto w-fit max-w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] px-4 py-2.5 text-[14px] [overflow-wrap:anywhere]">{t('Reading {{name}}…', { name: reading })}</p>}
      {likePlan[0] && !naming && <div role="status" data-testid="site-drawn" className="sticky bottom-[calc(72px+var(--dock,0px)+env(safe-area-inset-bottom))] md:bottom-[calc(12px+var(--dock,0px))] z-[6] mt-4 mx-auto w-fit max-w-full flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] pl-4 pr-2 py-1.5 text-[14px]"><span className="min-w-0 mr-1 [overflow-wrap:anywhere]">{t('{{name}} looks like a plan, not a photo.', { name: likePlan[0].name })}</span><Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => { setPapers((l) => [...l, likePlan[0]]); setLikePlan(likePlan.slice(1)) }}>{t('Use it as a plan')}</Quiet><Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => { setLikePlan(likePlan.slice(1)); void startTaking(project.id, [likePlan[0]], loadPerson()) }}>{t('It is a photo')}</Quiet></div>}
      {/* On a phone it steps aside while something is written: the field may be under it. */}
      {last && !likePlan.length && !naming && <div ref={saidBox} tabIndex={-1} role="status" data-testid="site-said" className={`outline-none ${open ? 'max-md:fixed max-md:inset-x-4 max-md:!mt-0 max-md:z-20 md:sticky max-md:[[data-testid=site-page]:has(input:focus,textarea:focus)_&]:invisible' : 'sticky'} ${reported && !open ? 'bottom-[calc(136px+var(--dock,0px)+env(safe-area-inset-bottom))] md:bottom-[calc(76px+var(--dock,0px))]' : 'bottom-[calc(72px+var(--dock,0px)+env(safe-area-inset-bottom))] md:bottom-[calc(12px+var(--dock,0px))]'} z-[5] mt-4 mx-auto w-fit max-w-full flex items-center gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] pl-4 pr-2 py-1.5 text-[14px]`}><span className="min-w-0 [overflow-wrap:anywhere]">{last.text}</span>{last.undo ? <Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => { void last.undo!().then((ok) => (ok ? setLast(null) : setFailed(t('It could not be saved, and nothing changed. Try again.')))) }}>{t('Undo')}</Quiet> : null}<button type="button" onClick={() => setLast(null)} aria-label={t('Close')} className={`w-11 h-11 sm:w-8 sm:h-8 shrink-0 grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X size={15} aria-hidden /></button></div>}
    </div>
  )

  function levelsDialog(first: string): React.ReactNode {
    const held = (f: Floor): boolean => !!f.held || joined.some((c) => c.at.some((s) => s.floor.key === f.key)) || routes.some((r) => r.legs.some((l) => !!l.level && f.ids.includes(l.level)))
    return naming && <LevelsDialog floors={floors} held={held} first={first} onMade={laying ? (id) => { setNaming(false); ask({ floor: id }, true) } : undefined} waits={papers.map((f) => f.name).join(', ')} onSay={tellAll} onClose={(added) => { setNaming(false); if (!added && !floors.length && papers.length) { setLast({ text: t('{{name}} was not kept: it needs a level. Drop it again when there is one.', { name: papers.map((f) => f.name).join(', ') }), undo: null }); setPapers([]) } }}
      said={last?.undo && <p role="status" data-testid="site-said" className="flex flex-wrap items-center justify-between gap-2 text-[14px]"><span className="min-w-0 [overflow-wrap:anywhere]">{last.text}</span><Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => { void last.undo!().then((ok) => (ok ? setLast(null) : setFailed(t('It could not be saved, and nothing changed. Try again.')))) }}>{t('Undo')}</Quiet></p>} />
  }
  /** The one it repeats, or the first that repeats it. */
  function pairOf(p: Proof): Proof | null {
    const first = linksOf(p).find((l) => l.value.to === 'proof')?.value.id
    return (first ? known.get(first)?.p : proofs.find((x) => linksOf(x).some((l) => l.value.to === 'proof' && l.value.id === p.id))) ?? null
  }
  /** There is something to press on. */
  function drawn(f: Floor | undefined): boolean { return !!f && (planOf(f).lines.length > 0 || allLaid.some((o) => o.storey === f.key)) }
  function marksOn(f: Floor): number { return proofs.filter((p) => { const k = known.get(p.id)!; return !!k.where && k.floor?.value.key === f.key }).length }
}

function CameraOver({ like, onShot, onWrong, onClose }: { like: Proof | null; onShot: (f: File, like: Proof | null) => void; onWrong: () => void; onClose: () => void }) {
  const url = usePicture(like?.id ?? '', 'work')
  // To repeat, it opens with the one of before already on top.
  return like && url === null ? null : <Camera ghost={(like && url) || null} onShot={(f) => onShot(f, like)} onWrong={onWrong} onClose={onClose} />
}

/** Nothing yet. What is said is what can be done with this device: nobody drops anything on a phone. */
function EmptySite({ choose, small = false, low = false }: { choose: ReturnType<typeof useChoose>; small?: boolean; /** There is a plan or a scan already: what it says goes first. */ low?: boolean }) {
  const { t } = useS(), touch = matchMedia('(pointer: coarse)').matches, words = <span className={small ? 'max-w-[40ch]' : 'max-w-[46ch]'}><ImagePlus size={low ? 20 : 26} aria-hidden className={`mx-auto ${low ? 'mb-2' : 'mb-4'} text-[var(--accent)]`} /><span className={`block ${low ? 'text-[15px]' : 'text-[19px]'} font-semibold tracking-[-0.01em]`}>{touch ? t('Add the photos and the plans of the site') : t('Drop here the photos and the plans of the site')}</span>
    {!touch && <span className="block mt-1.5 text-[14.5px] text-[var(--accent-text)]">{t('or press to choose them, or paste them')}</span>}
    {!small && <span className="block mt-2.5 text-[14.5px] leading-relaxed text-[var(--text-dim)]">{t('All of them at once. They sort themselves by visit and go to their place on the plan, when the photo says it. They do not leave this browser.')}</span>}
    {touch && /iPhone|iPad/i.test(navigator.userAgent) && <span className="block mt-2.5 text-[14px] text-[var(--text-dim)]">{t('Choose them here: the Photos app cannot share with a web page.')}</span>}</span>
  const box = `w-full ${low ? 'min-h-[132px]' : small ? 'min-h-[30dvh] lg:min-h-[46dvh]' : 'min-h-[46dvh]'} grid place-items-center rounded-[12px] border border-dashed border-[var(--border-control)] px-6 text-center`
  return choose.doors ? <div data-testid="site-empty" className={`${box} ${low ? 'py-4 gap-3' : 'py-8 gap-6'} content-center`}>{words}{choose.doors}</div>
    : <button type="button" onClick={choose.open} data-testid="site-empty" className={`${box} hover:bg-[var(--surface-2)] ${ring}`}>{words}</button>
}
