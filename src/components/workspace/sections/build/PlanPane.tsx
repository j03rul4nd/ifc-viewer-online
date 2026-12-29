// The plan beside the 3D: the same model from above, cut at a floor, with the
// colours of the day. It is drawn by the viewer (lib/build/second) on the canvas
// of here; moving it, pressing it and its pins are of here.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Maximize, Minus, Plus } from 'lucide-react'
import { near } from '../../../../lib/build/pins'
import type { PlanFacts, PlanView } from '../../../../lib/build/second'
import type { BuildViewerHandle } from './BuildViewer'
import { Dot } from './LaneRows'
import type { Tone } from './lanes'
import { useB } from './strings'

/** What is cut is a little over a metre from the floor, where doors and windows are; and the slab under it is seen. */
const CUT_M = 1.2, UNDER_M = 0.6
export interface PlanPin { id: string; piece?: number; ifc?: readonly [number, number, number]; tone: Tone; label: string }
interface Props { viewer: React.RefObject<BuildViewerHandle>; /** How many models stand, and which are seen: it is asked again. */ turn: string; alone: boolean; floor: string | undefined; onFloor: (f: string) => void; /** The floor of most pieces, for the first time. */ usual: string; pins: readonly PlanPin[]; onPick: (piece: number | null) => void; onPin: (ids: string[]) => void }
const WHOLE = '*'

export default function PlanPane(p: Props) {
  const { t } = useB(), { viewer, alone } = p, canvas = useRef<HTMLCanvasElement>(null), [facts, setFacts] = useState<PlanFacts | null>(null), [at, setAt] = useState<{ x: number; z: number; scale: number } | null>(null), [box, setBox] = useState({ w: 0, h: 0 }), [mids, setMids] = useState<ReadonlyMap<number, [number, number, number]>>(new Map())
  const same = facts?.levels.find((l) => l.name === (p.floor ?? p.usual)), floor = p.floor === WHOLE || !same ? null : same, cut = floor ? floor.y + CUT_M : null
  /** Under the next floor, when it is lower than where one would cut. */
  const high = floor && facts ? Math.min(cut!, (facts.levels.find((l) => l.y > floor.y + 0.4)?.y ?? Infinity) - 0.3) : null, low = floor ? floor.y - UNDER_M : null
  useEffect(() => { const c = canvas.current, v = viewer.current; if (!c || !v) return; v.attach(c); const o = new ResizeObserver(() => { const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; c.width = Math.round(w * d); c.height = Math.round(h * d); setBox({ w, h }) }); o.observe(c); return () => { o.disconnect(); v.attach(null); void v.ask('build', { ask: { second: null } }) } }, [viewer])
  useEffect(() => { let on = true; const v = viewer.current; if (v) void v.ask('build', { ask: { facts: v.models() } }).then((r) => { if (on && r.ok && r.data) setFacts(r.data as PlanFacts) }); return () => { on = false } }, [viewer, p.turn])
  const whole = useCallback((): void => { if (!facts || !box.w) return; const w = Math.max(1, facts.x1 - facts.x0), h = Math.max(1, facts.z1 - facts.z0); setAt({ x: (facts.x0 + facts.x1) / 2, z: (facts.z0 + facts.z1) / 2, scale: Math.min(box.w / w, box.h / h) * 0.88 }) }, [facts, box])
  const moved = useRef(false); useEffect(() => { if (!moved.current) whole() }, [whole])
  const view = useMemo<PlanView | null>(() => (at ? { kind: 'plan', cut: high, low, ...at } : null), [at, high, low]), frame = useRef(0)
  useEffect(() => { if (!view) return; cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(() => { const v = viewer.current; if (v) void v.ask('build', { ask: { second: view, alone, paper: v.paper() } }) }); return () => cancelAnimationFrame(frame.current) }, [view, alone, viewer, box])
  // The pins of a piece go to its middle, which the viewer knows.
  const pieces = p.pins.flatMap((q) => q.piece ?? []).join()
  useEffect(() => { let on = true; const l = pieces ? pieces.split(',').map(Number) : [], v = viewer.current; if (v && l.length) void v.ask('build', { ask: { middles: l } }).then((r) => { if (on && Array.isArray(r.data)) setMids(new Map((r.data as Array<[number, number, number] | null>).flatMap((m, i) => (m ? [[l[i], m] as const] : [])))) }); return () => { on = false } }, [pieces, p.turn, viewer])
  const spots = useMemo(() => {
    if (!at || !facts) return []
    const l = p.pins.flatMap((q) => { const d = facts.datum, m = q.ifc ? [q.ifc[0] + d.x, q.ifc[2] + d.y, -q.ifc[1] + d.z] as const : q.piece === undefined ? undefined : mids.get(q.piece); if (!m) return []; const x = (m[0] - at.x) * at.scale + box.w / 2, y = (m[2] - at.z) * at.scale + box.h / 2; return x < 0 || y < 0 || x > box.w || y > box.h || (high !== null && m[1] > high + 2) || (low !== null && m[1] < low - 0.5) ? [] : [{ id: q.id, x, y }] })
    return near(l, 20)
  }, [p.pins, mids, at, facts, box, high, low])

  const zoom = (k: number, x = box.w / 2, y = box.h / 2): void => { moved.current = true; setAt((a) => { if (!a) return a; const s = Math.max(0.05, Math.min(400, a.scale * k)), dx = x - box.w / 2, dy = y - box.h / 2; return { x: a.x + dx / a.scale - dx / s, z: a.z + dy / a.scale - dy / s, scale: s } }) }
  const fingers = useRef(new Map<number, { x: number; y: number }>()), drag = useRef<{ far: number } | null>(null)
  const wheel = useRef(zoom); wheel.current = zoom
  // React listens to the wheel without being able to stop the page from going along.
  useEffect(() => { const c = canvas.current; if (!c) return; const f = (e: WheelEvent): void => { e.preventDefault(); const r = c.getBoundingClientRect(); wheel.current(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), e.clientX - r.left, e.clientY - r.top) }; c.addEventListener('wheel', f, { passive: false }); return () => c.removeEventListener('wheel', f) }, [])
  const move = (e: React.PointerEvent): void => {
    const l = fingers.current, was = l.get(e.pointerId); if (!was || !drag.current) return
    const r = e.currentTarget.getBoundingClientRect(), now = { x: e.clientX, y: e.clientY }, other = [...l].find(([k]) => k !== e.pointerId)?.[1], dx = now.x - was.x, dy = now.y - was.y; drag.current.far += Math.hypot(dx, dy); l.set(e.pointerId, now); if (drag.current.far < 5) return
    moved.current = true
    if (other) zoom(Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y)), (now.x + other.x) / 2 - r.left, (now.y + other.y) / 2 - r.top)
    else setAt((a) => a && { ...a, x: a.x - dx / a.scale, z: a.z - dy / a.scale })
  }
  const up = (e: React.PointerEvent): void => {
    const d = drag.current; fingers.current.delete(e.pointerId); if (!fingers.current.size) drag.current = null
    if (!d || d.far >= 5 || !at || e.type === 'pointercancel') return
    const r = e.currentTarget.getBoundingClientRect(), x = at.x + (e.clientX - r.left - box.w / 2) / at.scale, z = at.z + (e.clientY - r.top - box.h / 2) / at.scale
    void viewer.current?.ask('build', { ask: { pick: [x, z] } }).then((q) => { if (q.ok) p.onPick(typeof q.data === 'number' ? q.data : null) })
  }
  const key = (e: React.KeyboardEvent): void => { const s = 40, go = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (go) { moved.current = true; setAt((a) => a && { ...a, x: a.x + go[0] / a.scale, z: a.z + go[1] / a.scale }) } else if (e.key === '+' || e.key === '=') zoom(1.25); else if (e.key === '-') zoom(0.8); else if (e.key === '0') whole(); else return; e.preventDefault(); e.stopPropagation() }
  const tool = 'grid place-items-center w-11 h-11 sm:w-8 sm:h-8 rounded-[8px] bg-[var(--surface)] border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
  return (
    <div data-testid="build-plan" className={`overflow-hidden ${alone ? 'absolute inset-0 z-[4]' : 'relative h-[40vh] min-h-[250px] sm:h-full sm:min-w-0 sm:flex-1 max-sm:border-t sm:border-l border-[var(--border)]'}`}>
      <canvas ref={canvas} role="img" tabIndex={0} aria-label={floor ? t('Plan of {{floor}}. Arrows move it, plus and minus bring it nearer.', { floor: floor.name || '—' }) : t('Plan of all of it. Arrows move it, plus and minus bring it nearer.')} className="absolute inset-0 w-full h-full touch-none cursor-grab active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]"
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag.current ??= { far: 0 } }} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} />
      {spots.map((s) => { const q = p.pins.find((x) => x.id === s.ids[0]); return q && <button key={s.ids[0]} type="button" title={q.label} aria-label={s.ids.length > 1 ? `${s.ids.length}. ${q.label}` : q.label} onClick={() => p.onPin(s.ids)} className="k-still absolute grid place-items-center min-w-[20px] h-[20px] -ml-[10px] -mt-[10px] before:absolute before:-inset-3 sm:before:-inset-1 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]" style={{ left: s.x, top: s.y }}>{s.ids.length > 1 ? <span className="grid place-items-center min-w-[20px] h-[20px] px-1 rounded-full bg-[var(--surface)] border border-[var(--text)] text-[12px] font-medium leading-none">{s.ids.length}</span> : <Dot tone={q.tone} />}</button> })}
      {!!facts?.levels.length && <select aria-label={t('Floor')} value={floor ? floor.name : WHOLE} onChange={(e) => p.onFloor(e.target.value)} className="absolute left-3 top-3 h-[44px] sm:h-[34px] max-w-[60%] px-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><option value={WHOLE}>{t('All of it, from above')}</option>{[...facts.levels].reverse().map((l) => <option key={`${l.name}${l.y}`} value={l.name}>{l.name || `${l.y.toFixed(1)} m`}</option>)}</select>}
      <div className="absolute right-3 bottom-3 flex gap-1"><button type="button" className={tool} aria-label={t('Nearer')} title={t('Nearer')} onClick={() => zoom(1.5)}><Plus aria-hidden size={15} /></button><button type="button" className={tool} aria-label={t('Further')} title={t('Further')} onClick={() => zoom(1 / 1.5)}><Minus aria-hidden size={15} /></button><button type="button" className={tool} aria-label={t('See all of it')} title={t('See all of it')} onClick={() => { moved.current = false; whole() }}><Maximize aria-hidden size={14} /></button></div>
    </div>
  )
}
