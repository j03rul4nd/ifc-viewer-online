// The plan of a floor with the photos on it. A sharp cone: somebody put it
// there. A wide one that fades: what the phone said. A ring without a cone:
// nobody knows which way it looked. It is told by the shape, not by the colour.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Maximize2, Minus, Plus } from 'lucide-react'
import { boundsOf, type Plan } from '../../../../lib/evidence/plan'
import type { PlanPoint } from '../../../../lib/evidence/types'
import { useS } from './strings'

export interface Mark { id: string; at: PlanPoint; deg: number | null; field: number; byHand: boolean; /** Metres it may be off; null, nobody knows. */ margin: number | null; label: string }
interface View { cx: number; cy: number; /** Pixels in a metre. */ k: number }
export interface Placing { deg: number | null; at: PlanPoint }

const CONE = 46, JOIN = 22, GLASS = /^IFCWINDOW/, STRUCTURE = /^IFC(WALL|COLUMN|CURTAINWALL|PLATE|MEMBER)/
const RAD = Math.PI / 180
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'

const cone = (x: number, y: number, deg: number, field: number, r: number): string => {
  const p = (a: number): string => `${(x + Math.sin(a * RAD) * r).toFixed(1)} ${(y - Math.cos(a * RAD) * r).toFixed(1)}`, half = Math.min(170, field) / 2
  return `M${x.toFixed(1)} ${y.toFixed(1)}L${p(deg - half)}A${r} ${r} 0 ${field > 180 ? 1 : 0} 1 ${p(deg + half)}Z`
}

export default function PlanView({ plan, marks, chosen, wall, lit, onPhoto, onSpot, onWall, placing, onPlace, className = '' }: {
  plan: Plan; marks: readonly Mark[]; chosen: string | null
  /** GlobalId of the wall whose photos are asked for. */ wall: string | null
  /** What the chosen photo has in sight. */ lit: ReadonlySet<string>
  onPhoto: (id: string) => void; /** Several photos of the same spot: one of them. */ onSpot: (id: string) => void; onWall: (g: string | null) => void
  /** A photo is being put: pressing says where, and dragging which way. */ placing: boolean
  onPlace: (p: Placing) => void
  className?: string
}) {
  const { t } = useS(), box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ w: 0, h: 0 }), [view, setView] = useState<View | null>(null), [draft, setDraft] = useState<Placing | null>(null)
  const bounds = useMemo(() => boundsOf(plan), [plan]), hands = useRef(new Map<number, { x: number; y: number }>()), start = useRef<{ x: number; y: number; view: View; moved: boolean; gap: number } | null>(null)
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight })); o.observe(el); return () => o.disconnect() }, [])

  const whole = useMemo((): View | null => (bounds && size.w && size.h ? { cx: (bounds.x0 + bounds.x1) / 2, cy: (bounds.y0 + bounds.y1) / 2, k: Math.min((size.w - 48) / Math.max(1, bounds.x1 - bounds.x0), (size.h - 48) / Math.max(1, bounds.y1 - bounds.y0)) } : null), [bounds, size])
  // Another floor of the same building keeps the place; the first time it is seen whole.
  const v = view ?? whole
  const X = (x: number): number => (x - v!.cx) * v!.k + size.w / 2, Y = (y: number): number => size.h / 2 - (y - v!.cy) * v!.k
  const back = useCallback((px: number, py: number): PlanPoint => ({ x: (px - size.w / 2) / v!.k + v!.cx, y: (size.h / 2 - py) / v!.k + v!.cy }), [size, v])
  const zoom = useCallback((f: number, px = size.w / 2, py = size.h / 2) => setView(() => { if (!v || !whole) return null; const k = Math.max(whole.k * 0.5, Math.min(400, v.k * f)), x = (px - size.w / 2) / v.k + v.cx, y = (size.h / 2 - py) / v.k + v.cy; return { k, cx: x - (px - size.w / 2) / k, cy: y - (size.h / 2 - py) / k } }), [v, whole, size])
  useEffect(() => { const el = box.current; if (!el) return; const on = (e: WheelEvent): void => { e.preventDefault(); const r = el.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), e.clientX - r.left, e.clientY - r.top) }; el.addEventListener('wheel', on, { passive: false }); return () => el.removeEventListener('wheel', on) }, [zoom])
  useEffect(() => { setDraft(null); if (placing) box.current?.focus({ preventScroll: true }) }, [placing, plan])

  // The lines never move inside the picture: only its matrix does.
  const drawn = useMemo(() => {
    const L = plan.lines, parts = { thick: '', glass: '', thin: '' }, one = new Map<string, string>()
    for (let i = 0; i < plan.of.length; i++) {
      const e = plan.elements[plan.of[i]], d = `M${L[i * 4].toFixed(3)} ${L[i * 4 + 1].toFixed(3)}L${L[i * 4 + 2].toFixed(3)} ${L[i * 4 + 3].toFixed(3)}`
      parts[GLASS.test(e.c) ? 'glass' : STRUCTURE.test(e.c) ? 'thick' : 'thin'] += d
      if (e.g && (e.g === wall || lit.has(e.g))) one.set(e.g, (one.get(e.g) ?? '') + d)
    }
    return { ...parts, one }
  }, [plan, wall, lit])

  /** Photos closer than a finger are one, with how many. */
  const groups = useMemo(() => {
    if (!v) return []
    const out: Array<{ x: number; y: number; list: Mark[] }> = []
    for (const m of marks) {
      const x = X(m.at.x), y = Y(m.at.y), g = m.id === chosen ? undefined : out.find((o) => o.list[0].id !== chosen && Math.hypot(o.x - x, o.y - y) < JOIN)
      if (g) g.list.push(m); else out.push({ x, y, list: [m] })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marks, v, size, chosen])

  const nearest = (px: number, py: number): string | null => {
    const p = back(px, py), x = p.x - plan.origin[0], y = p.y - plan.origin[1], L = plan.lines, far = 14 / v!.k
    let best = far, g: string | null = null
    for (let i = 0; i < plan.of.length; i++) {
      const e = plan.elements[plan.of[i]]; if (!e.g) continue
      const x1 = L[i * 4], y1 = L[i * 4 + 1], dx = L[i * 4 + 2] - x1, dy = L[i * 4 + 3] - y1, l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0, d = Math.hypot(x - x1 - u * dx, y - y1 - u * dy)
      // A wall before what hangs on it, when the finger is on both.
      const w = d * (STRUCTURE.test(e.c) ? 0.7 : 1)
      if (w < best) { best = w; g = e.g }
    }
    return g
  }

  const at = (e: React.PointerEvent): { x: number; y: number } => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const down = (e: React.PointerEvent): void => {
    if (!v || (e.target as Element).closest('[data-mark],button')) return
    const p = at(e); hands.current.set(e.pointerId, p); box.current!.setPointerCapture(e.pointerId)
    const two = [...hands.current.values()]
    start.current = { ...p, view: v, moved: false, gap: two.length > 1 ? Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y) : 0 }
    if (placing && two.length === 1) setDraft({ at: back(p.x, p.y), deg: null }); else setDraft(null)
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
    if (placing) setDraft((d) => d && { ...d, deg: Math.hypot(dx, dy) > 12 ? (Math.atan2(dx, -dy) / RAD + 360) % 360 : null })
    else setView({ ...s.view, cx: s.view.cx - dx / s.view.k, cy: s.view.cy + dy / s.view.k })
  }
  const up = (e: React.PointerEvent): void => {
    const s = start.current; if (!hands.current.delete(e.pointerId) || !s) return
    if (hands.current.size) { start.current = null; hands.current.clear(); return }
    start.current = null
    if (e.type === 'pointercancel') { setDraft(null); return }
    if (placing) { if (draft) onPlace(draft); return }
    if (!s.moved) { const p = at(e); onWall(nearest(p.x, p.y)) }
  }
  // Without a mouse: the arrows move it, with Shift they turn it, and Enter leaves it there.
  const keys = (e: React.KeyboardEvent): void => {
    if (e.target !== e.currentTarget || !v) return
    if (e.key === '+' || e.key === '-') { zoom(e.key === '+' ? 1.3 : 1 / 1.3); return }
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, dy = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
    if (placing && e.key === 'Enter' && draft) { e.preventDefault(); onPlace(draft); return }
    if (!dx && !dy) return
    e.preventDefault()
    if (!placing) { setView({ ...v, cx: v.cx + (dx * 60) / v.k, cy: v.cy + (dy * 60) / v.k }); return }
    setDraft((d) => { const q = d ?? { at: { x: v.cx, y: v.cy }, deg: null }; return e.shiftKey ? { ...q, deg: ((q.deg ?? 0) + (dx || -dy) * 10 + 360) % 360 } : { ...q, at: { x: q.at.x + dx * 0.25, y: q.at.y + dy * 0.25 } } })
  }

  const matrix = v ? `matrix(${v.k} 0 0 ${-v.k} ${X(plan.origin[0])} ${Y(plan.origin[1])})` : ''
  return (
    <div ref={box} data-testid="site-plan" tabIndex={0} role="group" aria-label={placing ? t('Plan of {{floor}}. The arrows move the photo, Shift and the arrows turn it, Enter leaves it there.', { floor: plan.storey.name || '–' }) : t('Plan of {{floor}}', { floor: plan.storey.name || '–' })} onKeyDown={keys} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      className={`relative overflow-hidden touch-none select-none rounded-[10px] bg-[var(--surface)] border border-[var(--border)] ${placing ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'} ${ring} ${className}`}>
      {v && (
        <svg width={size.w} height={size.h} className="absolute inset-0 block">
          <defs><radialGradient id="site-fade" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={CONE * 1.35}><stop offset="0" stopColor="var(--accent)" stopOpacity=".55" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient></defs>
          <g transform={matrix} fill="none" strokeLinecap="round" aria-hidden>
            <path d={drawn.thin} stroke="var(--text-faint)" strokeWidth={0.7} vectorEffect="non-scaling-stroke" opacity={0.6} />
            <path d={drawn.glass} stroke="var(--text-dim)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
            <path d={drawn.thick} stroke="var(--text)" strokeWidth={1.3} vectorEffect="non-scaling-stroke" />
            {[...drawn.one].map(([g, d]) => <path key={g} d={d} stroke="var(--accent)" strokeWidth={g === wall ? 5 : 3} vectorEffect="non-scaling-stroke" opacity={g === wall ? 1 : 0.75} />)}
          </g>
          {groups.map(({ x, y, list }) => {
            const m = list[0], on = m.id === chosen, many = list.length > 1
            return (
              <g key={m.id} data-mark={m.id} role="button" tabIndex={placing ? -1 : 0} opacity={placing ? 0.35 : 1} pointerEvents={placing ? "none" : undefined} aria-label={many ? t('{{n}} photos here', { n: list.length }) : m.label} className="group cursor-pointer outline-none"
                onClick={() => (many ? zoomTo(list) : onPhoto(m.id))} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (many) zoomTo(list); else onPhoto(m.id) } }}>
                {on && m.margin !== null && m.margin * v.k > 10 && <circle cx={x} cy={y} r={m.margin * v.k} fill="none" stroke="var(--accent)" strokeWidth={1} strokeDasharray="4 4" />}
                {(list.length > 6 ? [] : list).map((q) => q.deg !== null && (q.byHand
                  ? <path key={q.id} d={cone(x, y, q.deg, q.field, on ? CONE * 1.4 : CONE)} fill="var(--accent)" fillOpacity={on ? 0.35 : 0.2} stroke="var(--accent)" strokeWidth={1.2} strokeLinejoin="round" />
                  : <g key={q.id} opacity={many ? 0.7 : 1} transform={`translate(${x} ${y})`}><path d={cone(0, 0, q.deg, Math.min(170, q.field + 40), CONE * 1.35)} fill="url(#site-fade)" /></g>))}
                <circle cx={x} cy={y} r={many ? 18 : 13} className="fill-transparent stroke-transparent group-focus-visible:stroke-[var(--focus-ring)]" strokeWidth={2} /><circle cx={x} cy={y} r={22} fill="transparent" />
                <circle cx={x} cy={y} r={many ? 13 : on ? 8 : 6} fill={!many && m.deg === null ? 'var(--surface)' : 'var(--accent)'} stroke={!many && m.deg === null ? 'var(--accent)' : 'var(--surface)'} strokeWidth={2} />
                {many && <text x={x} y={y + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--bg)">{list.length}</text>}
              </g>
            )
          })}
          {draft && <g aria-hidden>{draft.deg !== null && <path d={cone(X(draft.at.x), Y(draft.at.y), draft.deg, 65, CONE * 1.6)} fill="var(--accent)" fillOpacity={0.3} stroke="var(--accent)" strokeWidth={1.5} />}<circle cx={X(draft.at.x)} cy={Y(draft.at.y)} r={8} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} /></g>}
        </svg>
      )}
      <div className="absolute right-2.5 bottom-2.5 flex flex-col rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        {([['Closer', Plus, () => zoom(1.4)], ['Farther', Minus, () => zoom(1 / 1.4)], ['See all of it', Maximize2, () => setView(null)]] as const).map(([label, Icon, run]) => <button key={label} type="button" onClick={run} aria-label={t(label)} title={t(label)} className={`w-11 h-11 sm:w-9 sm:h-9 grid place-items-center text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><Icon size={16} aria-hidden /></button>)}
      </div>
    </div>
  )

  function zoomTo(list: readonly Mark[]): void {
    const xs = list.map((m) => m.at.x), ys = list.map((m) => m.at.y), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys)
    // In one same place no zoom takes them apart: the first one opens, and the list has the rest.
    if (Math.max(w, h) * 400 < JOIN * 2) { onSpot(list[0].id); return }
    setView({ cx: (Math.max(...xs) + Math.min(...xs)) / 2, cy: (Math.max(...ys) + Math.min(...ys)) / 2, k: Math.min(400, Math.max(v!.k * 1.6, Math.min(size.w / Math.max(w * 1.6, 0.1), size.h / Math.max(h * 1.6, 0.1)))) })
  }
}
