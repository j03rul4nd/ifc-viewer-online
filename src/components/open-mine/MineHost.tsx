// Over the 3D: with nothing open, what is mine; with a model, its scenes, what is
// being done and what could not be put.

import { useEffect, useMemo, useState } from 'react'
import { Aperture, X } from 'lucide-react'
import { ViewportPanel } from '../ViewportPanel'
import MineDoor from './MineDoor'
import { hasMine } from './door'
import ScenesPanel from './ScenesPanel'
import { leave } from '../../lib/open-mine/open'
import { useMine } from '../../lib/open-mine/state'
import { letGo } from '../../lib/open-mine/inside'
import { ACTIVE_STATUSES } from '../../lib/loading/types'
import { allShared } from '../../lib/workspace/share/state'
import { startSharing } from '../../lib/workspace/share/live'
import { useLoadingStore } from '../../stores/loadingStore'
import { useSceneStore } from '../../stores/sceneStore'
import { useUIStore } from '../../stores/uiStore'
import { useA } from './strings'
import { quiet, ring, useTold } from './words'
import PapersInScene from '../workspace/papers/scene/PapersInScene'

export default function MineHost({ hidden, busy, onOpenIfc }: { hidden: ReadonlySet<string>; busy: boolean; onOpenIfc: () => void }) {
  const a = useA(), models = useSceneStore((s) => s.models), some = models.length > 0, loading = useLoadingStore((s) => s.jobs.some((j) => ACTIVE_STATUSES.has(j.status))), now = useMine((s) => s.now), [open, setOpen] = useState(false)
  // What somebody else saved comes on its own, only when something is shared.
  useEffect(() => { let off: (() => void) | undefined, on = true; void allShared().then((l) => { if (on && l.length) off = startSharing() }, () => undefined); return () => { on = false; off?.() } }, [])
  useEffect(() => { const here = new Set(models.map((m) => m.id)), { of, groups } = useMine.getState(), gone = Object.keys(of).filter((id) => !here.has(id)); if (gone.length) { useMine.getState().set({ of: Object.fromEntries(Object.entries(of).filter(([id]) => here.has(id))), groups: Object.fromEntries(Object.entries(groups).filter(([id]) => here.has(id))) }); gone.forEach(letGo) } if (!models.length && useMine.getState().now && !useMine.getState().step) useMine.getState().set({ now: null, told: [] }) }, [models])
  // Seen again with the button of always: nothing is off as a group any more.
  useEffect(() => useUIStore.subscribe((s, was) => { if (!s.hiddenElements.size && was.hiddenElements.size) useMine.getState().set({ groups: {} }) }), [])
  if (!some) return !busy && !loading && hasMine() ? (
    <div data-testid="mine-first" className="absolute inset-0 z-[11] overflow-y-auto overscroll-contain flex p-4 max-md:pt-[calc(env(safe-area-inset-top)+68px)] max-md:pb-[calc(var(--mobile-nav-clearance)+env(safe-area-inset-bottom,0px)+8px)] pointer-events-none">
      <div className="m-auto w-full max-w-[560px] pointer-events-auto rounded-[16px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl p-4 sm:p-5">
        <MineDoor />
        <button type="button" onClick={onOpenIfc} className={`${quiet} w-full mt-3`}>{a('Open an IFC')}</button>
      </div>
    </div>
  ) : null
  return (
    <>
      {!open && (
        <button type="button" data-testid="scenes-pill" onClick={() => setOpen(true)} title={now?.name}
          className={`absolute right-3 top-3 max-md:top-[calc(env(safe-area-inset-top)+68px)] z-10 h-8 [@media(pointer:coarse)]:min-h-11 max-w-[200px] px-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-[12.5px] font-medium text-[var(--text)] shadow hover:bg-[var(--surface-2)] ${ring}`}>
          <Aperture size={14} aria-hidden className="shrink-0" /><span className="truncate">{now?.name ?? a('Scenes')}</span>
        </button>
      )}
      <ViewportPanel id="scenes" open={open} onClose={() => setOpen(false)} label={a('Scenes')} mobile="sheet" peek widthPx={330} anchor="top">
        {open && <ScenesPanel hidden={hidden} onClose={() => setOpen(false)} />}
      </ViewportPanel>
      <PapersInScene />
      <Line />
    </>
  )
}

/** One line, at the bottom: what is being done, or what could not be put. */
function Line() {
  const a = useA(), say = useTold(), step = useMine((s) => s.step), told = useMine((s) => s.told), [all, setAll] = useState(false), lines = useMemo(() => [...new Set(told.map(say))], [told, say])
  useEffect(() => setAll(false), [told])
  const box = 'absolute left-1/2 -translate-x-1/2 bottom-16 max-md:bottom-[calc(var(--mobile-nav-clearance)+env(safe-area-inset-bottom,0px)+8px)] z-10 w-max max-w-[min(520px,calc(100%-24px))] rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] shadow-lg text-[13px]'
  if (step) return (
    <div role="status" data-testid="mine-step" className={`${box} flex items-center gap-2 pl-3.5 pr-1.5 py-1`}>
      <span className="min-w-0 truncate">{step.what === 'bring' ? a('Bringing {{name}} · {{n}} %', { name: step.name, n: step.pct ?? 0 }) : a('Opening {{name}}', { name: step.name })}</span>
      <button type="button" onClick={leave} className={`${quiet} !min-h-[30px] [@media(pointer:coarse)]:!min-h-[44px] border-0 !px-2`}>{a('Cancel')}</button>
    </div>
  )
  if (!lines.length) return null
  return (
    <div role="status" data-testid="mine-told" className={`${box} flex items-start gap-1 pl-3.5 pr-1 py-1`}>
      <ul className="min-w-0 py-1.5 grid gap-1">{(all ? lines : lines.slice(0, 1)).map((l) => <li key={l}>{l}</li>)}</ul>
      {!all && lines.length > 1 && <button type="button" onClick={() => setAll(true)} aria-label={a('See all ({{n}})', { n: lines.length })} className={`${quiet} !min-h-[30px] [@media(pointer:coarse)]:!min-h-[44px] border-0 !px-2`}>+{lines.length - 1}</button>}
      <button type="button" onClick={() => useMine.getState().set({ told: [] })} aria-label={a('Close')} className={`shrink-0 w-8 h-8 [@media(pointer:coarse)]:w-11 [@media(pointer:coarse)]:h-11 grid place-items-center rounded-[8px] hover:bg-[var(--surface-2)] ${ring}`}><X size={14} aria-hidden /></button>
    </div>
  )
}
