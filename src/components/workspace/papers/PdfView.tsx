// A PDF read whole: its pages in a strip, drawn when they come near and let go
// when they are far, so three hundred of them weigh as five. Zoomed, they are
// drawn again. The words are over the picture: they can be chosen and copied.

import { grows } from '../kit/grow'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist'
import { loadPdfJs } from '../../../lib/drawing/pdfjs'
import type { Proof } from '../../../lib/evidence/types'
import type { NoFace } from '../../../lib/workspace/papers/face'
import { plain } from '../../../lib/workspace/tables/leaf'
import { fileKept, openFile } from '../attach/open'
import { Quiet, Skeleton } from '../ui'
import { whyText } from './Face'
import { placesIn, type ViewProps } from './find'
import { useY } from './strings'

export interface PdfMark { page: number; box: readonly [number, number, number, number]; /** Pressed again, it goes there again. */ n: number }
const GAP = 14, MOST_PIXELS = 24e6
type Size = readonly [w: number, h: number]

/** The words of a page as one text, and where each piece of it begins: the same for counting and for marking. */
async function pageText(page: PDFPageProxy): Promise<{ text: string; starts: number[] }> {
  const { items } = await page.getTextContent(), starts: number[] = []; let text = ''
  for (const it of items) { if (!('str' in it)) continue; starts.push(text.length); text += it.str; if (it.hasEOL) text += ' ' }
  return { text, starts }
}

function Page({ doc, n, size, scale, turn, near, find, on, mark, name, paper }: { paper: string; doc: PDFDocumentProxy; n: number; size: Size; scale: number; turn: number; near: boolean; find: string; /** Which hit of this page is looked at. */ on: number | null; mark: PdfMark | null; name: string }) {
  const y = useY(), box = useRef<HTMLDivElement>(null), over = useRef<HTMLDivElement>(null), words = useRef<{ divs: HTMLElement[]; starts: number[]; text: string } | null>(null), [ready, setReady] = useState(0), [rects, setRects] = useState<Array<{ x: number; y: number; w: number; h: number; k: number }>>([])
  useEffect(() => {
    const host = box.current, text = over.current; if (!near || !host || !text) return
    let off = false, task: RenderTask | null = null, layer: { cancel: () => void } | null = null
    void (async () => {
      const page = await doc.getPage(n); if (off) return
      const rotation = (page.rotate + turn) % 360, one = page.getViewport({ scale: 1, rotation }), dpr = Math.min(window.devicePixelRatio || 1, 3), k = Math.min(scale * Math.max(dpr, 1.5), Math.sqrt(MOST_PIXELS / (one.width * one.height))), v = page.getViewport({ scale: k, rotation }), c = document.createElement('canvas')
      c.width = Math.floor(v.width); c.height = Math.floor(v.height); c.className = 'absolute inset-0 w-full h-full'
      task = page.render({ canvasContext: c.getContext('2d')!, viewport: v }); await task.promise; if (off) { c.width = 0; return }
      // The one before stays until this one is ready: zooming never shows an empty page.
      const old = host.querySelector('canvas'); if (old) { old.replaceWith(c); old.width = 0 } else host.prepend(c)
      const { TextLayer } = await loadPdfJs(), now = page.getViewport({ scale, rotation }), l = new TextLayer({ textContentSource: await page.getTextContent(), container: text, viewport: now }); if (off) return
      text.replaceChildren(); text.style.setProperty('--scale-factor', String(scale)); layer = l; await l.render(); if (off) return
      words.current = { divs: l.textDivs, ...await pageText(page) }; setReady((x) => x + 1)
    })().catch((e: unknown) => { if (!off && (e as { name?: string })?.name !== 'RenderingCancelledException') setReady((x) => x + 1) })
    return () => { off = true; task?.cancel(); layer?.cancel(); words.current = null }
  }, [doc, n, scale, turn, near])
  useEffect(() => { if (near) return; const c = box.current?.querySelector('canvas'); if (c) { c.width = 0; c.remove() } over.current?.replaceChildren(); setRects([]) }, [near])
  useLayoutEffect(() => {
    const w = words.current, host = box.current; if (!w || !host || !find.trim()) { setRects([]); return }
    const base = host.getBoundingClientRect(), out: typeof rects = [], q = find.trim().length
    const where = (i: number): [HTMLElement, number] | null => { let lo = 0; while (lo + 1 < w.starts.length && w.starts[lo + 1] <= i) lo++; const d = w.divs[lo]; return d ? [d, i - w.starts[lo]] : null }
    placesIn(w.text, find).forEach((i, k) => {
      const a = where(i), b = where(i + q - 1); if (!a?.[0].firstChild || !b?.[0].firstChild) return
      const r = document.createRange(), len = (d: HTMLElement): number => d.firstChild?.textContent?.length ?? 0
      try { r.setStart(a[0].firstChild, Math.min(a[1], len(a[0]))); r.setEnd(b[0].firstChild, Math.min(b[1] + 1, len(b[0]))) } catch { return }
      for (const x of r.getClientRects()) if (x.width > 0.5) out.push({ x: x.left - base.left, y: x.top - base.top, w: x.width, h: x.height, k })
    }); setRects(out)
  }, [find, ready])
  const from = mark?.page === n ? mark.box : null
  return (
    <div ref={box} {...grows(n === 1 && `paper|${paper}`)} data-page={n} role="img" aria-label={y('{{name}}, page {{n}}', { name, n })} className="pp-sheet relative mx-auto shadow-[0_0_0_1px_var(--hair)]" style={{ width: size[0] * scale, height: size[1] * scale }}>
      {rects.map((r, i) => <span key={i} aria-hidden data-on-hit={r.k === on || undefined} className={`absolute z-[1] ${r.k === on ? 'pp-hit-on' : 'pp-hit'}`} style={{ left: r.x, top: r.y, width: r.w, height: r.h }} />)}
      {from && turn === 0 && <span aria-hidden data-from className="pp-from absolute z-[1]" style={{ left: `${from[0] * 100}%`, top: `${from[1] * 100}%`, width: `${from[2] * 100}%`, height: `${from[3] * 100}%` }} />}
      <div ref={over} className="pp-text z-[2]" style={{ '--scale-factor': scale } as React.CSSProperties} />
    </div>
  )
}

export interface PdfTools { /** 0: as wide as its place. */ zoom: number; turn: number; go?: { page: number; n: number } }
export default function PdfView({ p, name, find, at, onHits, tools, mark, onPage, onScale }: ViewProps & { p: Proof; tools: PdfTools; mark: PdfMark | null; onPage: (n: number, of: number) => void; onScale: (now: number) => void }) {
  const y = useY(), [doc, setDoc] = useState<PDFDocumentProxy | null>(null), [no, setNo] = useState<NoFace | null>(null), [sizes, setSizes] = useState<Size[]>([]), [near, setNear] = useState<ReadonlySet<number>>(new Set([1])), [wide, setWide] = useState(0)
  const box = useRef<HTMLDivElement>(null), texts = useRef<Array<{ text: string } | undefined>>([]), [counts, setCounts] = useState<{ q: string; l: number[] }>({ q: '', l: [] })
  useEffect(() => {
    let off = false, task: { destroy: () => Promise<void> } | null = null; setDoc(null); setNo(null); setSizes([]); texts.current = []
    void (async () => {
      const b = await fileKept(p); if (off) return; if (!b) { setNo('gone'); return }
      const pdfjs = await loadPdfJs().catch(() => null); if (off) return; if (!pdfjs) { setNo('net'); return }
      const t = pdfjs.getDocument({ data: new Uint8Array(await b.arrayBuffer()) }); task = t
      try {
        const d = await t.promise; if (off) return
        const s = (await d.getPage(1)).getViewport({ scale: 1 }), all: Size[] = Array.from({ length: d.numPages }, () => [s.width, s.height] as const); setSizes(all); setDoc(d)
        // Most have all their pages the same: they are measured afterwards, and what is seen does not wait.
        const real = [...all]; let other = false
        for (let i = 2; i <= d.numPages && !off; i++) { const v = (await d.getPage(i)).getViewport({ scale: 1 }); if (Math.abs(v.width - s.width) > 1 || Math.abs(v.height - s.height) > 1) other = true; real[i - 1] = [v.width, v.height]; if (i % 40 === 0) await new Promise((r) => setTimeout(r)) }
        if (other && !off) setSizes(real)
      } catch (e) { if (!off) setNo((e as { name?: string }).name === 'PasswordException' ? 'password' : 'broken') }
    })()
    return () => { off = true; void task?.destroy() }
  }, [p])
  useLayoutEffect(() => { const b = box.current; if (!b) return; const o = new ResizeObserver(() => setWide(b.clientWidth)); o.observe(b); setWide(b.clientWidth); return () => o.disconnect() }, [!!doc]) // eslint-disable-line react-hooks/exhaustive-deps -- when there is something to measure
  const turned = useMemo((): Size[] => (tools.turn % 180 ? sizes.map(([w, h]) => [h, w] as const) : sizes), [sizes, tools.turn]), broad = useMemo(() => Math.max(1, ...turned.map((s) => s[0])), [turned])
  const fit = wide ? Math.min(2.4, Math.max(0.2, (wide - (wide < 700 ? 16 : 48)) / broad)) : 1, scale = tools.zoom ? tools.zoom : fit
  useEffect(() => { onScale(scale) }, [scale, onScale])
  // The page that is read stays in its place when it gets larger or smaller.
  const was = useRef(scale), seen = useRef({ page: 1, part: 0 })
  useLayoutEffect(() => { const b = box.current; if (!b || was.current === scale) return; was.current = scale; const el = b.querySelector<HTMLElement>(`[data-page="${seen.current.page}"]`); if (el) b.scrollTop = el.offsetTop + seen.current.part * el.offsetHeight - 8 }, [scale])
  const look = useCallback((): void => {
    const b = box.current; if (!b) return
    const top = b.scrollTop, low = top + b.clientHeight, next = new Set<number>(); let first = 0
    for (const el of b.querySelectorAll<HTMLElement>('[data-page]')) { const n = Number(el.dataset.page), a = el.offsetTop, z = a + el.offsetHeight; if (z > top - b.clientHeight && a < low + b.clientHeight) next.add(n); if (!first && z > top + 40) { first = n; seen.current = { page: n, part: Math.max(0, (top + 8 - a) / el.offsetHeight) } } if (a > low + b.clientHeight) break }
    setNear((o) => (o.size === next.size && [...next].every((n) => o.has(n)) ? o : next)); if (first && doc) onPage(first, doc.numPages)
  }, [doc, onPage])
  useEffect(() => { look() }, [look, sizes, scale, wide])
  const to = useCallback((n: number, part = 0): void => { const b = box.current, el = b?.querySelector<HTMLElement>(`[data-page="${n}"]`); if (b && el) b.scrollTop = Math.max(0, el.offsetTop + part * el.offsetHeight - (part ? b.clientHeight / 3 : 8)) }, [])
  useEffect(() => { if (tools.go) to(tools.go.page) }, [tools.go, to])
  useEffect(() => { if (mark && doc && sizes.length) to(mark.page, mark.box[1]) }, [mark, doc, to]) // eslint-disable-line react-hooks/exhaustive-deps -- only when it is asked
  // All its pages, a few at a time: what is found first is already seen.
  useEffect(() => {
    let off = false; const q = plain(find).trim(); if (!doc || !q) { setCounts({ q: '', l: [] }); onHits({ n: 0 }); return }
    void (async () => {
      const l: number[] = []; let n = 0
      for (let i = 1; i <= doc.numPages; i++) { const t = (texts.current[i - 1] ??= { text: (await pageText(await doc.getPage(i))).text }); if (off) return; l.push(placesIn(t.text, q).length); n += l[i - 1]; if (i % 15 === 0 || i === doc.numPages) { setCounts({ q, l: [...l] }); onHits({ n, ...(i < doc.numPages ? { busy: [i, doc.numPages] as [number, number] } : {}) }); await new Promise((r) => setTimeout(r)); if (off) return } }
    })().catch(() => undefined)
    return () => { off = true }
  }, [doc, find, onHits])
  const here = useMemo(() => { let left = at; for (let i = 0; i < counts.l.length; i++) { if (left < counts.l[i]) return { page: i + 1, k: left }; left -= counts.l[i] } return null }, [counts, at]), key = here ? `${here.page}|${here.k}|${counts.q}` : ''
  useEffect(() => {
    if (!here) return
    if (!near.has(here.page)) to(here.page)
    // It is marked once its page is drawn.
    let n = 0; const t = setInterval(() => { const el = box.current?.querySelector<HTMLElement>(`[data-page="${here.page}"] [data-on-hit]`); if (el || ++n > 40) clearInterval(t); el?.scrollIntoView({ block: 'center', inline: 'nearest' }) }, 60)
    return () => clearInterval(t)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps -- when it is another one
  if (no) return <div className="grid h-full content-center justify-items-center p-6 text-center text-[13px]"><p role="alert">{whyText(y, no)}</p>{no === 'password' && <><p className="mt-1 text-[var(--text-dim)]">{y('In a tab, the browser asks for it.')}</p><div className="mt-3"><Quiet onClick={() => void openFile(p)}>{y('Open it in a tab')}</Quiet></div></>}</div>
  if (!doc) return <div className="p-6"><Skeleton rows={8} /></div>
  return (
    <div ref={box} data-testid="pdf-view" data-own-keys tabIndex={0} onScroll={look} className="relative h-full overflow-auto focus-visible:outline-none">
      <div className="flex flex-col items-start py-2" style={{ gap: GAP, minWidth: broad * scale + 16 }}>
        {turned.map((s, i) => <Page key={i} paper={p.id} doc={doc} n={i + 1} size={s} scale={scale} turn={tools.turn} near={near.has(i + 1)} find={counts.q ? find : ''} on={here?.page === i + 1 ? here.k : null} mark={mark} name={name} />)}
      </div>
    </div>
  )
}
