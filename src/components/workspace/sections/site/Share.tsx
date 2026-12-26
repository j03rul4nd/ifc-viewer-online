// A photo to give away: without its place nor the data of the phone, and with
// what must not be seen painted over. The one that is kept here does not change.

import { useRef, useState } from 'react'
import { copyToGive, coverOf, type Cover } from '../../../../lib/evidence/share'
import { fileOf } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'
import { shareOrDownload } from '../../../../lib/share-file'
import { Primary, Quiet } from '../../ui'
import { useS } from './strings'

const STEP = 0.02

export default function Share({ p, url, shape, onClose }: { p: Proof; url: string; /** Width by height, as it is seen. */ shape: number; onClose: () => void }) {
  const { t } = useS(), [covers, setCovers] = useState<Cover[]>([]), [from, setFrom] = useState<[number, number] | null>(null), [at, setAt] = useState<[number, number]>([0.5, 0.5]), [keys, setKeys] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), box = useRef<HTMLDivElement>(null)
  const spot = (e: React.PointerEvent): [number, number] => { const r = box.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] }
  const close = (end: [number, number]): void => { const c = from && coverOf(...from, ...end); if (c) setCovers((l) => [...l, c]); setFrom(null) }
  const drawn = from && coverOf(...from, ...at), base = p.name.replace(/\.[^.]*$/, '')
  const out = async (make: () => Promise<Blob | null>, name: string): Promise<void> => { setBusy(true); setFailed(false); const b = await make(); if (b) await shareOrDownload(b, name); setBusy(false); setFailed(!b) }
  const onKey = (e: React.KeyboardEvent): void => {
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (k) { e.preventDefault(); setKeys(true); const s = e.shiftKey ? STEP / 4 : STEP; setAt(([x, y]) => [Math.max(0, Math.min(1, x + k[0] * s)), Math.max(0, Math.min(1, y + k[1] * s))]) }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setKeys(true); if (from) close(at); else setFrom(at) }
    else if (e.key === 'Backspace') { e.preventDefault(); if (from) setFrom(null); else setCovers((l) => l.slice(0, -1)) }
    else if (e.key === 'Escape' && from) { e.stopPropagation(); setFrom(null) }
  }
  return (
    <div data-testid="site-share" className="mb-5">
      <div className="h-[46dvh] lg:h-[62dvh] rounded-[10px] bg-[var(--surface-2)] grid place-items-center overflow-hidden" style={{ containerType: 'size' }}>
        <div ref={box} tabIndex={0} role="application" aria-label={t('Photo to share. With the arrows you move the point; Space marks one corner and then the other; Backspace takes the last one away.')}
          className="relative select-none cursor-crosshair outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]" style={{ width: `min(100cqw, calc(100cqh * ${shape}))`, aspectRatio: String(shape), touchAction: 'none' }}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setKeys(false); const s = spot(e); setFrom(s); setAt(s) }} onPointerMove={(e) => { if (from && !keys) setAt(spot(e)) }} onPointerUp={(e) => { if (from && !keys) close(spot(e)) }} onPointerCancel={() => setFrom(null)} onKeyDown={onKey}>
          <img src={url} alt={p.name} draggable={false} className="w-full h-full" />
          {/* theme-allow-color: it covers a photo as it will go out */}
          {[...covers, ...(drawn ? [drawn] : [])].map((c, i) => <span key={i} aria-hidden className="absolute bg-[#1b1b1b] outline outline-1 outline-white/60" style={{ left: `${c.x0 * 100}%`, top: `${c.y0 * 100}%`, width: `${(c.x1 - c.x0) * 100}%`, height: `${(c.y1 - c.y0) * 100}%` }} />)}
          {/* theme-allow-color: over a photo, that is the same in light and dark */}
          {keys && <span aria-hidden className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white bg-[var(--accent)]" style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }} />}
        </div>
      </div>
      <p className="mt-3 text-[15px] font-medium">{t('Drag over what must not be seen: a face, a number plate.')}<span className="hidden lg:block mt-0.5 text-[13.5px] font-normal text-[var(--text-dim)]">{t('With the keyboard: the arrows move the point and Space marks each corner.')}</span></p>
      <p className="mt-0.5 text-[14px] text-[var(--text-dim)]">{t('The copy goes without the place and without the data of the phone.')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Primary className="!h-[44px] sm:!h-[38px]" disabled={busy} onClick={() => void out(async () => { const b = await fileOf(p.id, 'work'); return b && copyToGive(b, covers) }, `${base} (${t('copy')}).jpg`)}>{t('Get the copy')}</Primary>
        {covers.length > 0 && <Quiet className="!h-[44px] sm:!h-[38px]" onClick={() => setCovers(covers.slice(0, -1))}>{t('Uncover the last one')}</Quiet>}
        <Quiet className="!h-[44px] sm:!h-[38px]" onClick={onClose}>{t('Leave it')}</Quiet>
        {p.kept.original && !covers.length && <button type="button" disabled={busy} onClick={() => void out(() => fileOf(p.id, 'original'), p.name)} className="min-h-[44px] sm:min-h-[28px] px-1 text-[13.5px] text-[var(--text-dim)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('The original, with all its data')}</button>}
      </div>
      <p role="status" className="empty:hidden mt-2 text-[14px] text-[var(--danger)]">{failed ? t('The copy could not be made. Try again.') : ''}</p>
    </div>
  )
}
