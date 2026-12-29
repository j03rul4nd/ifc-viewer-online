// Covers, quick look and the full viewers of the Files section. A cover is
// drawn once from the file's own bytes and cached (lib/workspace/cde/preview);
// clicking a file opens quick look, and "Open" goes to the viewer for its type:
// the IFC viewer (embedded, the bytes handed over by postMessage — nothing is
// uploaded), the browser's PDF reader, an image viewer or a sheet table.

import { Fragment, Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { RefreshCw, Box, FileText, Ruler, Image, FileArchive, File as FileIcon, Sheet, X, ExternalLink, Download, ChevronLeft, ChevronRight, ScanLine, MapPin, Mountain, Boxes, Globe, type LucideIcon } from 'lucide-react'
import { Dialog, Primary, Quiet } from '../ui'
import { page } from '../page'
import { useRoundOn } from './round/on'
import { useTx, wsLocale, type Tx } from '../i18n'
import { personOf } from '../work/roster'
import { fmtBytes, type CdeFile, type FileType } from '../../../lib/workspace/cde/model'
import type { CdeStore } from '../../../lib/workspace/cde/store'
import { COVER_VERSION, makeCover, openWith, pdfPage, sheetRows, zipList, ifcFacts, geoCover, serviceCover, renderCover, type Cover, type IfcFactsCover } from '../../../lib/workspace/cde/preview'
import LiveCover from '../../covers/Cover'
import { coverFromOpen } from '../../../lib/covers/opened'
import { createRenderQueue, renderPlan, type RenderQueue } from '../../../lib/workspace/cde/render-queue'
import type { GeoFacts } from '../../../lib/workspace/cde/geo-files'

const CompareFileButton = page(() => import('./round/ask/CompareWith').then((m) => ({ default: m.CompareFileButton })), true)

export const TYPE_ICON: Record<FileType, LucideIcon> = {
  ifc: Box, sheet: Sheet, pdf: FileText, drawing: Ruler, image: Image, doc: FileText, archive: FileArchive,
  pointcloud: ScanLine, vector: MapPin, raster: Mountain, tiles: Boxes, service: Globe, other: FileIcon,
}

const nf = (n: number, digits = 0) => new Intl.NumberFormat(wsLocale(), { maximumFractionDigits: digits }).format(n)
/** "12.3 M" style for big point counts. */
const compact = (n: number) => new Intl.NumberFormat(wsLocale(), { notation: 'compact', maximumFractionDigits: 1 }).format(n)
/** Extent in the file's units: degrees keep 5 decimals, metres 1. */
function extentText(e: NonNullable<GeoFacts['extent']>): string {
  const deg = Math.abs(e[0]) <= 180 && Math.abs(e[3]) <= 180 && Math.abs(e[1]) <= 90 && Math.abs(e[4]) <= 90
  const d = deg ? 5 : 1
  return `${nf(e[0], d)}, ${nf(e[1], d)} → ${nf(e[3], d)}, ${nf(e[4], d)}`
}

/** One-line summary of geo facts (cover and picker). */
export function geoSummary(tx: Tx, g: GeoFacts): string {
  const parts = [g.format]
  if (g.points != null) parts.push(tx('{{count}} points', { count: compact(g.points) }) + (g.estimate ? ' ≈' : ''))
  if (g.features != null) parts.push(tx('{{count}} features', { count: g.features < 1000 ? g.features : nf(g.features) }) + (g.estimate ? ' ≈' : ''))
  if (g.pixels) parts.push(`${nf(g.pixels[0])} × ${nf(g.pixels[1])} px`)
  if (g.layers?.length) parts.push(tx('{{count}} layers', { count: g.layers.length }))
  return parts.join(' · ')
}

/** Element names counted in an IFC cover (keys from lib/workspace/cde/preview). */
function factLabel(tx: Tx, k: string): string {
  switch (k) {
    case 'Walls': return tx('Walls'); case 'Slabs': return tx('Slabs'); case 'Doors': return tx('Doors'); case 'Windows': return tx('Windows')
    case 'Columns': return tx('Columns'); case 'Beams': return tx('Beams'); case 'Spaces': return tx('Spaces'); case 'Storeys': return tx('Levels in the file')
    case 'Stairs': return tx('Stairs'); case 'Roofs': return tx('Roofs'); case 'Pipes': return tx('Pipes'); case 'Ducts': return tx('Ducts')
    case 'Terminals': return tx('Terminals'); case 'Furniture': return tx('Furniture'); case 'Alignments': return tx('Alignments')
    case 'Roads': return tx('Roads'); case 'Bridges': return tx('Bridges'); default: return k
  }
}

// Covers are drawn two at a time: a folder of fifty PDFs must not freeze the page.
let running = 0
const waiting: Array<() => void> = []
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((r) => waiting.push(r))
  running++
  try { return await fn() } finally { running--; waiting.shift()?.() }
}

// ── 3D render covers (D-930) ─────────────────────────────────────────────────
// A model's facts cover shows at once; a render of the model (and a short orbit
// clip) replaces it once the hidden viewer has drawn it, one file at a time.

const jobs = new Map<string, { store: CdeStore; f: CdeFile }>()
let queue: RenderQueue | null = null
function renderQueue(): RenderQueue {
  queue ??= createRenderQueue(async (id, plan) => {
    const job = jobs.get(id)
    const blob = job && await job.store.getBlob(id)
    if (!job || !blob) return null
    const { renderInFrame } = await import('../../../lib/workspace/cde/render-frame')
    return renderInFrame(blob, job.f.name, plan)
  }, undefined, whenVisible)
  return queue
}

/** Resolves once the tab is visible: a background tab renders black frames, so jobs wait. */
function whenVisible(): Promise<void> {
  if (typeof document === 'undefined' || document.visibilityState === 'visible') return Promise.resolve()
  return new Promise((res) => {
    const on = () => { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', on); res() } }
    document.addEventListener('visibilitychange', on)
  })
}
const coverListeners = new Map<string, Set<(c: Cover) => void>>()
function publishCover(id: string, c: Cover) { coverListeners.get(id)?.forEach((fn) => fn(c)) }

const idle = (fn: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 500))

/** Queues a render of a model's cover (skipped for big files); the result is cached and published. */
export function requestRender(store: CdeStore, f: CdeFile, facts: IfcFactsCover, force = false, retried = false): void {
  if (!force && facts.renderFailed) return
  const plan = renderPlan(f, (navigator as Navigator & { deviceMemory?: number }).deviceMemory)
  if (plan === 'none' || jobs.has(f.id)) return
  jobs.set(f.id, { store, f })
  idle(() => {
    void renderQueue().enqueue(f.id, plan).then(async (r) => {
      jobs.delete(f.id)
      // One more try (after the tab is visible again) before giving up.
      if (!r && !retried) { requestRender(store, f, facts, true, true); return }
      const c: Cover = r ? renderCover(facts, r.image, r.clip) : { ...facts, renderFailed: true }
      await store.putCover(f.id, COVER_VERSION, c)
      publishCover(f.id, c)
    })
  })
}

/** A cover is being drawn, or waits for its turn. */
export const drawing = (): boolean => jobs.size > 0

/** True while a file's render is queued or running. */
export function useRendering(id: string): boolean {
  return useSyncExternalStore((cb) => renderQueue().subscribe(cb), () => renderQueue().pending(id) || jobs.has(id), () => false)
}

const factsOf = (c: Cover | null): IfcFactsCover | null => (c?.kind === 'facts' ? c : c?.kind === 'render' ? c.facts : null)

export function useCover(store: CdeStore, f: CdeFile, /** Another one shows it. */ off = false): Cover | null {
  const [cover, setCover] = useState<Cover | null>(null)
  useEffect(() => {
    if (off) return
    let live = true
    const set = (c: Cover) => { if (live) setCover(c) }
    let subs = coverListeners.get(f.id)
    if (!subs) coverListeners.set(f.id, subs = new Set())
    subs.add(set)
    const done = (c: Cover) => { set(c); if (c.kind === 'facts') requestRender(store, f, c) }
    void (async () => {
      const hit = await store.getCover(f.id)
      if (hit && hit.v === COVER_VERSION) { done(hit.cover); return }
      if (f.service) {
        const c = await slot(() => serviceCover(f))
        await store.putCover(f.id, COVER_VERSION, c)
        set(c)
        return
      }
      const blob = await store.getBlob(f.id)
      if (!blob) { set({ kind: 'none' }); return }
      const c = await slot(() => makeCover(f, blob))
      await store.putCover(f.id, COVER_VERSION, c)
      done(c)
    })()
    return () => { live = false; subs.delete(set) }
  // A rename that changes the type redraws it; anything else keeps the cover.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, f.id, f.type, off])
  return cover
}

/** An object URL for a blob, revoked when it changes or the component goes. */
function useBlobUrl(b: Blob | undefined): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!b) { setUrl(undefined); return }
    const u = URL.createObjectURL(b)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [b])
  return url
}

const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }

/** A render cover: the still, and on hover (desktop, motion allowed) the orbit clip. */
function RenderTile({ cover, className, autoPlay }: { cover: Extract<Cover, { kind: 'render' }>; className: string; autoPlay?: boolean }) {
  const img = useBlobUrl(cover.image)
  const [hover, setHover] = useState(false)
  const play = !!cover.clip && !reducedMotion() && (autoPlay || hover)
  const clip = useBlobUrl(play ? cover.clip : undefined)
  return (
    <div className={className} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} data-testid="cde-render-cover">
      {clip ? <video src={clip} poster={img} autoPlay muted loop playsInline className="w-full h-full object-cover" data-testid="cde-render-clip" />
        : img ? <img src={img} alt="" className="w-full h-full object-cover" /> : null}
    </div>
  )
}

/** The cover inside a fixed box: grid cards (`lg`) and list rows (`sm`). */
export function CoverView({ cover, f, size, rendering }: { cover: Cover | null; f: CdeFile; size: 'sm' | 'lg'; rendering?: boolean }) {
  const tx = useTx()
  const I = TYPE_ICON[f.type]
  const box = size === 'lg' ? 'w-full h-[110px]' : 'w-[40px] h-[30px]'
  const frame = `${box} rounded-[6px] overflow-hidden bg-[var(--surface-2)] border border-[var(--border-subtle)] shrink-0 grid place-items-center`
  if (!cover) return <div className={`${frame} animate-pulse`} aria-hidden />
  if (cover.kind === 'render') return <RenderTile cover={cover} className={frame} />
  if (cover.kind === 'image') return <div className={frame}><img src={cover.src} alt="" className="w-full h-full object-cover object-top" /></div>
  if (size === 'sm') return <div className={frame}><I size={15} className="text-[var(--text-dim)]" aria-hidden /></div>
  if (cover.kind === 'rows') {
    return (
      <div className={`${frame} !place-items-stretch`}>
        <table className="text-[8.5px] leading-[1.35] text-[var(--text-dim)] table-fixed w-full">
          <tbody>{cover.rows.slice(0, 6).map((r, i) => <tr key={i} className={i === 0 ? 'font-semibold text-[var(--text)]' : ''}>{r.slice(0, 4).map((c, j) => <td key={j} className="px-1 truncate border-b border-[var(--border-subtle)]">{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    )
  }
  if (cover.kind === 'list') {
    return (
      <div className={`${frame} !place-items-stretch text-left p-1.5 text-[9px] leading-[1.4] text-[var(--text-dim)]`}>
        <div>
          {cover.items.slice(0, 6).map((it) => <div key={it.path} className="truncate">{it.path}</div>)}
          {cover.total > 6 && <div className="text-[var(--text-faint)]">{tx('+{{count}} more', { count: cover.total - 6 })}</div>}
        </div>
      </div>
    )
  }
  if (cover.kind === 'geo') {
    return (
      <div className={`${frame} !place-items-stretch text-left p-1.5 text-[9.5px] leading-[1.4]`}>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="inline-flex items-center gap-1 font-semibold"><I size={11} className="text-[var(--accent-text)]" aria-hidden />{cover.format}</span>
          {cover.title && <span className="truncate text-[var(--text-dim)]">{cover.title}</span>}
          {cover.points != null && <span className="text-[var(--text-faint)] tabular-nums">{tx('{{count}} points', { count: compact(cover.points) })}{cover.estimate ? ' ≈' : ''}</span>}
          {cover.features != null && <span className="text-[var(--text-faint)] tabular-nums">{tx('{{count}} features', { count: nf(cover.features) })}{cover.estimate ? ' ≈' : ''}</span>}
          {cover.pixels && <span className="text-[var(--text-faint)] tabular-nums">{nf(cover.pixels[0])} × {nf(cover.pixels[1])} px</span>}
          {cover.layers?.slice(0, 2).map((l) => <span key={l} className="truncate text-[var(--text-faint)]">{l}</span>)}
          {cover.crs && <span className="text-[var(--text-faint)]">{cover.crs}</span>}
        </div>
      </div>
    )
  }
  if (cover.kind === 'facts') {
    return (
      <div className={`${frame} !place-items-stretch text-left p-1.5 text-[9.5px] leading-[1.4]`}>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="inline-flex items-center gap-1 font-semibold"><Box size={11} className="text-[var(--accent-text)]" aria-hidden />{cover.schema ?? 'IFC'}</span>
          {cover.project && <span className="truncate text-[var(--text-dim)]">{cover.project}</span>}
          {cover.counts.slice(0, 3).map(([k, n]) => <span key={k} className="text-[var(--text-faint)] tabular-nums">{factLabel(tx, k)} · {n}</span>)}
          {rendering && <span className="text-[var(--text-faint)] animate-pulse" data-testid="cde-rendering">{tx('Generating preview…')}</span>}
        </div>
      </div>
    )
  }
  return <div className={frame}><I size={size === 'lg' ? 34 : 15} className="text-[var(--text-dim)]" aria-hidden /></div>
}

export function FileCover(p: { store: CdeStore; f: CdeFile; size: 'sm' | 'lg' }) {
  const { store, f, size } = p
  // With the round, a model is seen as in the rest of the workspace. What cannot be drawn so, as before.
  if (useRoundOn() && openWith(f) === 'ifc') return <LiveCover of={{ kind: 'file', store, file: f }} size={size === 'lg' ? 'md' : 'sm'} lines={['IFC', fmtBytes(f.size, wsLocale())]} otherwise={<PlainCover {...p} />} />
  return <PlainCover {...p} />
}
function PlainCover({ store, f, size }: { store: CdeStore; f: CdeFile; size: 'sm' | 'lg' }) {
  return <CoverView cover={useCover(store, f)} f={f} size={size} rendering={useRendering(f.id)} />
}

// ── Quick look ───────────────────────────────────────────────────────────────

type Big =
  | { kind: 'image'; src: string } | { kind: 'pdf'; src: string; pages: number }
  | { kind: 'rows'; rows: string[][]; sheet?: string } | { kind: 'list'; items: Array<{ path: string; size: number }>; total: number }
  | { kind: 'facts'; facts: ReturnType<typeof ifcFacts> } | { kind: 'geo'; facts: GeoFacts } | { kind: 'none' } | { kind: 'empty' }

function useBig(store: CdeStore, f: CdeFile, page: number): Big | null {
  const [big, setBig] = useState<Big | null>(null)
  useEffect(() => {
    let live = true, url: string | null = null
    setBig(null)
    void (async () => {
      if (f.service) {
        const c = await serviceCover(f)
        if (live) setBig(c.kind === 'geo' ? { kind: 'geo', facts: c } : { kind: 'none' })
        return
      }
      const blob = await store.getBlob(f.id)
      if (!blob) { if (live) setBig({ kind: 'empty' }); return }
      if (['pointcloud', 'vector', 'raster', 'tiles'].includes(f.type)) {
        const c = await geoCover(f, blob)
        if (live) setBig(c.kind === 'geo' ? { kind: 'geo', facts: c } : { kind: 'none' })
        return
      }
      try {
        let out: Big
        switch (openWith(f)) {
          case 'image': url = URL.createObjectURL(/\.svg$/i.test(f.name) && !blob.type ? new Blob([blob], { type: 'image/svg+xml' }) : blob); out = { kind: 'image', src: url }; break
          case 'pdf': { const r = await pdfPage(blob, page, 900); out = { kind: 'pdf', src: r.canvas.toDataURL('image/webp', 0.85), pages: r.pages }; break }
          case 'sheet': out = { kind: 'rows', ...(await sheetRows(blob, f.name, 20, 10)) }; break
          case 'zip': { const l = await zipList(blob, 200); out = { kind: 'list', items: l.items, total: l.total }; break }
          case 'ifc': out = { kind: 'facts', facts: ifcFacts(await blob.slice(0, 24 * 1024 * 1024).text()) }; break
          default: out = { kind: 'none' }
        }
        if (live) setBig(out)
      } catch { if (live) setBig({ kind: 'none' }) }
    })()
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [store, f, page])
  return big
}

export function QuickLook({ store, f, onClose, onOpen, onDownload, onUnzip, old }: {
  /** That there is a newer one, above everything. */ old?: ReactNode; store: CdeStore; f: CdeFile; onClose: () => void; onOpen: () => void; onDownload: () => void; onUnzip: () => void
}) {
  const tx = useTx()
  const [page, setPage] = useState(1)
  const big = useBig(store, f, page)
  const how = openWith(f), own = useRoundOn() && how === 'ifc'
  const cover = useCover(store, f, own)
  const rendering = useRendering(f.id)
  const facts = factsOf(cover)
  const a = f.assignment
  return (
    <Dialog title={f.name} onClose={onClose} size="lg"
      footer={<>
        {f.service ? <a href={f.service.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--accent-text)] hover:underline"><ExternalLink size={14} aria-hidden /> {tx('Open the link')}</a>
          : <Quiet onClick={onDownload}><Download size={14} aria-hidden /> {tx('Download')}</Quiet>}
        {big?.kind !== 'empty' && how === 'zip' && <Primary onClick={onUnzip}><FileArchive size={14} aria-hidden /> {tx('Unpack here')}</Primary>}
        {how === 'ifc' && facts && big?.kind !== 'empty' && <Quiet onClick={() => requestRender(store, f, facts, true)} disabled={rendering}><RefreshCw size={14} aria-hidden /> {rendering ? tx('Generating preview…') : tx('Regenerate preview')}</Quiet>}
        {big?.kind !== 'empty' && how !== 'zip' && how !== 'download' && <Primary onClick={onOpen}><ExternalLink size={14} aria-hidden /> {how === 'ifc' ? tx('Open in 3D') : tx('Open')}</Primary>}
      </>}>
      <div className="space-y-3" data-testid="cde-quicklook">
        {old}
        <p className="text-[12px] text-[var(--text-faint)] break-all">
          {f.service ? `${f.service.kind.toUpperCase()} · ${f.service.url}` : fmtBytes(f.size, wsLocale())} · {tx('Added by {{name}} on {{date}}', { name: personOf(f.addedBy, f.added).name, date: new Date(f.added).toLocaleDateString(wsLocale()) })}
        </p>
        {a && <p className="text-[12.5px] rounded-[8px] bg-[var(--surface-2)] px-3 py-2">{tx('Assigned to {{name}}', { name: personOf(a.to).name })}{a.comment && <span className="block italic text-[var(--text-dim)]">“{a.comment}”</span>}</p>}
        {own && big?.kind !== 'empty' && <div data-cover-card data-plays><LiveCover of={{ kind: 'file', store, file: f }} size="lg" turns otherwise={null} /></div>}
        <div className="min-h-[200px] grid place-items-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] overflow-hidden">
          {!big ? <span className="text-[12.5px] text-[var(--text-faint)] animate-pulse">{tx('Preparing preview…')}</span>
            : big.kind === 'empty' ? <span className="text-[12.5px] text-[var(--text-faint)] p-6 text-center">{tx('This sample file has no contents on this device.')}</span>
            : big.kind === 'image' ? <img src={big.src} alt={f.name} className="max-w-full max-h-[55dvh] object-contain" />
            : big.kind === 'pdf' ? (
              <div className="w-full">
                <img src={big.src} alt={tx('Page {{page}} of {{pages}}', { page, pages: big.pages })} className="w-full max-h-[55dvh] object-contain bg-[var(--surface)]" />
                {big.pages > 1 && (
                  <div className="flex items-center justify-center gap-2 py-2 text-[12px]">
                    <button aria-label={tx('Previous page')} disabled={page <= 1} onClick={() => setPage(page - 1)} className="grid place-items-center w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-40"><ChevronLeft size={16} aria-hidden /></button>
                    <span className="tabular-nums">{tx('Page {{page}} of {{pages}}', { page, pages: big.pages })}</span>
                    <button aria-label={tx('Next page')} disabled={page >= big.pages} onClick={() => setPage(page + 1)} className="grid place-items-center w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-40"><ChevronRight size={16} aria-hidden /></button>
                  </div>
                )}
              </div>
            )
            : big.kind === 'rows' ? <SheetTable rows={big.rows} sheet={big.sheet} />
            : big.kind === 'list' ? (
              <ul className="w-full max-h-[50dvh] overflow-auto text-[12.5px] divide-y divide-[var(--border-subtle)]">
                {big.items.map((it) => <li key={it.path} className="flex gap-3 px-3 py-1.5"><span className="flex-1 truncate">{it.path}</span><span className="tabular-nums text-[var(--text-faint)]">{fmtBytes(it.size, wsLocale())}</span></li>)}
                {big.total > big.items.length && <li className="px-3 py-1.5 text-[var(--text-faint)]">{tx('+{{count}} more', { count: big.total - big.items.length })}</li>}
              </ul>
            )
            : big.kind === 'facts' && cover?.kind === 'render' ? (
              <div className="w-full">
                <RenderTile cover={cover} autoPlay className="w-full aspect-[16/10] bg-[var(--surface)]" />
                <IfcFacts facts={big.facts} />
              </div>
            )
            : big.kind === 'facts' ? <div className="w-full">{rendering && <p className="px-4 pt-3 text-[12px] text-[var(--text-faint)] animate-pulse" data-testid="cde-rendering">{tx('Generating preview…')}</p>}<IfcFacts facts={big.facts} /></div>
            : big.kind === 'geo' ? <GeoFactsList facts={big.facts} />
            : <span className="text-[12.5px] text-[var(--text-faint)] p-6 text-center">{tx('No preview for this type. Download it to open it in its own app.')}</span>}
        </div>
      </div>
    </Dialog>
  )
}

function IfcFacts({ facts }: { facts: ReturnType<typeof ifcFacts> }) {
  const tx = useTx()
  return (
    <dl className="w-full grid grid-cols-2 gap-x-4 gap-y-1.5 p-4 text-[12.5px]">
      <dt className="text-[var(--text-faint)]">{tx('IFC version')}</dt><dd className="font-medium">{facts.schema ?? '—'}</dd>
      {facts.project && <><dt className="text-[var(--text-faint)]">{tx('Project')}</dt><dd className="font-medium truncate">{facts.project}</dd></>}
      {facts.app && <><dt className="text-[var(--text-faint)]">{tx('Authoring app')}</dt><dd className="truncate">{facts.app}</dd></>}
      <dt className="text-[var(--text-faint)]">{tx('Lines of data in the file')}</dt><dd className="tabular-nums">{new Intl.NumberFormat(wsLocale()).format(facts.entities)}</dd>
      {facts.counts.map(([k, n]) => <Fragment key={k}><dt className="text-[var(--text-faint)]">{factLabel(tx, k)}</dt><dd className="tabular-nums">{n}</dd></Fragment>)}
    </dl>
  )
}

function GeoFactsList({ facts }: { facts: GeoFacts }) {
  const tx = useTx()
  return (
    <dl className="w-full grid grid-cols-2 gap-x-4 gap-y-1.5 p-4 text-[12.5px]" data-testid="cde-geo-facts">
      <dt className="text-[var(--text-faint)]">{tx('Format')}</dt><dd className="font-medium">{facts.format}</dd>
      {facts.title && <><dt className="text-[var(--text-faint)]">{tx('Title')}</dt><dd className="truncate">{facts.title}</dd></>}
      {facts.points != null && <><dt className="text-[var(--text-faint)]">{tx('Points')}</dt><dd className="tabular-nums">{nf(facts.points)}{facts.estimate ? ` (${tx('estimated')})` : ''}</dd></>}
      {facts.features != null && <><dt className="text-[var(--text-faint)]">{tx('Features')}</dt><dd className="tabular-nums">{nf(facts.features)}{facts.estimate ? ` (${tx('estimated')})` : ''}</dd></>}
      {facts.pixels && <><dt className="text-[var(--text-faint)]">{tx('Pixels')}</dt><dd className="tabular-nums">{nf(facts.pixels[0])} × {nf(facts.pixels[1])}</dd></>}
      {facts.crs && <><dt className="text-[var(--text-faint)]">{tx('Coordinate system')}</dt><dd>{facts.crs}</dd></>}
      {facts.extent && <><dt className="text-[var(--text-faint)]">{tx('Extent')}</dt><dd className="tabular-nums text-[12px]">{extentText(facts.extent)}</dd></>}
      {facts.extent && (facts.extent[2] || facts.extent[5]) ? <><dt className="text-[var(--text-faint)]">{tx('Height range')}</dt><dd className="tabular-nums">{nf(facts.extent[2], 1)} → {nf(facts.extent[5], 1)}</dd></> : null}
      {facts.layers?.length ? <><dt className="text-[var(--text-faint)]">{tx('Layers')}</dt><dd className="text-[12px]">{facts.layers.join(', ')}</dd></> : null}
    </dl>
  )
}

function SheetTable({ rows, sheet, full }: { rows: string[][]; sheet?: string; full?: boolean }) {
  const tx = useTx()
  if (!rows.length) return <span className="text-[12.5px] text-[var(--text-faint)] p-6">{tx('This sheet is empty.')}</span>
  return (
    <div className={`w-full overflow-auto ${full ? 'h-full' : 'max-h-[50dvh]'}`}>
      {sheet && <p className="px-3 pt-2 text-[12px] text-[var(--text-faint)]">{tx('Sheet: {{name}}', { name: sheet })}</p>}
      <table className="text-[12px] border-collapse min-w-full">
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={i === 0 ? 'font-semibold bg-[var(--surface)] sticky top-0' : ''}>
              <td className="px-2 py-1 text-[var(--text-faint)] tabular-nums border border-[var(--border-subtle)]">{i + 1}</td>
              {r.map((c, j) => <td key={j} className="px-2 py-1 border border-[var(--border-subtle)] whitespace-nowrap max-w-[260px] truncate">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Full viewers ─────────────────────────────────────────────────────────────

export function FullViewer({ store, f, profile, onClose, old }: { /** That there is a newer one, over the model. */ old?: ReactNode; store: CdeStore; f: CdeFile; /** Rules of its project, so the score is the same one. */ profile?: string; onClose: () => void }) {
  const tx = useTx()
  const how = openWith(f), round = useRoundOn()
  const [src, setSrc] = useState<string | null>(null)
  const [rows, setRows] = useState<{ rows: string[][]; sheet?: string } | null>(null)
  const [error, setError] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null), photo = useRoundOn() && how === 'ifc'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  useEffect(() => {
    let live = true, url: string | null = null
    void (async () => {
      const blob = await store.getBlob(f.id)
      if (!blob) { if (live) setError(true); return }
      if (how === 'sheet') { try { const r = await sheetRows(blob, f.name, 1000, 40); if (live) setRows(r) } catch { if (live) setError(true) } return }
      if (how === 'pdf' || how === 'image') {
        url = URL.createObjectURL(how === 'pdf' ? new Blob([blob], { type: 'application/pdf' }) : /\.svg$/i.test(f.name) && !blob.type ? new Blob([blob], { type: 'image/svg+xml' }) : blob)
        if (live) setSrc(url)
      }
    })()
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [store, f, how])

  // IFC: the viewer runs embedded; once it says it is ready it gets the bytes.
  useEffect(() => {
    if (how !== 'ifc') return
    let sent = false
    const onMsg = async (e: MessageEvent) => {
      const d = e.data as { source?: string; type?: string; requestId?: string } | null
      // Too big to be opened for a cover alone: now that a person has it open, its picture is taken.
      if (photo && e.source === frame.current?.contentWindow && e.origin === location.origin && d?.source === 'ifc-validator' && d.type === 'model-loaded') coverFromOpen(frame.current?.contentWindow, f)
      if (sent || e.source !== frame.current?.contentWindow || e.origin !== location.origin || d?.source !== 'ifc-validator' || d.type !== 'ready') return
      sent = true
      const blob = await store.getBlob(f.id)
      if (!blob) { setError(true); return }
      const bytes = await blob.arrayBuffer()
      frame.current?.contentWindow?.postMessage({ type: 'ifcviewer:load-bytes', name: f.name, bytes }, location.origin, [bytes])
    }
    addEventListener('message', onMsg)
    return () => removeEventListener('message', onMsg)
  }, [how, store, f, photo])

  const base = import.meta.env.BASE_URL ?? '/'
  return (
    <div role="dialog" aria-modal="true" aria-label={f.name} className="fixed inset-0 !m-0 z-50 flex flex-col bg-[var(--bg)] text-[var(--text)]" data-testid="cde-viewer">
      <div className="flex items-center gap-3 h-[48px] px-4 border-b border-[var(--border)]">
        <span className="flex-1 truncate font-medium text-[14px]">{f.name}</span>
        {round && how === 'ifc' && <Suspense fallback={null}><CompareFileButton f={f} /></Suspense>}
        <button onClick={onClose} aria-label={tx('Close')} className="w-10 h-10 sm:w-8 sm:h-8 grid place-items-center rounded-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] hover:bg-[var(--surface-2)]"><X size={16} aria-hidden /></button>
      </div>
      {old && <div className="empty:hidden px-3 py-2">{old}</div>}
      <div className="flex-1 min-h-0 grid place-items-center">
        {error ? <span className="text-[13px] text-[var(--text-faint)]">{tx('This file could not be opened.')}</span>
          : how === 'ifc' ? <iframe ref={frame} title={f.name} src={`${base}?embed=1&tree=1&expect=1&lang=${encodeURIComponent(wsLocale())}${profile ? `&profile=${encodeURIComponent(profile)}` : ''}`} className="w-full h-full border-0" />
          : how === 'pdf' && src ? <iframe title={f.name} src={src} className="w-full h-full border-0" />
          : how === 'image' && src ? <img src={src} alt={f.name} className="max-w-full max-h-full object-contain" />
          : how === 'sheet' && rows ? <div className="w-full h-full"><SheetTable rows={rows.rows} sheet={rows.sheet} full /></div>
          : <span className="text-[13px] text-[var(--text-faint)] animate-pulse">{tx('Preparing preview…')}</span>}
      </div>
    </div>
  )
}
