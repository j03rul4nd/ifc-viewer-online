// The view of a cover, chosen by a person: the same set, turned with the finger,
// the mouse or the keyboard. What is seen here is what will be kept.

import { useCallback, useEffect, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { useTheme } from '../../theme/ThemeProvider'
import type { View } from '../../lib/covers/camera'
import { recipeOf, type CoverOf, type Recipe } from '../../lib/covers/recipes'
import { setView, viewOf, type Picture } from '../../lib/covers/store'
import { Dialog, Primary, Quiet } from '../workspace/ui'
import { altOf, thingName } from './Cover'
import { useK } from './strings'
import { useUrl } from './useCoverOf'

const clean = (v: View): View => ({ azimuth: Math.round(v.azimuth * 1000) / 1000, up: Math.round(Math.max(-0.12, Math.min(1.5, v.up)) * 1000) / 1000, near: Math.round(Math.max(0.3, Math.min(2.5, v.near)) * 1000) / 1000 })

export default function ViewPicker({ of, from, picture, onClose }: { of: CoverOf; /** Whose view it is. */ from: string; picture: Picture; onClose: () => void }) {
  const k = useK(), { resolvedTheme } = useTheme(), [now, setNow] = useState<View | null>(picture.chosen ? { ...picture.chosen.way, near: 1 } : null)
  const [drawn, setDrawn] = useState<Blob>(picture.image), [bad, setBad] = useState(false), [slow, setSlow] = useState(false), [own, setOwn] = useState(false), url = useUrl(drawn), box = useRef<HTMLDivElement>(null)
  const recipe = useRef<Recipe | null>(null), want = useRef<View | null>(null), busy = useRef(false), live = useRef(true), hold = useRef<{ x: number; y: number; t: View } | null>(null)
  useEffect(() => { live.current = true; void viewOf(from).then((v) => { if (!live.current || !v) return; setOwn(true); setNow(v) }); return () => { live.current = false } }, [from])

  const draw = useCallback(async (): Promise<void> => {
    if (busy.current) return
    busy.current = true
    const late = setTimeout(() => { if (live.current) setSlow(true) }, 700)
    try {
      if (!recipe.current) { const r = await recipeOf(of); if ('none' in r) { setBad(true); return } recipe.current = r }
      const { setRoom } = await import('../../lib/covers/client')
      // Only the last one asked for: the ones in between are already past.
      while (want.current && live.current) { const view = want.current; want.current = null; const s = await setRoom.take({ job: { ...recipe.current.job, theme: resolvedTheme, photo: { width: 960, height: 600 }, clip: null, view, quick: true }, sources: recipe.current.sources }); clearTimeout(late); if (live.current) { setSlow(false); if (s?.image) { setDrawn(s.image); setBad(false) } } }
    } catch { if (live.current) setBad(true) } finally { busy.current = false; clearTimeout(late); if (live.current) setSlow(false) }
  }, [of, resolvedTheme])
  // The model is read while the person looks: the first turn does not wait for it.
  const start = useRef(now); useEffect(() => { if (start.current && !want.current) { want.current = start.current; void draw() } }, [draw])
  const turn = (v: View): void => { const n = clean(v); setNow(n); want.current = n; void draw() }
  const nudge = (d: Partial<View>): void => { if (now) turn({ azimuth: now.azimuth + (d.azimuth ?? 0), up: now.up + (d.up ?? 0), near: now.near * (d.near ?? 1) }) }
  // React listens to the wheel without being able to stop the page behind.
  const last = useRef(nudge); last.current = nudge
  useEffect(() => { const el = box.current, on = (e: WheelEvent): void => { e.preventDefault(); last.current({ near: Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.002) }) }; el?.addEventListener('wheel', on, { passive: false }); return () => el?.removeEventListener('wheel', on) }, [])
  const key = (e: React.KeyboardEvent): void => {
    const d = { ArrowLeft: { azimuth: 0.12 }, ArrowRight: { azimuth: -0.12 }, ArrowUp: { up: 0.08 }, ArrowDown: { up: -0.08 }, '+': { near: 0.9 }, '=': { near: 0.9 }, '-': { near: 1.1 }, '−': { near: 1.1 } }[e.key]
    if (d) { e.preventDefault(); e.stopPropagation(); nudge(d) }
  }
  const round = 'grid place-items-center w-[44px] h-[44px] sm:w-[34px] sm:h-[34px] rounded-[8px] bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
  return (
    <Dialog title={k('The view of the cover')} size="lg" onClose={onClose} footer={<>
      {own && <Quiet onClick={() => { void setView(from, null).then(onClose) }}>{k('Choose it by itself')}</Quiet>}
      <Primary disabled={!now || bad} onClick={() => { if (now) void setView(from, clean(now)).then(onClose) }}>{k('Use this view')}</Primary>
    </>}>
      <div className="relative">
        <div ref={box} tabIndex={0} role="group" aria-roledescription={k('Change the view')} aria-label={`${thingName(of)}. ${k('Drag to turn it. With the keyboard, use the arrows, and + and − to come closer or go away.')}`} data-testid="view-picker" onKeyDown={key}
          onPointerDown={(e) => { if (!now) return; e.currentTarget.setPointerCapture(e.pointerId); hold.current = { x: e.clientX, y: e.clientY, t: now } }}
          onPointerMove={(e) => { const h = hold.current; if (h) turn({ azimuth: h.t.azimuth + (e.clientX - h.x) * 0.0075, up: h.t.up + (e.clientY - h.y) * 0.006, near: h.t.near }) }} onPointerUp={() => { hold.current = null }} onPointerCancel={() => { hold.current = null }}
          className="block w-full aspect-[8/5] rounded-[10px] overflow-hidden border border-[var(--border)] bg-[var(--surface-2)] cursor-grab active:cursor-grabbing touch-none select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">
          {url && <img src={url} alt={altOf(k, of, picture.about)} draggable={false} className="w-full h-full object-cover pointer-events-none" />}
        </div>
        <p role="status" className={slow ? 'absolute left-3 bottom-3 px-2.5 py-1 rounded-[7px] text-[12.5px] bg-[var(--surface)] text-[var(--text-dim)] pointer-events-none' : 'sr-only'}>{slow ? k('Getting it ready…') : ''}</p>
        <div className="absolute right-3 bottom-3 flex flex-col gap-2"><button type="button" className={round} aria-label={k('Closer')} onClick={() => nudge({ near: 0.85 })}><Plus aria-hidden size={17} /></button><button type="button" className={round} aria-label={k('Further away')} onClick={() => nudge({ near: 1.18 })}><Minus aria-hidden size={17} /></button></div>
      </div>
      <p className={`mt-3 text-[13px] ${bad ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`} role={bad ? 'alert' : undefined}>{bad ? k('It could not be drawn here. Close other tabs and try again.') : k('Drag to turn it. With the keyboard, use the arrows, and + and − to come closer or go away.')}</p>
    </Dialog>
  )
}
