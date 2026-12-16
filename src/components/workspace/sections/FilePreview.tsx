// Covers, quick look and the full viewers of the Files section. A cover is
// drawn once from the file's own bytes and cached (lib/workspace/cde/preview);
// clicking a file opens quick look, and "Open" goes to the viewer for its type:
// the IFC viewer (embedded, the bytes handed over by postMessage — nothing is
// uploaded), the browser's PDF reader, an image viewer or a sheet table.

import { Fragment, useEffect, useRef, useState } from 'react'
import { Box, FileText, Ruler, Image, FileArchive, File as FileIcon, Sheet, X, ExternalLink, Download, ChevronLeft, ChevronRight, ScanLine, MapPin, Mountain, Boxes, Globe, type LucideIcon } from 'lucide-react'
import { Dialog, Primary, Quiet } from '../ui'
import { useTx, wsLocale, type Tx } from '../i18n'
import { member } from './team/sample'
import { fmtBytes, type CdeFile, type FileType } from '../../../lib/workspace/cde/model'
import type { CdeStore } from '../../../lib/workspace/cde/store'
import { COVER_VERSION, makeCover, openWith, pdfPage, sheetRows, zipList, ifcFacts, geoCover, serviceCover, type Cover } from '../../../lib/workspace/cde/preview'
import type { GeoFacts } from '../../../lib/workspace/cde/geo-files'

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
    case 'Columns': return tx('Columns'); case 'Beams': return tx('Beams'); case 'Spaces': return tx('Spaces'); case 'Storeys': return tx('Storeys')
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

export function useCover(store: CdeStore, f: CdeFile): Cover | null {
  const [cover, setCover] = useState<Cover | null>(null)
  useEffect(() => {
    let live = true
    void (async () => {
      const hit = await store.getCover(f.id)
      if (hit && hit.v === COVER_VERSION) { if (live) setCover(hit.cover); return }
      if (f.service) {
        const c = await slot(() => serviceCover(f))
        await store.putCover(f.id, COVER_VERSION, c)
        if (live) setCover(c)
        return
      }
      const blob = await store.getBlob(f.id)
      if (!blob) { if (live) setCover({ kind: 'none' }); return }
      const c = await slot(() => makeCover(f, blob))
      await store.putCover(f.id, COVER_VERSION, c)
      if (live) setCover(c)
    })()
    return () => { live = false }
  // A rename that changes the type redraws it; anything else keeps the cover.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, f.id, f.type])
  return cover
}

/** The cover inside a fixed box: grid cards (`lg`) and list rows (`sm`). */
export function CoverView({ cover, f, size }: { cover: Cover | null; f: CdeFile; size: 'sm' | 'lg' }) {
  const tx = useTx()
  const I = TYPE_ICON[f.type]
  const box = size === 'lg' ? 'w-full h-[110px]' : 'w-[40px] h-[30px]'
  const frame = `${box} rounded-[6px] overflow-hidden bg-[var(--surface-2)] border border-[var(--border-subtle)] shrink-0 grid place-items-center`
  if (!cover) return <div className={`${frame} animate-pulse`} aria-hidden />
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
          <span className="inline-flex items-center gap-1 font-semibold"><I size={11} className="text-[var(--accent)]" aria-hidden />{cover.format}</span>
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
          <span className="inline-flex items-center gap-1 font-semibold"><Box size={11} className="text-[var(--accent)]" aria-hidden />{cover.schema ?? 'IFC'}</span>
          {cover.project && <span className="truncate text-[var(--text-dim)]">{cover.project}</span>}
          {cover.counts.slice(0, 3).map(([k, n]) => <span key={k} className="text-[var(--text-faint)] tabular-nums">{factLabel(tx, k)} · {n}</span>)}
        </div>
      </div>
    )
  }
  return <div className={frame}><I size={size === 'lg' ? 34 : 15} className="text-[var(--text-dim)]" aria-hidden /></div>
}

export function FileCover({ store, f, size }: { store: CdeStore; f: CdeFile; size: 'sm' | 'lg' }) {
  return <CoverView cover={useCover(store, f)} f={f} size={size} />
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

export function QuickLook({ store, f, onClose, onOpen, onDownload, onUnzip }: {
  store: CdeStore; f: CdeFile; onClose: () => void; onOpen: () => void; onDownload: () => void; onUnzip: () => void
}) {
  const tx = useTx()
  const [page, setPage] = useState(1)
  const big = useBig(store, f, page)
  const how = openWith(f)
  const a = f.assignment
  return (
    <Dialog title={f.name} onClose={onClose} size="lg"
      footer={<>
        {f.service ? <a href={f.service.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--accent)] hover:underline"><ExternalLink size={14} aria-hidden /> {tx('Open the link')}</a>
          : <Quiet onClick={onDownload}><Download size={14} aria-hidden /> {tx('Download')}</Quiet>}
        {big?.kind !== 'empty' && how === 'zip' && <Primary onClick={onUnzip}><FileArchive size={14} aria-hidden /> {tx('Unpack here')}</Primary>}
        {big?.kind !== 'empty' && how !== 'zip' && how !== 'download' && <Primary onClick={onOpen}><ExternalLink size={14} aria-hidden /> {tx('Open')}</Primary>}
      </>}>
      <div className="space-y-3" data-testid="cde-quicklook">
        <p className="text-[12px] text-[var(--text-faint)] break-all">
          {f.service ? `${f.service.kind.toUpperCase()} · ${f.service.url}` : fmtBytes(f.size, wsLocale())} · {tx('Added by {{name}} on {{date}}', { name: member(f.addedBy)?.name ?? f.addedBy, date: new Date(f.added).toLocaleDateString(wsLocale()) })}
        </p>
        {a && <p className="text-[12.5px] rounded-[8px] bg-[var(--surface-2)] px-3 py-2">{tx('Assigned to {{name}}', { name: member(a.to)?.name ?? a.to })}{a.comment && <span className="block italic text-[var(--text-dim)]">“{a.comment}”</span>}</p>}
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
            : big.kind === 'facts' ? <IfcFacts facts={big.facts} />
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
      <dt className="text-[var(--text-faint)]">{tx('Schema')}</dt><dd className="font-medium">{facts.schema ?? '—'}</dd>
      {facts.project && <><dt className="text-[var(--text-faint)]">{tx('Project')}</dt><dd className="font-medium truncate">{facts.project}</dd></>}
      {facts.app && <><dt className="text-[var(--text-faint)]">{tx('Authoring app')}</dt><dd className="truncate">{facts.app}</dd></>}
      <dt className="text-[var(--text-faint)]">{tx('Entities')}</dt><dd className="tabular-nums">{new Intl.NumberFormat(wsLocale()).format(facts.entities)}</dd>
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
      {facts.extent && <><dt className="text-[var(--text-faint)]">{tx('Extent')}</dt><dd className="tabular-nums text-[11.5px]">{extentText(facts.extent)}</dd></>}
      {facts.extent && (facts.extent[2] || facts.extent[5]) ? <><dt className="text-[var(--text-faint)]">{tx('Height range')}</dt><dd className="tabular-nums">{nf(facts.extent[2], 1)} → {nf(facts.extent[5], 1)}</dd></> : null}
      {facts.layers?.length ? <><dt className="text-[var(--text-faint)]">{tx('Layers')}</dt><dd className="text-[11.5px]">{facts.layers.join(', ')}</dd></> : null}
    </dl>
  )
}

function SheetTable({ rows, sheet, full }: { rows: string[][]; sheet?: string; full?: boolean }) {
  const tx = useTx()
  if (!rows.length) return <span className="text-[12.5px] text-[var(--text-faint)] p-6">{tx('This sheet is empty.')}</span>
  return (
    <div className={`w-full overflow-auto ${full ? 'h-full' : 'max-h-[50dvh]'}`}>
      {sheet && <p className="px-3 pt-2 text-[11.5px] text-[var(--text-faint)]">{tx('Sheet: {{name}}', { name: sheet })}</p>}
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

export function FullViewer({ store, f, onClose }: { store: CdeStore; f: CdeFile; onClose: () => void }) {
  const tx = useTx()
  const how = openWith(f)
  const [src, setSrc] = useState<string | null>(null)
  const [rows, setRows] = useState<{ rows: string[][]; sheet?: string } | null>(null)
  const [error, setError] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)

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
      const d = e.data as { source?: string; type?: string } | null
      if (sent || e.source !== frame.current?.contentWindow || e.origin !== location.origin || d?.source !== 'ifc-validator' || d.type !== 'ready') return
      sent = true
      const blob = await store.getBlob(f.id)
      if (!blob) { setError(true); return }
      const bytes = await blob.arrayBuffer()
      frame.current?.contentWindow?.postMessage({ type: 'ifcviewer:load-bytes', name: f.name, bytes }, location.origin, [bytes])
    }
    addEventListener('message', onMsg)
    return () => removeEventListener('message', onMsg)
  }, [how, store, f])

  const base = import.meta.env.BASE_URL ?? '/'
  return (
    <div role="dialog" aria-modal="true" aria-label={f.name} className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] text-[var(--text)]" data-testid="cde-viewer">
      <div className="flex items-center gap-3 h-[48px] px-4 border-b border-[var(--border)]">
        <span className="flex-1 truncate font-medium text-[14px]">{f.name}</span>
        <button onClick={onClose} aria-label={tx('Close')} className="w-10 h-10 sm:w-8 sm:h-8 grid place-items-center rounded-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] hover:bg-[var(--surface-2)]"><X size={16} aria-hidden /></button>
      </div>
      <div className="flex-1 min-h-0 grid place-items-center">
        {error ? <span className="text-[13px] text-[var(--text-faint)]">{tx('This file could not be opened.')}</span>
          : how === 'ifc' ? <iframe ref={frame} title={f.name} src={`${base}?embed=1`} className="w-full h-full border-0" />
          : how === 'pdf' && src ? <iframe title={f.name} src={src} className="w-full h-full border-0" />
          : how === 'image' && src ? <img src={src} alt={f.name} className="max-w-full max-h-full object-contain" />
          : how === 'sheet' && rows ? <div className="w-full h-full"><SheetTable rows={rows.rows} sheet={rows.sheet} full /></div>
          : <span className="text-[13px] text-[var(--text-faint)] animate-pulse">{tx('Preparing preview…')}</span>}
      </div>
    </div>
  )
}
