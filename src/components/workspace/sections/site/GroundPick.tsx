// What goes under the plan: one ground, or none. Nobody outside is asked for
// anything until somebody picks one here, and it says who sees what.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Layers, Link2, Trash2, X } from 'lucide-react'
import type { Frame } from '../../../../lib/evidence/frame'
import type { SiteMap } from '../../../../lib/evidence/types'
import { withKeys, type OwnGround as Own } from '../../../../lib/evidence/own-ground'
import { nationalProvidersAt } from '../../../../lib/geo/national-providers'
import { resolveProvider } from '../../../../lib/geo/providers'
import type { GroundState } from './Ground'
import OwnGround, { KeyAgain } from './OwnGround'
import { useS } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
/**
 * The ones that let a paid product use them. Not here: the world imagery of Esri
 * and Sentinel-2 of EOX, free only where nobody charges.
 */
export function groundsAt(frame: Frame | null, at: { x: number; y: number }): Array<{ id: string; name: string | null }> {
  const w = frame?.toWorld(at)
  return w ? [{ id: 'vt-standard', name: null }, { id: 'opentopomap', name: null }, ...nationalProvidersAt(w.lon, w.lat).map((p) => ({ id: p.id, name: p.name }))] : []
}

const NONE: readonly Own[] = []
export default function GroundPick({ frame, at, base, state, over, full = false, onBase, own = NONE, onOwn, onOwnGone }: { own?: readonly Own[]; /** Without it no new one can be brought. */ onOwn?: (g: Own) => Promise<boolean>; onOwnGone?: (g: Own) => void; frame: Frame | null; at: { x: number; y: number }; base: SiteMap['base']; state: GroundState; over?: ReactNode; /** There are sheets or data over the plan: the list of grounds waits folded, so that they are seen. */ full?: boolean; onBase: (b: SiteMap['base']) => void }) {
  const { t } = useS(), [open, setOpen] = useState(() => new URLSearchParams(location.search).get('sheets') === '1'), [fade, setFade] = useState<number | null>(null), root = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null)
  const list = useMemo(() => groundsAt(frame, at), [frame, at.x, at.y]) // eslint-disable-line react-hooks/exhaustive-deps
  const [bring, setBring] = useState(false), [unfolded, setUnfolded] = useState(false), here = frame?.toWorld(at), mine = own.find((g) => g.id === base?.id), locked = !!mine && !withKeys(mine.url)
  const nameOf = (id: string): string => own.find((g) => g.id === id)?.name ?? list.find((g) => g.id === id)?.name ?? (id === 'vt-standard' ? t('Street map') : id === 'opentopomap' ? t('Relief map') : (resolveProvider(id) as { name?: string } | null)?.name ?? id)
  const folded = full && !unfolded && !bring && !locked
  useEffect(() => { if (!open) setUnfolded(false) }, [open])
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent): void => { if (!root.current?.contains(e.target as Node)) setOpen(false) }, esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
    addEventListener('pointerdown', out); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc) }
  }, [open])
  const trouble = base && (locked ? !open && t('{{name}} needs its key: open the list and write it.', { name: nameOf(base.id) }) : state === 'offline' ? t('There is no connection: the ground is missing, and the rest works the same.') : state === 'silent' ? t('{{name}} does not answer. The rest works the same.', { name: nameOf(base.id) }) : '')
  const shown = Math.round((fade ?? base?.opacity ?? 1) * 100)
  return (
    <div ref={root} className="absolute left-2.5 top-2.5 bottom-2.5 max-w-[calc(100%-20px)] flex flex-col items-start pointer-events-none [&>*]:pointer-events-auto z-[1]" onPointerDown={(e) => e.stopPropagation()}>
      <button ref={button} type="button" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="site-ground-button" className={`inline-flex items-center gap-1.5 h-[40px] sm:h-[32px] shrink-0 px-3 max-w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[13px] hover:bg-[var(--surface-2)] ${ring}`}><Layers size={14} aria-hidden className="shrink-0" /><span className="truncate">{base ? nameOf(base.id) : t('Ground')}</span></button>
      <p role="status" className="empty:hidden mt-1.5 w-fit max-w-[34ch] rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px] leading-snug">{trouble}</p>
      {open && (
        <div role="group" aria-label={t('Ground')} data-testid="site-grounds" className="max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(60px+env(safe-area-inset-bottom))] max-md:z-[60] max-md:w-auto max-md:max-h-[78dvh] max-md:rounded-b-none mt-1.5 md:w-[270px] max-w-full min-h-0 overflow-y-auto overscroll-contain touch-pan-y rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-pop,0_8px_24px_rgb(0_0_0/.14))]">
          <button type="button" onClick={() => { setOpen(false); button.current?.focus() }} aria-label={t('Close')} className={`float-right -mt-1 -mr-1 w-8 h-8 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X size={14} aria-hidden /></button>
          {!list.length ? <p className="text-[13.5px] leading-snug">{t('The model does not say where in the world it is, so there is no ground to put under it.')}</p> : <>
            {folded ? <div className="flex items-center gap-3 min-h-[40px] sm:min-h-[32px] pr-8 text-[14px]"><span className="min-w-0 truncate">{t('Ground')}: {base ? nameOf(base.id) : t('None')}</span><button type="button" data-testid="site-ground-change" onClick={() => setUnfolded(true)} className={`shrink-0 text-[13px] text-[var(--accent)] hover:underline min-h-[32px] rounded-[4px] ${ring}`}>{t('Change')}</button></div> : <div className="flex flex-col">{[{ id: '', name: t('None') }, ...list, ...own.map((g) => ({ id: g.id, name: g.name }))].map((g) => { const o = own.find((x) => x.id === g.id); return (
              <div key={g.id}><div className="flex items-center"><label className="flex-1 min-w-0 flex items-center gap-2.5 min-h-[40px] sm:min-h-[32px] text-[14px] cursor-pointer"><input type="radio" name="site-ground" checked={(base?.id ?? '') === g.id} onChange={() => onBase(g.id ? { id: g.id, opacity: base?.opacity ?? 0.7 } : null)} className="accent-[var(--accent)] w-4 h-4" /><span className="min-w-0 truncate">{g.id ? nameOf(g.id) : g.name}</span></label>{o && onOwnGone && <button type="button" onClick={() => onOwnGone(o)} aria-label={t('Take {{name}} away', { name: o.name })} title={t('Take {{name}} away', { name: o.name })} className={`shrink-0 w-10 h-10 sm:w-8 sm:h-8 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><Trash2 size={14} aria-hidden /></button>}</div>
                {o && o === mine && locked && <KeyAgain ground={o} onDone={() => onBase({ ...base! })} />}</div>) })}</div>}
            {!folded && onOwn && here && (bring ? <OwnGround at={here} onKeep={async (g) => { const ok = await onOwn(g); if (ok) setBring(false); return ok }} onLeave={() => setBring(false)} /> : <button type="button" onClick={() => setBring(true)} data-testid="site-own-new" className={`mt-1 w-full inline-flex items-center gap-2 min-h-[40px] sm:min-h-[34px] text-[14px] text-[var(--accent)] hover:underline rounded-[6px] ${ring}`}><Link2 size={15} aria-hidden />{t('Use a map of your own')}</button>)}
            {base && !bring && <label className="mt-2 flex items-center gap-3 text-[13px] text-[var(--text-dim)]">{t('Strength')}<input type="range" min={20} max={100} step={5} value={shown} onChange={(e) => setFade(Number(e.target.value) / 100)} onPointerUp={() => { if (fade !== null) { onBase({ ...base, opacity: fade }); setFade(null) } }} onKeyUp={() => { if (fade !== null) { onBase({ ...base, opacity: fade }); setFade(null) } }} className="flex-1 min-w-0 accent-[var(--accent)]" /></label>}
            <p className="mt-2.5 text-[12.5px] leading-snug text-[var(--text-dim)] empty:hidden">{!folded && t('Whoever gives the map sees which area you look at. Nothing else leaves this browser.')}{frame?.margin === null && <span className="block mt-1.5 text-[var(--text)]">{t('The file only gives the place of the site, not how exact it is: the ground may be a few metres off, or more.')}</span>}</p>
          </>}
          {over && <div className="mt-3 pt-3 border-t border-[var(--border)]">{over}</div>}
        </div>
      )}
    </div>
  )
}
