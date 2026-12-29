// The plan of a floor with the photos on it. A sharp cone: somebody put it
// there. A wide one that fades: what the phone said. A ring without a cone:
// nobody knows which way it looked. It is told by the shape, not by the colour.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Maximize2, Minus, Plus } from 'lucide-react'
import { boundsOf, buildingOf, type Plan } from '../../../../lib/evidence/plan'
import { placeUnder, type Place } from '../../../../lib/evidence/rooms'
import type { PlanPoint } from '../../../../lib/evidence/types'
import { scaleBar } from '../../../../lib/evidence/ground'
import type { Frame } from '../../../../lib/evidence/frame'
import type { SiteMap } from '../../../../lib/evidence/types'
import { wsLocale } from '../../i18n'
import { pressAt } from '../../../../lib/evidence/place'
import type { Placement } from '../../../../lib/drawing/types'
import type { ConnectorType } from '../../../../lib/evidence/connectors'
import { sourceOf, type OwnGround } from '../../../../lib/evidence/own-ground'
import type { GroundSource } from '../../../../lib/evidence/ground-paint'
import type { Cut } from '../../../../lib/evidence/own/said'
import type { OnPlan } from '../../../../lib/evidence/own/seat'
import { useSceneTheme } from '../round/viewer/scene'
import AxisOn, { type AxisDrawn } from './AxisOn'
import Ground, { type GroundState } from './Ground'
import GroundPick from './GroundPick'
import type { LandOn } from './Lands'
import { cone, CONE, gather, GLASS, JOIN, landNames, RAD, STRUCTURE } from './draw'
import { allUnder, elementUnder } from './under'
import { useS } from './strings'

export interface Mark { id: string; at: PlanPoint; deg: number | null; field: number; byHand: boolean; /** Metres it may be off; null, nobody knows. */ margin: number | null; label: string; /** It is one of several taken from one place (./same-place): they are one mark. */ place?: { id: string; at: PlanPoint; last: string; label: string } }
interface View { cx: number; cy: number; /** Pixels in a metre. */ k: number }
/** Middle and size of what is looked at, in metres. */
export interface Seen { cx: number; cy: number; w: number; h: number }
/** Something laid on the plan: a picture, or lines when there is none. In widths of the sheet, from its top left corner. */
export interface Sheet { id: string; url: string | null; ink: boolean; tall: number; lines: Float32Array; placement: Placement; opacity: number; /** It brings its own corners (../own): it may lean, and be of other steps in each direction. */ seat?: OnPlan; /** What is not seen of each side, in parts of it. */ cut?: Cut | null }
/** A map over the ground. */
export interface OverMap { id: string; source: GroundSource; opacity: number }
/** Pressing says a point; near a corner it goes to the corner (`pressAt`). */
export interface Pick { points: readonly PlanPoint[]; onPick: (p: PlanPoint, /** Metres that it can be off. */ doubt: number) => void; label: string; /** The points go round something. */ ring?: boolean; /** They go one after another. */ line?: true; /** Exactly where it is pressed: nobody walks along the corners of the walls. */ loose?: true; /** The stairs can be pressed too. */ joins?: true }
/** A stair, an escalator, a lift: where it stops on this floor. `pale`: only proposed by the file. */
export interface JoinMark { id: string; at: PlanPoint; code: string; type: ConnectorType; out: boolean; pale?: true }
/** The way somebody went on this floor, with its pictures, and from where one looks. */
export interface Track { /** Where the picture of another day was, when two are compared. */ other?: PlanPoint | null; ways: ReadonlyArray<ReadonlyArray<readonly [number, number]>>; dots: ReadonlyArray<{ id: string; at: PlanPoint; label: string; /** Somebody said that it was here. */ sure: boolean }>; me: { at: PlanPoint; deg: number; field: number; margin: number; /** Nobody has said where the camera looked. */ guess?: boolean } | null; /** Its first corner is on this floor, or it has none yet: it may be out of the building. */ outside?: boolean; /** The stair that one has just come by: a corner beside it is not going back. */ came?: string | null; onDot?: (id: string) => void }
const NO_JOINS: readonly JoinMark[] = [], AROUND_M = 10, EDGE_M = 3
/** Drawn in a square of 16. */
const GLYPHS: Record<ConnectorType, string> = { stair: 'M2 13h3v-3h3V7h3V4h3', escalator: 'M2 13h3L11 4h3M8 13.500h5M11.5 11.500l2 2l-2 2', lift: 'M3 2h10v12H3zM8 2v12M5 9l0-3M11 7l0 3', ramp: 'M2 13L14 5V13Z', access: 'M4 14V3h8v11M9.5 9v.1M2 14h12' }
export interface Placing { deg: number | null; at: PlanPoint }
/** With the keys nothing goes out of sight. */
const EDGE_PX = 40

const NO_AXES: readonly AxisDrawn[] = [], GO_M = 60
const NO_SHEETS: readonly Sheet[] = [], NO_LANDS: readonly LandOn[] = [], NO_MAPS: readonly OverMap[] = [], NO_PLACES: readonly Place[] = []
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'

export default function PlanView({ plan, marks, chosen, wall, lit, onPhoto, onSpot, onWall, placing, had = null, onPlace, walking = false, onWalk, frame = null, base = null, onBase, own, onBring, onOwnGone, maps = NO_MAPS, onMap, roam = 0, sheets = NO_SHEETS, lands = NO_LANDS, split = null, pick = null, places = NO_PLACES, room = null, onRoom, joins = NO_JOINS, join = null, onJoin, track = null, over, full = false, seen, bare = false, axes = NO_AXES, axis = null, onPress, pin = null, go = null, className = '' }: {
  plan: Plan; marks: readonly Mark[]; chosen: string | null
  /** GlobalId of the wall whose photos are asked for. */ wall: string | null
  /** What the chosen photo has in sight. */ lit: ReadonlySet<string>
  onPhoto: (id: string) => void; /** Several photos of the same spot: one of them. */ onSpot: (id: string) => void; onWall: (g: string | null, /** On a work seen from above: all that is under the finger, the most likely first. */ under?: string[]) => void
  /** A photo is being put: pressing says where, and dragging which way. */ placing: boolean; /** Where it is now, to correct it from there. */ had?: Placing | null
  onPlace: (p: Placing) => void
  /** The way somebody went is being drawn: the finger does not move the plan. */
  walking?: boolean
  onWalk?: (path: PlanPoint[]) => void
  /** Rooms and zones, and the one that is asked for. */ places?: readonly Place[]; room?: string | null; onRoom?: (id: string) => void
  /** The walk that is open. */ track?: Track | null
  /** Roads and tracks with their numbers, and the one that is written. */ axes?: readonly AxisDrawn[]; axis?: string | null; /** Any press that asks for something. */ onPress?: (p: PlanPoint) => void; /** The place that was pressed or asked for. */ pin?: PlanPoint | null; /** The plan goes there: a new one each time. */ go?: (PlanPoint & { /** Metres that are seen from side to side. */ wide?: number }) | null
  /** What joins this floor with others, and the one that is asked for. */ joins?: readonly JoinMark[]; join?: string | null; onJoin?: (id: string) => void
  /** Maps drawn over the ground, the lowest first, and how each one goes. */ maps?: readonly OverMap[]; onMap?: (id: string, s: GroundState) => void; /** Metres that one can go away from what is drawn. */ roam?: number
  sheets?: readonly Sheet[]; /** Two sheets, one on each side of a line: `at` goes from 0, the left, to 1. */ split?: { left: Sheet | readonly Sheet[] | null; right: Sheet | readonly Sheet[] | null; at: number } | null; /** Data with a place of its own. */ lands?: readonly LandOn[]; pick?: Pick | null; /** What else can go over the plan: goes under the grounds. */ over?: React.ReactNode; /** There is something over it. */ full?: boolean; /** What is on the screen now, for whoever wants to print it. */ seen?: React.MutableRefObject<Seen | null>; /** Of something that has no metres: no scale. */ bare?: boolean
  /** Where the project is in the world, and what goes under it. */ frame?: Frame | null; base?: SiteMap['base']; onBase?: (b: SiteMap['base']) => void; /** Grounds of the person. */ own?: readonly OwnGround[]; /** The door by which one of theirs comes in. */ onBring?: () => void; onOwnGone?: (g: OwnGround) => void
  className?: string
}) {
  const { t } = useS(), box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ w: 0, h: 0 }), [view, setView] = useState<View | null>(null), [draft, setDraft] = useState<Placing | null>(null), [way, setWay] = useState<PlanPoint[]>([]), [pen, setPen] = useState<PlanPoint | null>(null), /** Where the keys are. */ [eye, setEye] = useState<PlanPoint | null>(null)
  const bounds = useMemo(() => axes.reduce((b, a) => a.axis.path.reduce((q, [x, y]) => q && { x0: Math.min(q.x0, x), y0: Math.min(q.y0, y), x1: Math.max(q.x1, x), y1: Math.max(q.y1, y) }, b), boundsOf(plan)), [plan, axes]), hands = useRef(new Map<number, { x: number; y: number }>()), start = useRef<{ x: number; y: number; view: View; moved: boolean; gap: number } | null>(null)
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight })); o.observe(el); return () => o.disconnect() }, [])

  const fit = (b: typeof bounds): View | null => (b && size.w && size.h ? { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, k: Math.min((size.w - 48) / Math.max(1, b.x1 - b.x0), (size.h - 48) / Math.max(1, b.y1 - b.y0)) } : null)
  /** The building and the photos: one taken from the street is farther out. */
  const all = (): void => { const b = buildingOf(plan); if (!b || !marks.length) { setView(null); return } const w = marks.reduce((a, m) => ({ x0: Math.min(a.x0, m.at.x), y0: Math.min(a.y0, m.at.y), x1: Math.max(a.x1, m.at.x), y1: Math.max(a.y1, m.at.y) }), b); setView(w.x0 < b.x0 || w.y0 < b.y0 || w.x1 > b.x1 || w.y1 > b.y1 ? fit(w) : null) }
  /** It opens on the building; going away, all the land can be seen. A walk begins outside: while it is drawn there is pavement around, and then all its way is seen. */
  const drawing = !!pick?.joins, ways = track?.ways, around = track?.outside ? AROUND_M : 0
  /** Only some pillars are drawn, and the photos are around: it opens on the photos too. */
  const around0 = useMemo(() => { const b = buildingOf(plan), out = b ? marks.filter((m) => m.at.x < b.x0 || m.at.x > b.x1 || m.at.y < b.y0 || m.at.y > b.y1).length : 0; return out * 2 > marks.length ? marks.reduce((a, m) => ({ x0: Math.min(a.x0, m.at.x), y0: Math.min(a.y0, m.at.y), x1: Math.max(a.x1, m.at.x), y1: Math.max(a.y1, m.at.y) }), b!) : null }, [plan, marks]), wide0 = around0 ? [around0.x0, around0.y0, around0.x1, around0.y1].join() : ''
  const whole = useMemo(() => { const b = buildingOf(plan); if (!b || !ways) return fit(around0 ?? b); if (drawing) return fit({ x0: b.x0 - around, y0: b.y0 - around, x1: b.x1 + around, y1: b.y1 + around }); return fit(ways.flat().reduce((a, [x, y]) => ({ x0: Math.min(a.x0, x - EDGE_M), y0: Math.min(a.y0, y - EDGE_M), x1: Math.max(a.x1, x + EDGE_M), y1: Math.max(a.y1, y + EDGE_M) }), b)) }, [plan, size, drawing, around, drawing ? !!ways : ways, wide0]), least = (useMemo(() => fit(bounds), [bounds, size])?.k ?? 1) * (base || lands.length || maps.length || roam ? 0.01 : 0.5) // eslint-disable-line react-hooks/exhaustive-deps
  // Another floor of the same building keeps the place; the first time it is seen whole.
  const v = view ?? whole
  const X = (x: number): number => (x - v!.cx) * v!.k + size.w / 2, Y = (y: number): number => size.h / 2 - (y - v!.cy) * v!.k
  const back = useCallback((px: number, py: number): PlanPoint => ({ x: (px - size.w / 2) / v!.k + v!.cx, y: (size.h / 2 - py) / v!.k + v!.cy }), [size, v])
  const zoom = useCallback((f: number, px = size.w / 2, py = size.h / 2) => setView(() => { if (!v || !whole) return null; const k = Math.max(least, Math.min(400, v.k * f)), x = (px - size.w / 2) / v.k + v.cx, y = (size.h / 2 - py) / v.k + v.cy; return { k, cx: x - (px - size.w / 2) / k, cy: y - (size.h / 2 - py) / k } }), [v, whole, size])
  useEffect(() => { const el = box.current; if (!el) return; const on = (e: WheelEvent): void => { e.preventDefault(); const r = el.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), e.clientX - r.left, e.clientY - r.top) }; el.addEventListener('wheel', on, { passive: false }); return () => el.removeEventListener('wheel', on) }, [zoom])
  useEffect(() => { setDraft(null); setWay([]); setPen(null); if (placing || walking) { box.current?.focus({ preventScroll: true }); if (box.current?.matches(':focus-visible')) box.current.scrollIntoView?.({ block: 'center' }) } }, [placing, walking, plan])

  const went = useRef<PlanPoint | null>(null)
  useEffect(() => { if (!go || !size.w || went.current === go) return; went.current = go; setView((o) => ({ cx: go.x, cy: go.y, k: Math.max(o?.k ?? 0, size.w / (go.wide ?? GO_M)) })) }, [go, size])

  const busy = placing || walking || !!pick, dark = useSceneTheme() === 'dark', source = useMemo(() => { return base && frame ? sourceOf(base.id, own, dark) : null }, [base, own, frame, dark]), [ground, setGround] = useState<GroundState>('coming'), /** What is under the sheets is dark: a photo of the ground is not, whatever the theme. */ night = dark && !bare && (!source || !!source.vector) // eslint-disable-line react-hooks/exhaustive-deps
  const middle = useMemo(() => { const b = buildingOf(plan); return b ? { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 } : { x: 0, y: 0 } }, [plan]), bar = v && scaleBar(v.k)
  if (seen) seen.current = v && size.w ? { cx: v.cx, cy: v.cy, w: size.w / v.k, h: size.h / v.k } : null
  // The lines never move inside the picture: only its matrix does.
  const drawn = useMemo(() => {
    const L = plan.lines, parts = { thick: '', glass: '', thin: '' }, one = new Map<string, string>()
    // Of a sheet the lines are only to press on: it draws itself.
    for (let i = 0; i < (bare ? 0 : plan.of.length); i++) {
      const e = plan.elements[plan.of[i]], d = `M${L[i * 4].toFixed(3)} ${L[i * 4 + 1].toFixed(3)}L${L[i * 4 + 2].toFixed(3)} ${L[i * 4 + 3].toFixed(3)}`
      parts[GLASS.test(e.c) ? 'glass' : STRUCTURE.test(e.c) ? 'thick' : 'thin'] += d
      if (e.g && (e.g === wall || lit.has(e.g))) one.set(e.g, (one.get(e.g) ?? '') + d)
    }
    return { ...parts, one }
  }, [plan, wall, lit, bare])

  /** Photos closer than a finger are one, with how many. */
  const groups = useMemo(() => {
    if (!v) return []
    return gather(marks, X, Y, chosen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marks, v, size, chosen])

  /** A wall under the finger, or the room it is in. */
  const ask = (px: number, py: number): void => { onPress?.(back(px, py)); const g = nearest(px, py), r = g ? null : placeUnder(places, back(px, py)); if (r && onRoom) onRoom(r.id); else onWall(g, plan.each && g ? allUnder(plan, back(px, py).x, back(px, py).y, 14 / v!.k) : undefined) }
  const nearest = (px: number, py: number): string | null => { const p = back(px, py); return elementUnder(plan, p.x, p.y, 14 / v!.k) }

  const at = (e: React.PointerEvent): { x: number; y: number } => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const down = (e: React.PointerEvent): void => {
    if (!v || (e.target as Element).closest('[data-mark],button')) return
    setEye(null)
    const p = at(e); hands.current.set(e.pointerId, p); box.current!.setPointerCapture(e.pointerId)
    const two = [...hands.current.values()]
    start.current = { ...p, view: v, moved: false, gap: two.length > 1 ? Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y) : 0 }
    if (placing && two.length === 1) setDraft({ at: back(p.x, p.y), deg: null }); else setDraft(null)
    // After the keys, it goes on from there; two fingers are for getting closer.
    if (walking) { setPen(null); setWay((w) => (two.length === 1 ? [...w, back(p.x, p.y)] : w.slice(0, -1))) }
  }
  const move = (e: React.PointerEvent): void => {
    const s = start.current, h = hands.current
    if (!s || !h.has(e.pointerId)) return
    const p = at(e); h.set(e.pointerId, p)
    const two = [...h.values()]
    if (two.length > 1) { const gap = Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y); if (s.gap) zoom(gap / s.gap, (two[0].x + two[1].x) / 2, (two[0].y + two[1].y) / 2); s.gap = gap; s.moved = true; return }
    const dx = p.x - s.x, dy = p.y - s.y
    if (Math.hypot(dx, dy) > 6) s.moved = true
    if (!s.moved) return
    if (walking) { const q = back(p.x, p.y); setWay((w) => (w.length && Math.hypot(w[w.length - 1].x - q.x, w[w.length - 1].y - q.y) * v!.k < 3 ? w : [...w, q])); return }
    if (placing) setDraft((d) => d && { ...d, deg: Math.hypot(dx, dy) > 12 ? (Math.atan2(dx, -dy) / RAD + 360) % 360 : null })
    // Seen whole, a finger scrolls the page; closer, it moves the plan. It never goes out of sight.
    else if (view || e.pointerType !== 'touch') { const b = bounds, n = (x: number, a: number, z: number): number => Math.max(a, Math.min(z, x)), cx = s.view.cx - dx / s.view.k, cy = s.view.cy + dy / s.view.k; setView({ ...s.view, cx: b ? n(cx, b.x0 - roam, b.x1 + roam) : cx, cy: b ? n(cy, b.y0 - roam, b.y1 + roam) : cy }) }
  }
  const up = (e: React.PointerEvent): void => {
    const s = start.current; if (!hands.current.delete(e.pointerId) || !s) return
    if (hands.current.size) { start.current = null; hands.current.clear(); return }
    start.current = null
    if (e.type === 'pointercancel') { setDraft(null); return }
    if (placing) { if (draft) onPlace(draft); return }
    // A press alone draws nothing.
    if (walking) { if (s.moved && way.length > 1) onWalk?.(way); else setWay((w) => w.slice(0, -1)); return }
    if (!s.moved) { const p = at(e); if (pick) { const q = back(p.x, p.y); const r = pick.loose ? { at: q, doubt: 0 } : pressAt(plan.lines, plan.origin, q, 11 / v!.k); pick.onPick(r.at, r.doubt) } else ask(p.x, p.y) }
  }
  // Without a mouse: the arrows move it, with Shift they turn it, and Enter leaves it there.
  const held = useRef(0)
  const keys = (e: React.KeyboardEvent): void => {
    if (e.target !== e.currentTarget || !v) return
    if (e.key === '+' || e.key === '-') { zoom(e.key === '+' ? 1.3 : 1 / 1.3); return }
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, dy = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
    if (pick && e.key === 'Enter' && draft) { e.preventDefault(); const r = pick.loose ? { at: draft.at, doubt: 0 } : pressAt(plan.lines, plan.origin, draft.at, 6 / v.k); pick.onPick(r.at, r.doubt); return }
    if (placing && e.key === 'Enter' && draft) { e.preventDefault(); onPlace(draft); return }
    if (walking && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); const w = pen ? [...way, pen] : way; setPen(null); if (e.key === ' ') setWay(w); else if (w.length > 1) onWalk?.(w); return }
    if (walking && e.key === 'Backspace') { e.preventDefault(); setPen(null); setWay(way.slice(0, -1)); return }
    if (!busy && e.key === 'Enter' && eye) { e.preventDefault(); ask(X(eye.x), Y(eye.y)); return }
    if (!dx && !dy) return
    e.preventDefault()
    if (walking) { setPen((q) => { const a = q ?? way[way.length - 1] ?? { x: v.cx, y: v.cy }, step = e.shiftKey ? 0.1 : 0.5; return { x: a.x + dx * step, y: a.y + dy * step } }); return }
    // A mark that goes over the walls, and Enter asks for the one under it. It takes the plan along.
    if (!placing && !pick) { if (!bounds) return; const step = e.shiftKey ? 4 : 16, q = eye ?? { x: v.cx, y: v.cy }, b = bounds!, n = { x: Math.max(b.x0, Math.min(b.x1, q.x + (dx * step) / v.k)), y: Math.max(b.y0, Math.min(b.y1, q.y + (dy * step) / v.k)) }, sx = X(n.x), sy = Y(n.y); setEye(n); if (sx < 30 || sx > size.w - 30 || sy < 30 || sy > size.h - 30) setView({ ...v, cx: v.cx + (dx * step) / v.k, cy: v.cy + (dy * step) / v.k }); return }
    // Held down it goes faster: twenty metres of a platform were eighty presses.
    held.current = e.repeat ? held.current + 1 : 0
    const step = pick ? (e.shiftKey ? 2 : 14) / v.k : held.current > 12 ? 2 : held.current > 4 ? 1 : 0.25
    const q = draft ?? (placing ? had : null) ?? { at: { x: v.cx, y: v.cy }, deg: null }, n: Placing = e.shiftKey && !pick ? { ...q, deg: ((q.deg ?? 0) + (dx || -dy) * 10 + 360) % 360 } : { ...q, at: { x: q.at.x + dx * step, y: q.at.y + dy * step } }, sx = X(n.at.x), sy = Y(n.at.y)
    setDraft(n); if (sx < EDGE_PX || sx > size.w - EDGE_PX || sy < EDGE_PX || sy > size.h - EDGE_PX) setView({ ...v, cx: n.at.x, cy: n.at.y })
  }

  const matrix = v ? `matrix(${v.k} 0 0 ${-v.k} ${X(plan.origin[0])} ${Y(plan.origin[1])})` : ''
  return (
    <div ref={box} data-testid="site-plan" tabIndex={0} role="group" aria-label={pick ? pick.label : walking ? t('Plan of {{floor}}. The arrows move the pen, Space leaves a corner there and Enter ends the walk.', { floor: plan.storey.name || '–' }) : placing ? t('Plan of {{floor}}. The arrows move the photo, Shift and the arrows turn it, Enter leaves it there.', { floor: plan.storey.name || '–' }) : t('Plan of {{floor}}. The arrows move the mark, with Shift little by little, and Enter shows the photos of the wall under it.', { floor: plan.storey.name || '–' })} onKeyDown={keys} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      className={`relative overflow-hidden ${busy || view ? 'touch-none' : 'touch-pan-y'} select-none rounded-[10px] bg-[var(--surface)] border border-[var(--border)] ${busy ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'} ${ring} ${className}`}>
      {v && source && <Ground key={source.id} frame={frame!} source={source} opacity={base!.opacity} dark={dark} lang={wsLocale()} cx={v.cx} cy={v.cy} k={v.k} w={size.w} h={size.h} onState={setGround} />}
      {v && frame && maps.map((m) => <Ground key={m.id} frame={frame} source={m.source} opacity={m.opacity} dark={dark} lang={wsLocale()} cx={v.cx} cy={v.cy} k={v.k} w={size.w} h={size.h} onState={(s) => onMap?.(m.id, s)} />)}
      {v && (
        <svg width={size.w} height={size.h} className="absolute inset-0 block">
          <defs><radialGradient id="site-fade" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={CONE * 1.35}><stop offset="0" stopColor="var(--accent)" stopOpacity=".55" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient></defs>
          <g transform={matrix} aria-hidden data-testid="site-sheets">{sheets.map((s) => <SheetOn key={s.id} s={s} dark={night} origin={plan.origin} />)}</g>
          {split && <g aria-hidden data-testid="site-split">
            <defs><clipPath id="site-split-l"><rect width={size.w * split.at} height={size.h} /></clipPath><clipPath id="site-split-r"><rect x={size.w * split.at} width={size.w * (1 - split.at)} height={size.h} /></clipPath></defs>
            {([['l', split.left], ['r', split.right]] as const).map(([side, s]) => s && <g key={side} data-side={side} clipPath={`url(#site-split-${side})`}><g transform={matrix}>{(Array.isArray(s) ? s as readonly Sheet[] : [{ ...(s as Sheet), opacity: 1 }]).map((x) => <SheetOn key={x.id} s={x} dark={night} origin={plan.origin} />)}</g></g>)}
            <path d={`M${size.w * split.at} 0V${size.h}`} stroke="var(--accent)" strokeWidth={2} />
          </g>}
          {!bare && <g transform={matrix} fill="none" strokeLinejoin="round" aria-hidden data-testid="site-land-drawn">{lands.map((l) => <g key={l.id}>
            {(source || maps.length > 0) && <path d={l.areas + l.lines} stroke="var(--surface)" strokeWidth={5} vectorEffect="non-scaling-stroke" opacity={0.75} />}
            <path d={l.areas} fill="var(--info)" fillOpacity={0.05} fillRule="evenodd" stroke="var(--info)" strokeWidth={1.8} vectorEffect="non-scaling-stroke" /><path d={l.lines} stroke="var(--info)" strokeWidth={2.4} vectorEffect="non-scaling-stroke" /></g>)}</g>}
          <g transform={matrix} fill="none" strokeLinecap="round" aria-hidden opacity={split ? 0.18 : 1}>
            {(source || maps.length > 0 || sheets.length > 0) && !bare && <path d={drawn.thick + drawn.glass} stroke="var(--surface)" strokeWidth={5} vectorEffect="non-scaling-stroke" opacity={0.8} />}
            <path d={drawn.thin} stroke={source ? 'var(--text-dim)' : 'var(--text-faint)'} strokeWidth={0.7} vectorEffect="non-scaling-stroke" opacity={0.6} />
            <path d={drawn.glass} stroke="var(--text-dim)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
            <path d={drawn.thick} stroke="var(--text)" strokeWidth={1.3} vectorEffect="non-scaling-stroke" />
            {[...drawn.one].map(([g, d]) => <path key={g} d={d} stroke="var(--accent)" strokeWidth={g === wall ? 5 : 3} vectorEffect="non-scaling-stroke" opacity={g === wall ? 1 : 0.75} />)}
          </g>
          {!bare && !busy && <g aria-hidden>{lands.map((l) => <g key={l.id}>{l.points.map((q, i) => ({ i, x: X(q.x), y: Y(q.y) })).filter((q) => q.x > -9 && q.y > -9 && q.x < size.w + 9 && q.y < size.h + 9).map((q) => <path key={q.i} d={`M${q.x} ${q.y - 6}l6 6l-6 6l-6 -6Z`} fill="var(--info)" stroke="var(--surface)" strokeWidth={1.5} />)}
            {landNames(l, X, Y, v.k, size).map((n, i) => <text key={i} x={n.x} y={n.y} textAnchor="middle" fontSize={11.5} fill="var(--info)" stroke="var(--surface)" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke">{n.text}</text>)}</g>)}</g>}
          {!bare && !busy && <g aria-hidden data-testid="site-places">{places.map((p) => { const on = p.id === room, wide = p.heart.wide * v.k - 10, under = joins.some((j) => Math.abs(X(j.at.x) - X(p.heart.x)) < p.name.length * 3.4 + 40 && Y(p.heart.y) + 4 > Y(j.at.y) - 14 && Y(p.heart.y) - 8 < Y(j.at.y) + 29) ? 40 : 0, name = p.name.length * 6.7 <= wide ? p.name : p.code && p.code.length * 6.7 <= wide ? p.code : ''; return <g key={p.id}>
            {(p.hand || on) && <path d={ringPath(p.ring)} fill="var(--accent)" fillOpacity={on ? 0.14 : 0.04} stroke="var(--accent)" strokeWidth={on ? 2 : 1.2} strokeDasharray={p.hand ? '6 4' : undefined} />}
            {p.hand && sheets.length > 0 && <rect x={X(p.heart.x) - p.name.length * 3.5 - 5} y={Math.min(...p.ring.flatMap((c, i) => (i % 2 ? [Y(c)] : []))) - 19} width={p.name.length * 7 + 10} height={18} rx={4} fill="var(--surface)" opacity={0.9} />}
            {/* A plan laid on it has its own names: the ones of the model would go over them. */}
            {(p.hand || (name && p.heart.room * v.k > 9 && (on || !sheets.length))) && <text x={X(p.heart.x)} y={p.hand ? Math.min(...p.ring.flatMap((c, i) => (i % 2 ? [Y(c)] : []))) - 6 : Y(p.heart.y) + 4 + (under && p.heart.room * v.k > 40 ? under : 0)} textAnchor="middle" fontSize={12} fontWeight={on ? 600 : 400} fill={on ? 'var(--text)' : 'var(--text-dim)'} stroke="var(--surface)" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke">{p.hand ? p.name : name}</text>}
          </g> })}</g>}
          {!bare && axes.length > 0 && <AxisOn axes={axes} chosen={axis} X={X} Y={Y} k={v.k} size={size} lang={wsLocale()} />}
          {pin && !busy && <g aria-hidden pointerEvents="none" data-testid="site-axis-pin" transform={`translate(${X(pin.x)} ${Y(pin.y)})`}><circle r={8} fill="none" stroke="var(--surface)" strokeWidth={5} /><circle r={8} fill="none" stroke="var(--info)" strokeWidth={2.2} /><path d="M-13 0H-4M4 0H13M0 -13V-4M0 4V13" stroke="var(--info)" strokeWidth={2.2} /></g>}
          {/* Under the stairs: they are pressed while the way is drawn. */}
          {track && <g data-testid="site-ways" aria-hidden pointerEvents="none">{track.ways.map((w, i) => { const d = w.map(([x, y], n) => `${n ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(''); return <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke="var(--surface)" strokeWidth={6} opacity={0.85} /><path d={d} stroke="var(--accent)" strokeWidth={2.5} />{w.length === 1 && <circle cx={X(w[0][0])} cy={Y(w[0][1])} r={5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />}</g> })}</g>}
          {groups.map(({ x: x0, y: y0, list }) => {
            const m = list.find((q) => q.id === chosen) ?? list[0], on = m.id === chosen, many = list.length > 1, spot = many && list.every((q) => q.place && q.place.id === m.place?.id) ? m.place! : null, press = (): void => { if (spot) onSpot(spot.last); else if (many) zoomTo(list); else onPhoto(m.id) }
            // Beside the sign of a stair, and not under it.
            const by = on || bare ? undefined : joins.find((c) => Math.hypot(X(c.at.x) - x0, Y(c.at.y) - y0) < 22), x = by ? X(by.at.x) + 27 : x0, y = by ? Y(by.at.y) - 12 : y0
            return (
              <g key={m.id} data-mark={m.id} role="button" tabIndex={busy ? -1 : 0} opacity={pick ? 0 : busy ? 0.35 : 1} pointerEvents={busy ? 'none' : undefined} data-place={spot ? list.length : undefined} aria-label={spot ? spot.label : many ? t('{{n}} photos here', { n: list.length }) : m.label} className="group cursor-pointer outline-none"
                onClick={press} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press() } }}>
                {spot && <title>{spot.label}</title>}
                {on && m.margin !== null && m.margin * v.k > 10 && <circle cx={x} cy={y} r={m.margin * v.k} fill="none" stroke="var(--accent)" strokeWidth={1} strokeDasharray="4 4" />}
                {(spot && on ? [m] : list.length > 6 ? [] : list).map((q) => q.deg !== null && (q.byHand
                  ? <path key={q.id} d={cone(x, y, q.deg, q.field, on ? CONE * 1.4 : CONE)} fill="var(--accent)" fillOpacity={on ? 0.35 : 0.2} stroke="var(--accent)" strokeWidth={1.2} strokeLinejoin="round" />
                  : <g key={q.id} opacity={many ? 0.7 : 1} transform={`translate(${x} ${y})`}><path d={cone(0, 0, q.deg, Math.min(170, q.field + 40), CONE * 1.35)} fill="url(#site-fade)" /></g>))}
                <circle cx={x} cy={y} r={many ? 18 : 13} className="fill-transparent stroke-transparent group-focus-visible:stroke-[var(--focus-ring)]" strokeWidth={2} /><circle cx={x} cy={y} r={22} fill="transparent" />
                <circle cx={x} cy={y} r={many ? 13 : on ? 8 : 6} fill={!many && m.deg === null ? 'var(--surface)' : 'var(--accent)'} stroke={!many && m.deg === null ? 'var(--accent)' : 'var(--surface)'} strokeWidth={2} />
                {many && <text x={x} y={y + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--bg)">{list.length}</text>}
              </g>
            )
          })}
          {/* Over the photos: the ones that hang from a stair are all on its very point, and it could not be pressed. */}
          {!bare && <g data-testid="site-joins">{joins.map((c) => { const x = X(c.at.x), y = Y(c.at.y), on = c.id === join, ink = c.out ? 'var(--danger)' : 'var(--text)', wide = v.k > 6 || on || c.out; return (
            <g key={c.id} data-mark={`join-${c.id}`} role="button" tabIndex={busy && !pick?.joins ? -1 : 0} opacity={busy && !pick?.joins ? 0.45 : c.pale ? 0.75 : 1} pointerEvents={(busy && !pick?.joins) || (pick && track?.came === c.id) ? 'none' : undefined} aria-label={c.out ? t('{{code}}, out of service', { code: c.code }) : c.code} className="group cursor-pointer outline-none" onClick={() => onJoin?.(c.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onJoin?.(c.id) } }}>
              {/* For a finger; a mouse has enough with what is drawn. */}
              <circle cx={x} cy={y} r={22} fill="transparent" className={pick ? '[@media(pointer:fine)]:hidden' : undefined} />
              <rect x={x - 11} y={y - 11} width={22} height={22} rx={5} fill={on ? 'var(--accent)' : 'var(--surface)'} stroke={on ? 'var(--accent)' : ink} strokeWidth={c.out ? 2.2 : 1.3} strokeDasharray={c.pale ? '3 3' : undefined} className="group-focus-visible:stroke-[var(--focus-ring)]" />
              <path d={GLYPHS[c.type]} transform={`translate(${x - 8} ${y - 8})`} fill="none" stroke={on ? 'var(--bg)' : ink} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
              {c.out && <path d={`M${x - 11} ${y + 11}L${x + 11} ${y - 11}`} stroke="var(--danger)" strokeWidth={2.2} />}
              {wide && <text x={x} y={y + 25} pointerEvents="none" textAnchor="middle" fontSize={12} fontWeight={on || c.out ? 600 : 400} fill={ink} stroke="var(--surface)" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke">{c.code}</text>}
            </g>) })}</g>}
          {track && <g data-testid="site-track">
            {track.me && <g aria-hidden>{track.me.margin * v.k > 12 && <circle cx={X(track.me.at.x)} cy={Y(track.me.at.y)} r={track.me.margin * v.k} fill="var(--accent)" fillOpacity={0.05} stroke="var(--accent)" strokeWidth={1} strokeDasharray="4 4" />}{track.me.guess ? <g data-testid="site-cone-guess" transform={`translate(${X(track.me.at.x)} ${Y(track.me.at.y)})`}><path d={cone(0, 0, track.me.deg, Math.min(170, track.me.field + 60), CONE * 1.35)} fill="url(#site-fade)" /></g> : <path d={cone(X(track.me.at.x), Y(track.me.at.y), track.me.deg, Math.min(150, track.me.field), CONE * 1.7)} fill="var(--accent)" fillOpacity={0.28} stroke="var(--accent)" strokeWidth={1.3} strokeLinejoin="round" />}</g>}
            {track.dots.map((o) => <g key={o.id} data-mark={o.id} role="button" tabIndex={-1} pointerEvents={pick ? 'none' : undefined} aria-label={o.label} className="cursor-pointer outline-none" onClick={() => track.onDot?.(o.id)}><title>{o.label}</title><circle cx={X(o.at.x)} cy={Y(o.at.y)} r={12} fill="transparent" /><circle cx={X(o.at.x)} cy={Y(o.at.y)} r={o.sure ? 5.5 : 4} fill={o.sure ? 'var(--accent)' : 'var(--surface)'} stroke={o.sure ? 'var(--surface)' : 'var(--accent)'} strokeWidth={2} /></g>)}
            {track.other && <circle data-testid="site-other-day" cx={X(track.other.x)} cy={Y(track.other.y)} r={11} fill="none" stroke="var(--text)" strokeWidth={2.5} strokeDasharray="5 3" pointerEvents="none" />}
            {track.me && <circle aria-hidden cx={X(track.me.at.x)} cy={Y(track.me.at.y)} r={8} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2.5} pointerEvents="none" />}
          </g>}
          {walking && (way.length > 0 || pen) && <g aria-hidden data-testid="site-way"><path d={[...way, ...(pen ? [pen] : [])].map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('')} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />{[way[0], pen].map((p, i) => p && <circle key={i} cx={X(p.x)} cy={Y(p.y)} r={i ? 5 : 7} fill={i ? 'var(--surface)' : 'var(--accent)'} stroke={i ? 'var(--accent)' : 'var(--surface)'} strokeWidth={2} />)}</g>}
          {pick?.ring && pick.points.length > 1 && <path aria-hidden d={ringPath(pick.points.flatMap((p) => [p.x, p.y]))} fill="var(--accent)" fillOpacity={0.12} stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="6 4" />}
          {pick?.line && pick.points.length > 1 && <path aria-hidden d={ringPath(pick.points.flatMap((p) => [p.x, p.y])).slice(0, -1)} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />}
          {pick?.points.map((p, i) => <g key={i} aria-hidden data-testid="site-pin" transform={`translate(${X(p.x)} ${Y(p.y)})`}><path d="M-7 0H7M0 -7V7" stroke="var(--accent)" strokeWidth={1.5} /><circle cx={13} cy={-13} r={9} fill="var(--accent)" /><text x={13} y={-9} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="var(--bg)">{i + 1}</text></g>)}
          {eye && !busy && <path aria-hidden d={`M${X(eye.x) - 9} ${Y(eye.y)}h18M${X(eye.x)} ${Y(eye.y) - 9}v18`} stroke="var(--focus-ring)" strokeWidth={2.5} strokeLinecap="round" />}
          {draft && <g aria-hidden>{draft.deg !== null && <path d={cone(X(draft.at.x), Y(draft.at.y), draft.deg, 65, CONE * 1.6)} fill="var(--accent)" fillOpacity={0.3} stroke="var(--accent)" strokeWidth={1.5} />}<circle cx={X(draft.at.x)} cy={Y(draft.at.y)} r={8} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} /></g>}
        </svg>
      )}
      {onBase && (!busy || (pick && !pick.ring)) && <GroundPick frame={frame} at={pick && v ? { x: v.cx, y: v.cy } : middle} base={base} state={ground} over={over} full={full} own={own} onBring={onBring} onOwnGone={onOwnGone} onBase={(b) => { if (b && !base && !view && whole) setView({ ...whole, k: whole.k / 3 }); onBase(b) }} />}
      {bar && !bare && <div className="absolute left-2.5 bottom-2.5 max-w-[calc(100%-70px)] flex flex-col items-start gap-1 pointer-events-none">
        <div data-testid="site-scale" className="rounded-[5px] bg-[var(--surface)] px-1.5 pt-0.5 pb-1 text-[11.5px] tabular-nums"><span className="block">{bar.metres >= 1000 ? `${(bar.metres / 1000).toLocaleString(wsLocale())} km` : bar.metres >= 1 ? `${bar.metres} m` : `${Math.round(bar.metres * 100)} cm`}</span><span aria-hidden className="block h-[5px] border-x border-b border-[var(--text)]" style={{ width: bar.px }} /></div>
        {(source || maps.length > 0) && <p data-testid="site-credit" className="rounded-[5px] bg-[var(--surface)] px-1.5 py-0.5 text-[11.5px] leading-snug text-[var(--text-dim)]">{[...new Set([source?.attribution, ...maps.map((m) => m.source.attribution)].filter(Boolean))].join(' · ')}</p>}
      </div>}
      <div className="absolute right-2.5 bottom-2.5 flex flex-col rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        {([[t('Closer'), Plus, () => zoom(1.4)], [t('Farther'), Minus, () => zoom(1 / 1.4)], [t('See all of it'), Maximize2, all]] as const).map(([label, Icon, run]) => <button key={label} type="button" onClick={run} aria-label={label} title={label} className={`w-11 h-11 sm:w-9 sm:h-9 grid place-items-center text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><Icon size={16} aria-hidden /></button>)}
      </div>
    </div>
  )

  function ringPath(r: readonly number[]): string { let d = ''; for (let i = 0; i < r.length; i += 2) d += `${i ? 'L' : 'M'}${X(r[i]).toFixed(1)} ${Y(r[i + 1]).toFixed(1)}`; return `${d}Z` }
  function zoomTo(list: readonly Mark[]): void {
    const xs = list.map((m) => m.at.x), ys = list.map((m) => m.at.y), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys)
    // In one same place no zoom takes them apart: the first one opens, and the list has the rest.
    if (Math.max(w, h) * 400 < JOIN * 2) { onSpot(list[0].id); return }
    setView({ cx: (Math.max(...xs) + Math.min(...xs)) / 2, cy: (Math.max(...ys) + Math.min(...ys)) / 2, k: Math.min(400, Math.max(v!.k * 1.6, Math.min(size.w / Math.max(w * 1.6, 0.1), size.h / Math.max(h * 1.6, 0.1)))) })
  }
}

export function SheetOn({ s, dark, origin }: { s: Sheet; dark: boolean; origin: readonly [number, number] }) {
  // Drawn a thousand wide: some browsers round a picture one unit wide.
  const H = 1000 * s.tall, q = s.seat, u = s.cut, { placement: p } = s, c = (Math.cos(p.rotation) * p.scale) / 1000, n = (Math.sin(p.rotation) * p.scale) / 1000
  const d = useMemo(() => { if (s.url) return ''; let out = ''; for (let i = 0; i < s.lines.length; i += 4) out += `M${(s.lines[i] * 1000).toFixed(2)} ${(-s.lines[i + 1] * 1000).toFixed(2)}L${(s.lines[i + 2] * 1000).toFixed(2)} ${(-s.lines[i + 3] * 1000).toFixed(2)}`; return out }, [s.url, s.lines])
  const drawn = s.url ? <image href={s.url} width={1000} height={1000 * s.tall} preserveAspectRatio="none" /> : <path d={d} fill="none" stroke="var(--warning)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
  return (
    <g data-sheet={s.id} transform={q ? `matrix(${q.a.x / 1000} ${q.a.y / 1000} ${q.d.x / H} ${q.d.y / H} ${q.o.x - origin[0]} ${q.o.y - origin[1]})` : `matrix(${c} ${n} ${n} ${-c} ${p.x - origin[0]} ${p.y - origin[1]})`} opacity={s.opacity} style={s.ink ? (dark ? { mixBlendMode: 'screen', filter: 'invert(1) hue-rotate(180deg)' } : { mixBlendMode: 'multiply' }) : undefined}>
      {u ? <svg x={u[0] * 1000} y={u[1] * H} width={(1 - u[0] - u[2]) * 1000} height={(1 - u[1] - u[3]) * H} viewBox={`${u[0] * 1000} ${u[1] * H} ${(1 - u[0] - u[2]) * 1000} ${(1 - u[1] - u[3]) * H}`} preserveAspectRatio="none" overflow="hidden">{drawn}</svg> : drawn}
    </g>
  )
}
