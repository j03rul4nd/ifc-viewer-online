// A panorama to look around in: drag, the wheel or the arrows. It says which way
// it looks, so that the plan and the model beside it can follow.

import { useEffect, useRef, useState } from 'react'
import { ChevronUp } from 'lucide-react'
import { around, gaze, onWindow, underWindow, type Around as Drawer, type Gaze } from '../../../../lib/evidence/sphere'
import { fileOf } from '../../../../lib/evidence/store'
import { useS } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'

/** The original when there is one: the copy for working is small for a whole turn. */
async function pictureOf(id: string, most: number): Promise<ImageBitmap | null> {
  for (const size of ['original', 'work'] as const) {
    const b = await fileOf(id, size); if (!b) continue
    try { const i = await createImageBitmap(b); if (i.width <= most) return i; const small = await createImageBitmap(i, { resizeWidth: most, resizeHeight: Math.round((i.height * most) / i.width), resizeQuality: 'high' }); i.close(); return small } catch { /* The next one. */ }
  }
  return null
}

export default function Around({ id, alt, centre, look, onLook, on, className = '', covers, onPress }: {
  id: string; alt: string; /** Degrees of the middle of the picture, clockwise from the y of the project. */ centre: number; look: Gaze; onLook: (g: Gaze) => void
  /** Where the next ones of the walk are: pressing goes there. */ on?: ReadonlyArray<{ id: string; deg: number; label: string; run: () => void }>; className?: string
  /** What is covered, in degrees of the project, and what is done with it. */ covers?: ReadonlyArray<{ id: string; deg: number; up: number; r: number; label: string; run?: () => void }>
  /** A press that does not drag, or Enter in the middle. */ onPress?: (at: { deg: number; up: number }) => void
}) {
  const { t } = useS(), canvas = useRef<HTMLCanvasElement>(null), drawer = useRef<Drawer | null>(null), [state, setState] = useState<'coming' | 'here' | 'gone' | 'flat'>('coming'), [flat, setFlat] = useState(''), [size, setSize] = useState({ w: 1, h: 1 }), hold = useRef<{ x: number; y: number; g: Gaze; id: number } | null>(null), now = useRef({ look, centre, onLook }); now.current = { look, centre, onLook }
  useEffect(() => { const d = canvas.current && around(canvas.current); drawer.current = d; if (!d) setState('flat'); return () => { d?.close(); drawer.current = null } }, [])
  useEffect(() => { const el = canvas.current; if (!el) return; const o = new ResizeObserver(() => { setSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 }); drawer.current?.look(now.current.look, now.current.centre) }); o.observe(el); return () => o.disconnect() }, [])
  // The one before stays until this one is ready, and then both turn at once.
  const drawn = useRef('')
  useEffect(() => {
    let live = true, url = ''; const d = drawer.current
    if (!d) { void fileOf(id, 'work').then((b) => { if (live && b) setFlat((url = URL.createObjectURL(b))) }); return () => { live = false; if (url) URL.revokeObjectURL(url) } }
    const slow = setTimeout(() => live && setState('coming'), 350)
    void pictureOf(id, d.most).then((p) => { clearTimeout(slow); if (!live) { p?.close(); return } if (!p) { setState('gone'); return } drawn.current = id; d.look(now.current.look, now.current.centre); d.show(p); setState('here') })
    return () => { live = false; clearTimeout(slow) }
  }, [id])
  useEffect(() => { if (drawn.current === id) drawer.current?.look(look, centre) }, [look, centre, id])
  useEffect(() => { const el = canvas.current; if (!el) return; const wheel = (e: WheelEvent): void => { e.preventDefault(); const { look: g, onLook: tell } = now.current; tell(gaze({ ...g, field: g.field * Math.exp(e.deltaY * (e.deltaMode ? 0.03 : 0.001)) })) }; el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel) }, [])

  const drag = (e: React.PointerEvent): void => { const s = hold.current; if (!s || s.id !== e.pointerId) return; const k = s.g.field / size.h; onLook(gaze({ ...s.g, deg: s.g.deg - (e.clientX - s.x) * k, up: s.g.up + (e.clientY - s.y) * k })) }
  const key = (e: React.KeyboardEvent): void => {
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, dy = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0, z = e.key === '+' ? 0.85 : e.key === '-' ? 1 / 0.85 : 1
    if (e.key === 'Enter' && onPress) { e.preventDefault(); onPress({ deg: look.deg, up: look.up }); return }
    if (!dx && !dy && z === 1) return; e.preventDefault(); onLook(gaze({ deg: look.deg + dx * 10, up: look.up + dy * 8, field: look.field * z }))
  }
  return (
    <div className={`relative overflow-hidden bg-[var(--surface-2)] ${className}`} data-testid="site-around" data-state={state} data-shown={id}>
      {state === 'flat' ? flat && <img src={flat} alt={alt} className="w-full h-full object-contain" /> : <canvas ref={canvas} tabIndex={0} role="img" aria-label={`${alt}. ${t('Drag or use the arrows to look around')}`} onKeyDown={key} className={`block w-full h-full touch-none cursor-grab active:cursor-grabbing ${ring} !outline-offset-[-3px] ${state === 'gone' ? 'invisible' : ''}`}
        onPointerDown={(e) => { hold.current = { x: e.clientX, y: e.clientY, g: look, id: e.pointerId }; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={drag} onPointerUp={(e) => { const s = hold.current; hold.current = null; if (onPress && s && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) { const b = e.currentTarget.getBoundingClientRect(); onPress(underWindow(look, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height, b.width / b.height)) } }} onPointerCancel={() => { hold.current = null }} />}
      {/* theme-allow-color: over a photo, that is the same in light and dark */}
      {state === 'here' && on?.map((o) => { const p = onWindow(look, o.deg, -24, size.w / size.h); return p && <button key={o.id} type="button" onClick={o.run} aria-label={o.label} title={o.label} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} className={`absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full grid place-items-center bg-black/55 text-white border-2 border-white/80 hover:bg-[var(--accent)] ${ring}`}><ChevronUp size={24} aria-hidden /></button> })}
      {state === 'here' && covers?.map((o) => { const p = onWindow(look, o.deg, o.up, size.w / size.h), d = (Math.tan((o.r * Math.PI) / 180) / Math.tan((look.field * Math.PI) / 360)) * size.h, box = p && { left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: d, height: d }; return box && (o.run ? <button key={o.id} type="button" onClick={o.run} aria-label={o.label} title={o.label} style={box} className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--surface-2)] border-2 border-[var(--accent)] ${ring}`} /> : <span key={o.id} aria-hidden style={box} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--surface-2)]" />) })}
      {state === 'coming' && <p role="status" className="absolute left-3 bottom-3 rounded-[7px] px-2.5 py-1 bg-[var(--surface)] text-[13px] text-[var(--text-dim)]">{t('Opening the picture…')}</p>}
      {state === 'gone' && <p role="status" className="absolute inset-0 grid place-items-center px-8 text-center text-[14px] text-[var(--text-dim)]">{t('The picture is not in this browser. Drop it again and it comes back.')}</p>}
    </div>
  )
}
