// A photo laid over the model: the same corner pressed in both, until it is known
// where it was taken from. Nothing is kept before "Keep it", and what cannot be
// known is not kept at all (docs/SITE_EVIDENCE.md, "A photo over the model").

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cameraFrom, poseSeen, type Camera } from '../../../../lib/evidence/beside'
import { inPhoto, lay, type CameraPair, type Laid, type P3, type PhotoCamera, type Pose } from '../../../../lib/evidence/camera'
import { fieldOf, floorUnder, saidOf } from '../../../../lib/evidence/facts'
import type { Placing } from '../../../../lib/evidence/fit'
import type { LevelFloor as Floor } from '../../../../lib/evidence/levels'
import type { Corner } from '../../../../lib/evidence/solid'
import type { Fact, PlanPoint, Proof } from '../../../../lib/evidence/types'
import type { Delivery } from '../../../../lib/workspace/projects/model'
import type { CameraViewpoint } from '../../../../types'
import type { Send } from '../../studio/useViewer'
import { Primary, Quiet } from '../../ui'
import { wsLocale } from '../../i18n'
import Beside from './Beside'
import { useS } from './strings'
import { useSolid } from './useSolid'
import { metres } from './words'

type Pair = CameraPair & { d: string }
interface Half { photo?: { u: number; v: number }; model?: Corner }
const DRAFT = 'ifc:photo-corners:', number = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const isPair = (x: unknown): x is Pair => { const p = x as Pair | null; return !!p && number(p.u) && number(p.v) && Array.isArray(p.at) && p.at.length === 3 && p.at.every(number) && typeof p.d === 'string' }
const draftOf = (id: string): Pair[] | null => { try { const l = JSON.parse(localStorage.getItem(DRAFT + id) ?? 'null') as unknown; return Array.isArray(l) && l.every(isPair) ? l : null } catch { return null } }
const keepDraft = (id: string, l: readonly Pair[] | null): void => { try { if (l) localStorage.setItem(DRAFT + id, JSON.stringify(l)); else localStorage.removeItem(DRAFT + id) } catch { /* there is no room: it is still on the screen */ } }
/** Somebody began, and left it for later. */
export const isHalfLaid = (id: string): boolean => !!draftOf(id)?.length

/** How near a press has to be, in pixels of the screen. */
const NEAR = { mouse: 16, touch: 28 }, LOUPE = 132, LOUPE_K = 4
const nearOf = (e: { pointerType: string }): number => (e.pointerType === 'touch' ? NEAR.touch : NEAR.mouse), clamp = (x: number): number => Math.max(0, Math.min(1, x))
const look = 'min-h-[44px] sm:min-h-[28px] text-[13.5px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

/** A cross with its number, the same in the photo and in the model. */
export function Pin({ u, v, n, bad = false, pale = false }: { u: number; v: number; n: number | null; bad?: boolean; pale?: boolean }) {
  const ink = bad ? 'var(--danger)' : 'var(--accent)'
  return <span aria-hidden data-testid="over-pin" className="pointer-events-none absolute" style={{ left: `${u * 100}%`, top: `${v * 100}%`, opacity: pale ? 0.6 : 1 }}>
    <svg width={26} height={26} viewBox="-13 -13 26 26" className="absolute -left-[13px] -top-[13px] overflow-visible"><path d="M-10 0H-2.5M2.5 0H10M0 -10V-2.5M0 2.5V10" stroke="var(--surface)" strokeWidth={4.5} strokeLinecap="round" /><path d="M-10 0H-2.5M2.5 0H10M0 -10V-2.5M0 2.5V10" stroke={ink} strokeWidth={2} strokeLinecap="round" /></svg>
    {n !== null && <span className="absolute left-[8px] -top-[24px] min-w-[19px] h-[19px] px-1 rounded-full grid place-items-center text-[11.5px] font-semibold tabular-nums leading-none text-[var(--bg)]" style={{ background: ink, boxShadow: '0 0 0 1.5px var(--surface)' }}>{n}</span>}
  </span>
}

const arrows = (key: string, step: number): [number, number] | null => (key === 'ArrowLeft' ? [-step, 0] : key === 'ArrowRight' ? [step, 0] : key === 'ArrowUp' ? [0, -step] : key === 'ArrowDown' ? [0, step] : null)
/** The keys of both sides: the arrows move a cross, with Shift little by little, Enter puts it and Delete takes the last one off. */
export function useCross(put: (u: number, v: number) => void, last: () => void) {
  const [cross, setCross] = useState<{ u: number; v: number } | null>(null)
  return { cross, onBlur: () => setCross(null), onFocus: (e: React.FocusEvent) => { if ((e.target as HTMLElement).matches(':focus-visible')) setCross((c) => c ?? { u: 0.5, v: 0.5 }) }, onKeyDown: (e: React.KeyboardEvent) => {
    const by = arrows(e.key, e.shiftKey ? 1 : 12), box = e.currentTarget.getBoundingClientRect()
    if (by) { e.preventDefault(); setCross((c) => ({ u: clamp((c?.u ?? 0.5) + by[0] / box.width), v: clamp((c?.v ?? 0.5) + by[1] / box.height) })) }
    else if (e.key === 'Enter' && cross) { e.preventDefault(); put(cross.u, cross.v) } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); last() }
  } }
}

export function Photo({ url, name, shape, pins, half, bad, onPut, onMove, onLast }: { url: string; name: string; shape: number; pins: ReadonlyArray<{ u: number; v: number }>; half: Half; bad: number | null; onPut: (u: number, v: number) => void; onMove: (i: number, u: number, v: number) => void; onLast: () => void }) {
  const { t } = useS(), box = useRef<HTMLDivElement>(null), held = useRef<number | null>(null), [at, setAt] = useState<{ u: number; v: number; held: boolean } | null>(null), keys = useCross(onPut, onLast)
  const spot = (e: React.PointerEvent): { u: number; v: number; w: number; h: number } => { const r = box.current!.getBoundingClientRect(); return { u: clamp((e.clientX - r.left) / r.width), v: clamp((e.clientY - r.top) / r.height), w: r.width, h: r.height } }
  const over = at ?? (keys.cross && { ...keys.cross, held: false }), size = box.current?.getBoundingClientRect(), W = size?.width ?? 1, H = size?.height ?? 1, x = (over?.u ?? 0) * W, y = (over?.v ?? 0) * H, along = Math.max(4, Math.min(W - LOUPE - 4, x - LOUPE / 2))
  // Over the finger, or under it, or at its side when there is no room: never out of the photo.
  const lens = y > LOUPE + 24 ? { left: along, top: y - LOUPE - 22 } : y + LOUPE + 24 < H ? { left: along, top: y + 22 } : { left: x > W / 2 ? x - LOUPE - 30 : x + 30, top: Math.max(4, Math.min(H - LOUPE - 4, y - LOUPE / 2)) }
  return (
    <div ref={box} data-testid="over-photo" tabIndex={0} role="application" aria-label={t('The photo. The arrows move the cross, with Shift little by little, and Enter puts it. Delete takes the last one off.')} className={`relative select-none cursor-crosshair touch-none ${ring}`} style={{ width: `min(100cqw, ${(shape * 100).toFixed(2)}cqh)`, aspectRatio: String(shape) }} onFocus={keys.onFocus} onBlur={keys.onBlur} onKeyDown={keys.onKeyDown}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const p = spot(e), near = pins.map((q, i) => ({ i, d: Math.hypot((q.u - p.u) * p.w, (q.v - p.v) * p.h) })).sort((a, b) => a.d - b.d)[0]; held.current = near && near.d < nearOf(e) * 0.75 ? near.i : -1; setAt({ u: p.u, v: p.v, held: true }) }}
      onPointerMove={(e) => { if (e.pointerType !== 'mouse' && held.current === null) return; const p = spot(e); setAt({ u: p.u, v: p.v, held: held.current !== null }) }}
      onPointerUp={(e) => { const i = held.current, p = spot(e); held.current = null; setAt(e.pointerType === 'mouse' ? { u: p.u, v: p.v, held: false } : null); if (i === null) return; if (i >= 0) onMove(i, p.u, p.v); else onPut(p.u, p.v) }}
      onPointerCancel={() => { held.current = null; setAt(null) }} onPointerLeave={() => { if (held.current === null) setAt(null) }}>
      <img src={url} alt={name} draggable={false} className="absolute inset-0 w-full h-full" />
      {pins.map((p, i) => (at?.held && held.current === i ? null : <Pin key={i} u={p.u} v={p.v} n={i + 1} bad={bad === i} />))}
      {half.photo && <Pin {...half.photo} n={pins.length + 1} pale />}
      {keys.cross && <Pin {...keys.cross} n={null} />}
      {/* What is under the finger, bigger and out of its way. */}
      {over && <span aria-hidden data-testid="over-loupe" className="pointer-events-none absolute z-[2] rounded-full overflow-hidden border-2 border-[var(--surface)] shadow-[0_2px_14px_rgba(0,0,0,0.35)] bg-[var(--surface-2)]" style={{ width: LOUPE, height: LOUPE, ...lens }}>
        <img src={url} alt="" draggable={false} className="absolute max-w-none" style={{ width: W * LOUPE_K, height: H * LOUPE_K, left: LOUPE / 2 - 2 - over.u * W * LOUPE_K, top: LOUPE / 2 - 2 - over.v * H * LOUPE_K }} />
        <svg viewBox="-66 -66 132 132" className="absolute inset-0"><path d="M-20 0H-3M3 0H20M0 -20V-3M0 3V20" stroke="var(--surface)" strokeWidth={4} /><path d="M-20 0H-3M3 0H20M0 -20V-3M0 3V20" stroke="var(--accent)" strokeWidth={1.75} /></svg>
      </span>}
    </div>
  )
}

/** The pins over the 3D, and the corner that catches the pointer. The 3D goes on being moved with the hand. */
function Model({ frame, send, corners, sender, pins, half, bad, corner, onPick, onLast }: { frame: React.RefObject<HTMLIFrameElement>; send: Send; /** Some that can be pressed there. */ corners: ((view: Pose, apart: [number, number]) => Promise<Array<{ u: number; v: number }>>) | null; /** For the buttons that are out of the picture. */ sender: (s: Send | null) => void; pins: readonly Pair[]; half: Half; bad: number | null; corner: ((view: Pose, u: number, v: number, reach: [number, number]) => Promise<Corner | null>) | null; onPick: (c: Corner | null) => void; onLast: () => void }) {
  const { t } = useS(), [view, setView] = useState<Pose | null>(null), [caught, setCaught] = useState<{ u: number; v: number } | null>(null), now = useRef({ view, corner, onPick }); now.current = { view, corner, onPick }
  // It is asked where it looks from, often while it moves and seldom while it is still.
  useEffect(() => {
    let live = true
    void (async () => {
      const a = (await send('get-camera')).data as CameraViewpoint | null, b = (await send('get-viewpoint')).data as { cameraPosition?: P3 & { x: number; y: number; z: number } } | null
      const shift = a && b?.cameraPosition ? { x: b.cameraPosition.x - a.position.x, y: b.cameraPosition.y - a.position.y, z: b.cameraPosition.z - a.position.z } : { x: 0, y: 0, z: 0 }
      let was = ''
      while (live) {
        const c = (await send('get-camera')).data as CameraViewpoint | null; if (!live) return
        const p = c && poseSeen(c, shift), sig = p ? [...p.eye, p.look, p.tilt, p.field, p.shape].map((x) => x.toFixed(4)).join() : '', still = sig === was
        if (!still) { was = sig; setView(p); setCaught(null) }
        await new Promise((r) => setTimeout(r, still ? 90 : 12))
      }
    })()
    return () => { live = false }
  }, [send])
  // Once it is still. A wall of one grey does not say where its corners are, and on a phone there is no pointer that catches them.
  const [dots, setDots] = useState<ReadonlyArray<{ u: number; v: number }>>([])
  useEffect(() => { setDots([]); const box = frame.current; if (!view || !corners || !box) return; let live = true; const h = setTimeout(() => void corners(view, [30 / box.clientWidth, 30 / box.clientHeight]).then((l) => { if (live) setDots(l) }), 150); return () => { live = false; clearTimeout(h) } }, [view, corners, frame])
  const ask = useCallback(async (u: number, v: number, near: number): Promise<Corner | null> => { const { view: p, corner: f } = now.current, box = frame.current; return p && f && box ? f(p, u, v, [near / box.clientWidth, near / box.clientHeight]) : null }, [frame])
  const press = useCallback(async (u: number, v: number, near: number): Promise<void> => { if (now.current.corner) now.current.onPick(await ask(u, v, near)) }, [ask])
  useEffect(() => {
    const w = frame.current?.contentWindow as (Window & typeof globalThis) | null | undefined; if (!w) return
    let down: { x: number; y: number } | null = null, busy = false, next: PointerEvent | null = null
    const uv = (e: PointerEvent): [number, number] => [e.clientX / w.innerWidth, e.clientY / w.innerHeight]
    const start = (e: PointerEvent): void => { down = e.button === 0 && e.isPrimary ? { x: e.clientX, y: e.clientY } : null }
    const end = (e: PointerEvent): void => { if (!e.isTrusted) return; const d = down; down = null; if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < (e.pointerType === 'touch' ? 9 : 4)) {
      void press(...uv(e), nearOf(e))
      // The viewer would paint the wall that was pressed, and from near it is all that is seen: for it the finger only went away.
      const canvas = e.target as Element, Ev = w.PointerEvent, said = { pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary, button: e.button, buttons: 0, clientX: e.clientX, clientY: e.clientY }
      e.stopImmediatePropagation(); canvas.dispatchEvent(new Ev('pointercancel', said)); w.document.dispatchEvent(new Ev('pointerup', said))
    } }
    const move = (e: PointerEvent): void => { if (e.pointerType !== 'mouse' || e.buttons) return; next = e; if (busy) return; busy = true; void (async () => { while (next) { const x = next; next = null; const c = await ask(...uv(x), NEAR.mouse); setCaught(c && !c.two ? { u: c.u, v: c.v } : null) } busy = false })() }
    const out = (): void => { next = null; setCaught(null) }
    w.addEventListener('pointerdown', start, true); w.addEventListener('pointerup', end, true); w.addEventListener('pointermove', move, true); w.document.documentElement.addEventListener('pointerleave', out)
    return () => { try { w.removeEventListener('pointerdown', start, true); w.removeEventListener('pointerup', end, true); w.removeEventListener('pointermove', move, true); w.document.documentElement.removeEventListener('pointerleave', out) } catch { /* gone with its page */ } }
  }, [frame, ask, press])
  useEffect(() => { sender(send); return () => sender(null) }, [send, sender])
  /** The wheel of the 3D, for who has only the keyboard: it goes to where the cross is. */
  const nearer = (e: React.KeyboardEvent): boolean => {
    const w = frame.current?.contentWindow as (Window & typeof globalThis) | null | undefined, by = e.key === '+' || e.key === '=' ? -1 : e.key === '-' ? 1 : 0; if (!w || !by) return false
    e.preventDefault(); const c = keys.cross ?? { u: 0.5, v: 0.5 }, x = c.u * w.innerWidth, y = c.v * w.innerHeight
    w.document.elementFromPoint(x, y)?.dispatchEvent(new w.WheelEvent('wheel', { deltaY: by * 120, clientX: x, clientY: y, bubbles: true, cancelable: true })); return true
  }
  const keys = useCross((u, v) => void press(u, v, NEAR.touch), onLast)
  const on = (at: P3, n: number, more: { bad?: boolean; pale?: boolean } = {}) => { const m = view && inPhoto(view, at); return m && m.u > 0 && m.u < 1 && m.v > 0 && m.v < 1 ? <Pin key={n} u={m.u} v={m.v} n={n} {...more} /> : null }
  return (
    <div data-testid="over-model" data-caught={caught ? 1 : 0} tabIndex={0} role="application" aria-label={t('The model. The arrows move the cross, with Shift little by little, and Enter takes the corner next to it. Delete takes the last one off.')} className={`absolute inset-0 z-[1] pointer-events-none ${ring} focus-visible:!outline-offset-[-3px]`} onFocus={keys.onFocus} onBlur={keys.onBlur} onKeyDown={(e) => { if (!nearer(e)) keys.onKeyDown(e) }}>
      {dots.map((d, i) => <span key={i} aria-hidden data-testid="over-dot" className="absolute w-[9px] h-[9px] -ml-[4.5px] -mt-[4.5px] rounded-full border-2 border-[var(--accent)] bg-[var(--surface)]" style={{ left: `${d.u * 100}%`, top: `${d.v * 100}%` }} />)}
      {pins.map((p, i) => on(p.at, i + 1, { bad: bad === i }))}
      {half.model && on(half.model.at, pins.length + 1, { pale: true })}
      {caught && <span aria-hidden className="absolute w-[18px] h-[18px] -ml-[9px] -mt-[9px] rounded-[3px] border-2 border-[var(--accent)]" style={{ left: `${caught.u * 100}%`, top: `${caught.v * 100}%`, boxShadow: '0 0 0 1.5px var(--surface), inset 0 0 0 1.5px var(--surface)' }} />}
      {keys.cross && <Pin {...keys.cross} n={null} />}
      {keys.cross && <span className="absolute left-2 bottom-2 max-w-[calc(100%-16px)] rounded-[7px] px-2.5 py-1 bg-[var(--surface)] text-[12.5px] text-[var(--text)]">{t('Arrows: move it. Shift: little by little. Enter: that corner. + and −: closer and farther.')}</span>}
    </div>
  )
}

const NO_CAMERA: Pose[] = []
export default function OverModel({ p, url, shape, start, had, before, floors, versions, nameOf, move, onKeep, onLeave }: {
  p: Proof; url: string; /** Width over height. */ shape: number; /** Where the photo says it was, to begin near it. */ start: Camera | null; /** The one it has now. */ had: PhotoCamera | null; /** What was known of its place without it. */ before: Fact<PlanPoint> | null
  floors: readonly Floor[]; versions: readonly Delivery[]; nameOf: (d: Delivery) => string; move: (stream: string) => Placing | null
  onKeep: (camera: PhotoCamera, d: string) => Promise<boolean>; onLeave: () => void
}) {
  const { t, many } = useS(), lang = wsLocale(), solid = useSolid(versions, move, true), first = versions[0]?.id ?? ''
  const [pairs, set] = useState<Pair[]>(() => draftOf(p.id) ?? had?.pairs.map((x) => ({ ...x, d: saidOf(p, 'camera')?.d ?? first })) ?? []), [half, setHalf] = useState<Half>({}), [missed, setMissed] = useState<'' | 'none' | 'two'>(''), [over, setOver] = useState(false), [mix, setMix] = useState(50), [from, setFrom] = useState<Camera | null>(() => (had ? { ...cameraFrom(had), roll: 0 } : start)), [saving, setSaving] = useState(false), [wasFit, setWasFit] = useState(!!had)
  const change = (l: Pair[]): void => { set(l); setHalf({}); setMissed(''); keepDraft(p.id, l.length ? l : null) }
  const lens = useMemo(() => { const f = fieldOf({ read: p.read }); return f.known ? f.h : null }, [p.read])
  const laid = useMemo((): Laid | null => (pairs.length ? lay(pairs, shape, lens) : null), [pairs, shape, lens]), fits = laid?.ok ? laid.camera : null, pose: Pose | null = fits ?? (laid && !laid.ok ? laid.maybe : NO_CAMERA)[0] ?? null
  // The first time that it fits, it is seen.
  useEffect(() => { if (fits && !wasFit) { setWasFit(true); setOver(true) } }, [fits, wasFit]); useEffect(() => { if (!pose) setOver(false) }, [pose])
  const show = (on: boolean): void => { setOver(on); if (pose) setFrom({ ...cameraFrom(pose), roll: 0 }) }
  const join = (h: Half): void => { setMissed(''); if (h.photo && h.model) change([...pairs, { u: h.photo.u, v: h.photo.v, at: h.model.at, ...(h.model.g ? { g: h.model.g } : {}), d: h.model.d }]); else setHalf(h) }
  const last = (): void => { if (half.photo || half.model) setHalf({}); else if (pairs.length) change(pairs.slice(0, -1)) }
  useEffect(() => { const on = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.defaultPrevented) { if (half.photo || half.model) setHalf({}); else onLeave() } }; addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [half, onLeave])
  const bad = laid && !laid.ok ? laid.bad ?? null : null, n = pairs.length + 1, m = (x: number): string => metres(Math.max(1, Math.ceil(x * 10)) / 10, lang)
  /** What a pair is off, on the thing itself. */
  const offs = useMemo(() => (pose && laid ? pairs.map((q, i) => { const x = inPhoto(pose, q.at); return x && laid.off[i] !== undefined ? (laid.off[i] / 1000) * 2 * Math.tan((pose.field * Math.PI) / 360) * x.far : null }) : []), [pose, laid, pairs])
  const floor = fits && floorUnder(fits.eye[2], floors), away = fits && before ? Math.hypot(before.value.x - fits.eye[0], before.value.y - fits.eye[1]) : 0, elsewhere = fits && before && away > fits.metres + (before.margin ?? 5) + 1
  const nothing = !!solid.got && !solid.got.pieces, ready = !!solid.got?.pieces
  const next = half.photo ? t('Now corner {{n}} in the model.', { n }) : half.model ? t('Now corner {{n}} in the photo.', { n }) : !pairs.length ? t('Press a corner in the photo, of a wall, a door or a window, and then the same one in the model.') : !laid ? ''
    : laid.ok ? `${floor ? t('It fits: {{floor}}, within {{m}} and {{n}}°.', { floor: floor.name || floor.key, m: m(laid.camera.metres), n: Math.max(1, Math.ceil(laid.camera.degrees)) }) : t('It fits, within {{m}} and {{n}}°.', { m: m(laid.camera.metres), n: Math.max(1, Math.ceil(laid.camera.degrees)) })} ${t('Look at it over the model, and keep it if it is right.')}`
      : laid.why === 'few' ? many('{{n}} more corner at least, far from the others./{{n}} more corners at least, far from each other.', laid.more ?? 1)
        : laid.why === 'close' ? t('They are too close together, or in a line. Mark one far from them.')
          : laid.why === 'two' ? (laid.flat ? t('It could be from two places. Mark a corner that is not on that wall.') : t('It could be from two places. Mark another corner, far from these.'))
            : laid.why === 'off' ? (laid.bad === undefined ? t('These corners do not fit with each other. Look at them one by one.') : t('Corner {{n}} does not fit with the others. Look at it again, or take it off.', { n: laid.bad + 1 }))
              : laid.why === 'loose' ? t('It is not sure yet: a small slip would move it too far. Mark a corner nearer or farther than the others, or higher or lower.') : t('The photo may have been cropped. Mark another corner, nearer or farther than the others.')
  const keep = (): void => { if (!fits) return; setSaving(true); const of = new Map<string, number>(); for (const q of pairs) of.set(q.d, (of.get(q.d) ?? 0) + 1); void onKeep({ ...fits, pairs: pairs.map(({ d: _d, ...q }) => q) }, [...of].sort((a, b) => b[1] - a[1])[0][0]).then((ok) => { if (ok) keepDraft(p.id, null); else setSaving(false) }) }
  const pane = 'w-full max-h-[34dvh] lg:max-h-[max(340px,calc(100dvh-400px))] rounded-[10px] bg-[var(--surface-2)] grid place-items-center overflow-hidden', box = { containerType: 'size', aspectRatio: String(shape) } as const, camera = useMemo(() => (over && pose ? cameraFrom(pose) : from), [over, pose, from])

  const [send3D, setSend3D] = useState<Send | null>(null), setSender = useCallback((s: Send | null) => setSend3D(() => s), []), [far, setFar] = useState(false)
  // On a phone both of them are seen at once only from here.
  const top = useRef<HTMLElement>(null); useEffect(() => { if (!matchMedia('(min-width: 1024px)').matches) top.current?.scrollIntoView({ block: 'start' }) }, [])
  return (
    <section ref={top} className="scroll-mt-14" data-testid="site-over-model" data-fits={fits ? 1 : 0} data-pairs={pairs.length} aria-label={t('Put it over the model')}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 mb-3">
        <div className="min-w-0 max-w-[62ch]">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">{t('Put it over the model')}</h2>
          <p role="status" data-testid="over-said" className="mt-1 text-[15px] leading-relaxed min-h-[3.3em]">{nothing ? t('The models could not be read here, so no corner of them can be pressed.') : missed === 'two' ? t('There are two corners together there, and they are not the same one. Come closer.') : missed ? t('There is no corner there. Come closer, or press nearer to one.') : next}</p>
          {pairs.length > 5 && laid && !laid.ok && laid.why !== 'off' && <p data-testid="over-enough" className="mt-1 text-[14px] text-[var(--text-dim)]">{t('If the photo has no other corner, leave it like this: on the plan it stays where you put it, and only what is seen through it is missing.')}</p>}
          {elsewhere && !half.photo && !half.model && <p role="alert" className="mt-1 text-[14px] text-[var(--danger)]">{before.from === 'person' ? t('That is {{m}} from where it was put by hand. Look at the corners again if it surprises you.', { m: metres(away, lang) }) : t('That is {{m}} from where the phone says. Look at the corners again if it surprises you.', { m: metres(away, lang) })}</p>}
          {laid?.ok && laid.cut && <p className="mt-1 text-[14px] text-[var(--text-dim)]">{t('The photo was cropped: how wide it sees was worked out from the corners.')}</p>}
          {laid?.ok && laid.wide && <p className="mt-1 text-[14px] text-[var(--text-dim)]">{t('It is a very wide lens, and it bends the edges: corners near the middle are better.')}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Quiet className="!h-[44px] sm:!h-[34px]" onClick={onLeave}>{t('Leave it')}</Quiet>
          <Primary className="!h-[44px] sm:!h-[34px]" disabled={!fits || saving} onClick={keep}>{t('Keep it')}</Primary>
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className={`${pane} ${half.model ? 'outline outline-2 outline-[var(--accent)]' : ''}`} style={box}><Photo url={url} name={p.name} shape={shape} pins={pairs} half={half} bad={bad} onPut={(u, v) => join({ ...half, photo: { u, v } })} onMove={(i, u, v) => change(pairs.map((q, k) => (k === i ? { ...q, u, v } : q)))} onLast={last} /></div>
        <div className="min-w-0">
          <div className={`${pane} ${half.photo ? 'outline outline-2 outline-[var(--accent)]' : ''}`} style={box}><Beside at={p.id} camera={camera} versions={versions} nameOf={nameOf} move={move} shape={shape}
            over={({ frame, send }) => (over ? <img src={url} alt="" draggable={false} data-testid="over-laid" className="absolute inset-0 z-[1] w-full h-full" style={{ opacity: mix / 100 }} /> : <>
              <Model frame={frame} send={send} corners={ready ? solid.open!.corners : null} sender={setSender} pins={pairs} half={half} bad={bad} corner={ready ? solid.open!.corner : null} onPick={(c) => { if (c && !c.two) join({ ...half, model: c }); else setMissed(c ? 'two' : 'none') }} onLast={last} />
              {!solid.got && <p role="status" className="absolute z-[1] left-2.5 top-2.5 max-w-[80%] rounded-[7px] px-2.5 py-1 bg-[var(--surface)] text-[12.5px] text-[var(--text-dim)] pointer-events-none">{t('Getting its corners ready… {{n}} %', { n: Math.round(solid.f * 100) })}</p>}
            </>)} /></div>
          {ready && !over && <p className="mt-1.5 text-[13px] text-[var(--text-dim)]">{t('The dots are corners that can be pressed. Come closer and there are more.')}</p>}
          {send3D && <div className="mt-1.5 flex flex-wrap gap-x-4"><button type="button" className={look} onClick={() => { setFar(true); void send3D('view', { preset: 'iso', scope: 'all' }) }}>{t('See the whole model')}</button>{far && from && <button type="button" className={look} onClick={() => { setFar(false); setFrom({ ...from }) }}>{t('Back to where it was')}</button>}</div>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        {pose && <div className="flex flex-wrap items-center gap-3"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => show(!over)}>{over ? t('Back to the corners') : t('See it over the model')}</Quiet>
          {over && <label className="flex items-center gap-2 text-[14px] min-h-[44px] sm:min-h-0"><span>{t('Model')}</span><input type="range" min={0} max={100} value={mix} onChange={(e) => setMix(+e.target.value)} aria-label={t('How much is seen of the photo')} className="w-[150px] sm:w-[220px] accent-[var(--accent)]" /><span>{t('Photo')}</span></label>}
          {over && !fits && <span role="status" className="text-[14px] text-[var(--text-dim)]">{t('It is not sure yet, and it cannot be kept.')}</span>}</div>}
        {pairs.length > 0 && <ul data-testid="over-pairs" className="flex flex-wrap gap-2">{pairs.map((_, i) => <li key={i}><Quiet className={`!h-[44px] sm:!h-[32px] ${bad === i ? '!text-[var(--danger)]' : ''}`} onClick={() => change(pairs.filter((_, k) => k !== i))} aria-label={t('Take corner {{n}} away', { n: i + 1 })}>{i + 1}{number(offs[i]) && pairs.length > 3 && <span className="tabular-nums">· {offs[i]! < 0.01 ? '< 1 cm' : offs[i]! < 1 ? `${Math.round(offs[i]! * 100)} cm` : metres(offs[i]!, lang)}</span>}<span aria-hidden>×</span></Quiet></li>)}</ul>}
      </div>
      <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('A corner that is badly put is moved with the finger or the mouse on the photo. What is half done stays in this browser.')}{!from && ` ${t('If the place is hard to find in the model, put the photo on the plan first: the model opens from there.')}`}</p>
    </section>
  )
}
