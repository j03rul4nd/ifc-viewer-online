// ─── The papers of the project, in the 3D (docs/PAPERS.md) ───────────────────
// Mounted once, in MineHost. What is there, a way to bring more, and a file that
// is dropped on the 3D: it is kept in the project and stands where it fell.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FolderOpen } from 'lucide-react'
import { ViewportPanel } from '../../../ViewportPanel'
import { attachFiles, undoBrought } from '../../../../lib/evidence/attach'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { tellRows, untellRows, usePlaces } from '../../../../lib/evidence/rows'
import { useEvidence, useMap } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'
import { hasFilePayload } from '../../../../lib/loading/drop-routing'
import { handsNow } from '../../../../lib/open-mine/state'
import { shapeOf } from '../../../../lib/workspace/papers/face'
import { readOrder } from '../../../../lib/workspace/papers/order'
import { useIn3d } from '../../../../lib/workspace/papers/placing'
import { putIn3d, shiftOf } from '../../../../lib/workspace/papers/put'
import { cornersOf, seatsOf, toProject, toScene, type Seat, type V } from '../../../../lib/workspace/papers/seats'
import { sheetsLayer } from '../../../../lib/workspace/papers/sheets-layer'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { toast } from '../../../../stores/toastStore'
import { page } from '../../page'
import { fmtInt } from '../../ui'
import { useY } from '../strings'
import { useMain, type Main } from './on'
import Pins, { type Pinned } from './Pins'
import Placing from './Placing'

const Panel = page(() => import('./Panel'), true), Opened = page(() => import('./Opened'), true)
const api = (): ReturnType<NonNullable<ReturnType<typeof handsNow>>['api']> => handsNow()?.api() ?? null
/** What the 3D does not open by itself: the rest go where they always went. */
const isMine = (f: File): boolean => { const s = shapeOf(f.name); return s === 'pdf' || s === 'word' || s === 'svg' || s === 'picture' || (s === 'table' && !/\.csv$/i.test(f.name)) || /\.(heic|heif|dxf)$/i.test(f.name) }

/** In one row with the button of the scenes, whose name is as long as the scene's: under it, it covered the tabs of the panel. */
function useBeside(box: React.RefObject<HTMLElement>): number {
  const [n, setN] = useState(12)
  useEffect(() => {
    let of: Element | null = null; const size = new ResizeObserver(() => read())
    const read = (): void => { const e = document.querySelector<HTMLElement>('[data-testid="scenes-pill"]'); if (e !== of) { if (of) size.unobserve(of); of = e; if (e) size.observe(e) } setN(e ? e.offsetWidth + 20 : 12) }
    const seen = new MutationObserver(read), host = box.current?.parentElement; if (host) seen.observe(host, { childList: true })
    read()
    return () => { size.disconnect(); seen.disconnect() }
  }, [box])
  return n
}

export default function PapersInScene() { const main = useMain(); return main && isSiteOn() ? <Its key={main.project.id} main={main} /> : null }

function Its({ main }: { main: Main }) {
  const row = useRef<HTMLDivElement>(null), beside = useBeside(row)
  const y = useY(), { project, modelId, own } = main, me = loadPerson(), open = useIn3d((s) => s.open), placing = useIn3d((s) => s.placing), set = useIn3d((s) => s.set), rows = usePlaces(project.id), ev = useEvidence(project.id), map = useMap(project.id), [seen, setSeen] = useState<Pinned | null>(null), [still, setStill] = useState(0)
  // Moving the model by hand moves what is on it.
  useEffect(() => { const t = setInterval(() => { const v = api(), s = v && shiftOf(v, modelId); setStill(s ? s.x + s.y * 7 + s.z * 13 : NaN) }, 1000); return () => clearInterval(t) }, [modelId])
  const shift = useMemo((): V | null => { void still; const v = api(); return v && shiftOf(v, modelId) }, [modelId, still]), key = shift ? `${shift.x}|${shift.y}|${shift.z}` : ''
  const pinned = useMemo((): Pinned[] => {
    if (rows === 'loading' || ev === 'loading' || !key) return []
    const at = key.split('|').map(Number), sh = { x: at[0], y: at[1], z: at[2] }, order = readOrder(rows.rows, me), by = new Map<string, Proof>([...ev.papers, ...ev.proofs].map((p) => [p.id, p]))
    return seatsOf(rows.rows).flatMap((s) => { const p = by.get(s.paper); return p ? [{ s, p, name: order.of(p.id).name || p.name, at: toScene(s.at, sh) }] : [] })
  }, [rows, ev, key, me])
  const over = map !== 'loading' && map?.over || undefined, layer = useRef<ReturnType<typeof sheetsLayer> | null>(null)
  useEffect(() => { const v = api(), h = v?.drawingHost(); if (!h) return; const l = sheetsLayer(h); layer.current = l; return () => { layer.current = null; l.end() } }, [modelId])
  useEffect(() => { const at = key.split('|').map(Number), sh = { x: at[0], y: at[1], z: at[2] }; layer.current?.put(key ? pinned.filter((x) => x.s.as === 'sheet').map((x) => ({ id: x.s.id, paper: x.p.id, name: x.p.name, page: x.s.page, corners: (tall: number) => cornersOf(x.s, tall, over ?? []).map((c) => toScene(c, sh)) })) : []) }, [pinned, over, key])

  const say = useCallback((text: string, undo?: () => Promise<boolean>): void => { toast(text, 'success', { duration: 10_000, ...(undo ? { action: { label: y('Undo'), run: () => void undo().then((ok) => { if (!ok) toast(y('It could not be undone. Reload the page and look at it.'), 'error') }) } } : {}) }) }, [y])
  const put = useCallback(async (list: Proof[], at: V, flat: boolean, name: string, before?: () => Promise<boolean>): Promise<void> => {
    const v = api(); if (!v || !list.length) return
    const r = await putIn3d(v, { list, at, flat, modelId, projectId: project.id, deliveryId: own.deliveryId, me }).catch(() => null)
    if (r === 'turned') { toast(y('This model was turned by hand. Put it back as it was, and then its papers fit.'), 'error', { duration: 12_000 }); return }
    if (!r) { toast(y('It could not be saved, and nothing changed. This browser may have no room left.'), 'error'); return }
    const undo = async (): Promise<boolean> => { const a = await r.undo(); return before ? (await before()) && a : a }
    say([list.length === 1 ? y('{{name}} is in the 3D.', { name }) : y('{{n}} papers are in the 3D.', { n: fmtInt(list.length) }), r.guessed > 0 && y('Its paper does not say its scale: it is as wide as the building. Change its size in the list of papers.')].filter(Boolean).join(' '), undo)
  }, [modelId, project.id, own.deliveryId, me, say, y])
  const pick = useCallback(async (x: number, top: number): Promise<{ at: V; flat: boolean } | null> => { const r = await api()?.getScenePicker().pick(x, top, { snaps: null }).catch(() => null); return r ? { at: { x: r.surfacePoint.x, y: r.surfacePoint.y, z: r.surfacePoint.z }, flat: (r.normal?.y ?? 0) > 0.7 } : null }, [])
  const middle = useCallback(async (): Promise<{ at: V; flat: boolean } | null> => { const c = api()?.splatHost()?.canvas.getBoundingClientRect(); return c ? pick(c.left + c.width / 2, c.top + c.height / 2) : null }, [pick])

  useEffect(() => {
    // Before the 3D sees it: it says of a PDF that it does not know what to do with it.
    const drop = (e: DragEvent): void => {
      const files = [...(e.dataTransfer?.files ?? [])]; if (!hasFilePayload(e.dataTransfer) || !files.length || !files.every(isMine) || (e.target as HTMLElement).closest?.('[role="dialog"]')) return
      e.preventDefault(); e.stopPropagation(); const x = e.clientX, top = e.clientY
      void (async () => {
        const got = await attachFiles(project.id, files, null, me).catch(() => null), bad = got ? [...got.big, ...got.noRoom, ...got.broken, ...got.empty] : files.map((f) => f.name)
        if (bad.length) toast(y('Not kept: {{names}}', { names: bad.slice(0, 5).join(', ') }), 'error', { duration: 12_000 })
        if (!got?.ids.length) return
        const at = await pick(x, top) ?? await middle(), all = await import('../../../../lib/evidence/store').then((s) => s.evidenceOf(project.id)), list = got.ids.flatMap((id) => [...all.papers, ...all.proofs].find((p) => p.id === id) ?? [])
        const back = (): Promise<boolean> => (got.fresh.length ? undoBrought(project.id, got) : Promise.resolve(true))
        if (!at) say(y('Kept in {{name}}, and not in the 3D: there was nothing under it.', { name: project.name }), back); else await put(list, at.at, at.flat, list[0]?.name ?? '', back)
      })()
    }
    addEventListener('drop', drop, true); return () => removeEventListener('drop', drop, true)
  }, [project.id, project.name, me, pick, middle, put, say, y])

  const place = async (at: { at: V; flat: boolean } | null): Promise<boolean> => {
    if (!placing || ev === 'loading') return false
    if (!at) { toast(y('There is nothing there. Press on the building.'), 'info'); return false }
    if (placing.seat) {
      const v = api(), sh = v && shiftOf(v, modelId), s = pinned.find((x) => x.s.id === placing.seat); set({ placing: null }); if (!sh || !s) return true
      const to = toProject(at.at, sh), id = await tellRows(project.id, me, 'person', [{ id: s.s.id, kind: 'paperseat', set: { at: [to[0], to[1], to[2] + (s.s.as === 'photo' && at.flat ? 1.6 : s.s.as === 'sheet' ? 0.02 : 0)], over: '' } }])
      if (id === null) toast(y('It could not be saved, and nothing changed. This browser may have no room left.'), 'error'); else say(y('{{name}} is moved.', { name: s.name }), () => untellRows(project.id, id)); return true
    }
    const list = placing.ids.flatMap((id) => [...ev.papers, ...ev.proofs].find((p) => p.id === id) ?? []), name = placing.names; set({ placing: null }); await put(list, at.at, at.flat, name); return true
  }
  return (
    <div ref={row} data-ground="" className="contents text-[var(--text)]">
      <Pins api={api} list={pinned} onOpen={setSeen} />
      {!open && !placing && <button type="button" data-testid="papers-pill" onClick={() => set({ open: true })} style={{ '--beside': `${beside}px` } as React.CSSProperties} className="absolute right-[var(--beside)] top-3 max-md:right-3 max-md:top-[calc(env(safe-area-inset-top)+120px)] z-10 inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium shadow hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] [@media(pointer:coarse)]:min-h-11"><FolderOpen size={14} aria-hidden />{y('Papers')}{pinned.length > 0 && <span className="tabular-nums text-[var(--text-dim)]">{fmtInt(pinned.length)}</span>}</button>}
      <ViewportPanel id="papers" open={open && !placing} onClose={() => set({ open: false })} label={y('Papers')} mobile="sheet" peek widthPx={340} anchor="top">{open && <Suspense fallback={null}><Panel main={main} pinned={pinned} turned={!key} say={say} onSee={setSeen} onClose={() => set({ open: false })} /></Suspense>}</ViewportPanel>
      {placing && <Placing name={placing.names} pick={pick} middle={middle} onPlace={place} canvas={() => api()?.splatHost()?.canvas ?? null} onCancel={() => set({ placing: null })} />}
      {seen && <Suspense fallback={null}><Opened main={main} x={pinned.find((p) => p.s.id === seen.s.id) ?? seen} list={pinned} onOpen={setSeen} onClose={() => setSeen(null)} /></Suspense>}
    </div>
  )
}
