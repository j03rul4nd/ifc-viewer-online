// A document looked at without leaving: the page of a PDF, a picture or a
// video. From a place one can point: "this corner of page 4", "minute 1:35",
// and whoever opens it from there lands on it.

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Crosshair, ExternalLink, Minus, Plus } from 'lucide-react'
import { fileOf, unsay } from '../../../lib/evidence/store'
import { clock, lookOf, spotsOf, type Spot } from '../../../lib/evidence/spots'
import type { NoPaper, Paper } from '../../../lib/evidence/paper'
import type { Link, Proof } from '../../../lib/evidence/types'
import { trackOf } from '../../../lib/evidence/moment'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { useProjects } from '../../../lib/workspace/projects/store'
import { Dialog, Primary, Quiet, Skeleton } from '../ui'
import { page } from '../page'
import { openFile } from './open'
import { atText } from './look-here'
import { useF } from './strings'

type At = NonNullable<Link['at']>
interface Props { projectId: string; p: Proof; /** Where it was opened from: what is pointed at is of this place. */ spot?: Spot; /** The other files of the project: the track of a drone is one of them. */ all: readonly Proof[]; onClose: () => void }
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', tap = '!h-[44px] sm:!h-[34px]', dim = 'text-[var(--text-dim)]'

/** Says it, and gives how to take it back. */
function usePoint({ projectId, p, spot }: Pick<Props, 'projectId' | 'p' | 'spot'>): { said: { text: string; undo?: () => void } | null; say: (s: { text: string; undo?: () => void } | null) => void; point: (at: At) => Promise<void> } {
  const f = useF(), [said, say] = useState<{ text: string; undo?: () => void } | null>(null)
  const point = async (at: At): Promise<void> => {
    if (!spot) return
    const id = await import('../../../lib/evidence/attach').then((m) => m.link(projectId, loadPerson(), [p.id], { ...spot, at })).catch(() => null)
    say(id === null ? { text: f('It could not be saved, and nothing changed. Try again.') } : { text: f('Marked: {{where}}. Who opens it from here lands there.', { where: atText(f, at) }), ...(id ? { undo: () => void unsay(projectId, id).then((ok) => { if (ok) say(null) }) } : {}) })
  }
  return { said, say, point }
}
function Said({ said }: { said: { text: string; undo?: () => void } | null }) { const f = useF(); return <p role="status" data-testid="look-said" className="min-h-[20px] text-[13.5px] flex flex-wrap gap-x-3">{said && <><span>{said.text}</span>{said.undo && <button type="button" onClick={said.undo} className={`text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{f('Undo')}</button>}</>}</p> }

/** The other places that point inside it. */
function Others({ p, spot, go }: { p: Proof; spot?: Spot; go: (at: At) => void }) {
  const f = useF(), l = spotsOf(p).filter((s) => s.at && !(spot && s.to === spot.to && s.id === spot.id)); if (!l.length) return null
  return <ul aria-label={f('Marked in it')} className="m-0 p-0 list-none flex flex-wrap gap-x-4 text-[13px]">{l.map((s) => <li key={`${s.to}|${s.id}`}><button type="button" onClick={() => go(s.at!)} className={`min-h-[44px] sm:min-h-[28px] text-left text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{[atText(f, s.at), s.name].filter(Boolean).join(' · ')}</button></li>)}</ul>
}

function Sheet(props: Props) {
  const { p, spot, onClose } = props, f = useF(), mine = spot && spotsOf(p).find((s) => s.to === spot.to && s.id === spot.id)?.at, [page, setPage] = useState(mine?.page ?? 1), [seen, setSeen] = useState<{ page: number; paper: Paper | NoPaper } | null>(null)
  const [wide, setWide] = useState(1), [cross, setCross] = useState<{ x: number; y: number } | null>(null), { said, say, point } = usePoint(props), pin = useRef<HTMLSpanElement>(null), [pages, setPages] = useState(1)
  useEffect(() => { let on = true; void import('../../../lib/evidence/paper').then((m) => m.paperOf(p.id, p.name, page)).catch(() => 'broken' as const).then((paper) => { if (!on) return; setSeen({ page, paper }); if (typeof paper !== 'string') setPages(paper.pages) }); return () => { on = false } }, [p.id, p.name, page])
  const paper = seen?.page === page ? seen.paper : null, url = paper && typeof paper !== 'string' ? paper.url : null
  useEffect(() => { if (url) pin.current?.scrollIntoView?.({ block: 'center', inline: 'center' }) }, [url])
  const pins = useMemo(() => spotsOf(p).flatMap((s) => (s.at?.x !== undefined && s.at.y !== undefined && (s.at.page ?? 1) === page ? [{ key: `${s.to}|${s.id}`, x: s.at.x, y: s.at.y, name: s.name ?? '', own: !!spot && s.to === spot.to && s.id === spot.id }] : [])), [p, page, spot])
  const put = (x: number, y: number): void => { setCross(null); void point({ page, x: Math.round(x * 1e4) / 1e4, y: Math.round(y * 1e4) / 1e4 }) }
  const turn = (n: number): void => { setCross(null); setPage(Math.max(1, Math.min(pages, n))) }
  if (typeof paper === 'string') return <div className="py-4"><p role="alert" className="text-[14px]">{paper === 'password' ? f('It asks for a password. Open it in a tab and write it there.') : paper === 'no-net' ? f('There is no network, and it is needed the first time that a document is opened here. The file is fine.') : f('This file cannot be drawn here. Open it in a tab, or download it.')}</p><div className="mt-3"><Quiet className={tap} onClick={() => { void openFile(p); onClose() }}><ExternalLink aria-hidden size={14} />{f('Open in a tab')}</Quiet></div></div>
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {pages > 1 && <div className="flex items-center gap-1"><Quiet className={tap} aria-label={f('Page before')} disabled={page <= 1} onClick={() => turn(page - 1)}><ChevronLeft aria-hidden size={16} /></Quiet><span className="px-1 text-[13.5px] tabular-nums" aria-live="polite">{f('{{n}} of {{of}}', { n: page, of: pages })}</span><Quiet className={tap} aria-label={f('Next page')} disabled={page >= pages} onClick={() => turn(page + 1)}><ChevronRight aria-hidden size={16} /></Quiet></div>}
        <div className="flex items-center gap-1"><Quiet className={tap} aria-label={f('Smaller')} disabled={wide <= 1} onClick={() => setWide((w) => Math.max(1, w / 1.5))}><Minus aria-hidden size={15} /></Quiet><Quiet className={tap} aria-label={f('Larger')} disabled={wide >= 5} onClick={() => setWide((w) => Math.min(5.1, w * 1.5))}><Plus aria-hidden size={15} /></Quiet></div>
        {spot && url && <Quiet className={tap} aria-pressed={!!cross} onClick={() => { say(null); setCross(cross ? null : { x: mine?.page === page && mine.x !== undefined ? mine.x : 0.5, y: mine?.page === page && mine.y !== undefined ? mine.y : 0.5 }) }}><Crosshair aria-hidden size={15} />{cross ? f('Do not point') : f('Point to something')}</Quiet>}
        <Quiet className={`${tap} sm:ml-auto`} onClick={() => void openFile(p)}><ExternalLink aria-hidden size={14} />{f('Open in a tab')}</Quiet>
      </div>
      {cross ? <p className={`text-[13.5px] ${dim}`}>{f('Press what you want to point to. With the keyboard: the arrows, and Enter.')}</p> : <Said said={said} />}
      <Others p={p} spot={spot} go={(at) => turn(at.page ?? 1)} />
      <div data-testid="look-sheet" className="max-h-[calc(100dvh-280px)] min-h-[240px] overflow-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)]">
        {!url ? <div className="p-6"><Skeleton rows={6} /></div> : (
          <div className="relative" style={{ width: `${wide * 100}%` }}>
            <img src={url} alt={f('{{name}}, page {{n}}', { name: p.name, n: page })} draggable={false} className="block w-full h-auto" />
            {pins.map((s) => <span key={s.key} ref={s.own ? pin : undefined} role="img" aria-label={s.name || atText(f, { page })} title={s.name} data-testid="look-pin" className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] ${s.own ? 'h-[30px] w-[30px] border-[var(--danger)]' : 'h-[22px] w-[22px] border-[var(--accent)]'} shadow-[0_0_0_2px_var(--surface)]`} style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }} />)}
            {cross && <button type="button" autoFocus data-testid="look-cross" aria-label={f('Press what you want to point to. With the keyboard: the arrows, and Enter.')} className={`absolute inset-0 w-full h-full cursor-crosshair ${ring}`}
              onClick={(e) => { if (e.detail === 0) { put(cross.x, cross.y); return } const r = e.currentTarget.getBoundingClientRect(); put((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) }}
              onKeyDown={(e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const k = e.shiftKey ? 0.1 : 0.02, in01 = (v: number): number => Math.max(0, Math.min(1, v)); setCross({ x: in01(cross.x + d[0] * k), y: in01(cross.y + d[1] * k) }) }}>
              <Crosshair aria-hidden size={30} className="absolute -translate-x-1/2 -translate-y-1/2 text-[var(--danger)]" style={{ left: `${cross.x * 100}%`, top: `${cross.y * 100}%` }} /></button>}
          </div>)}
      </div>
    </div>
  )
}

function Film(props: Props) {
  const { projectId, p, spot, all } = props, f = useF(), mine = spot && spotsOf(p).find((s) => s.to === spot.to && s.id === spot.id)?.at, { said, say, point } = usePoint(props), video = useRef<HTMLVideoElement>(null)
  const [src, setSrc] = useState<{ url: string; file: File } | null>(null), [now, setNow] = useState(mine?.second ?? 0), [no, setNo] = useState<string | null>(null), [busy, setBusy] = useState(false), [gone, setGone] = useState(false)
  const track = useMemo(() => trackOf(all, p.name), [all, p.name])
  useEffect(() => { let url = '', on = true; void fileOf(p.id, 'original').then((b) => { if (!on) return; if (!b) { setGone(true); return } const file = new File([b], p.name, { type: b.type }); url = URL.createObjectURL(file); setSrc({ url, file }) }); return () => { on = false; if (url) URL.revokeObjectURL(url) } }, [p.id, p.name])
  const cannot = async (): Promise<void> => { if (!src || no !== null) return; const v = await import('../../../lib/evidence/frames').then((m) => m.openVideo(src.file)).catch(() => null); v?.close(); setNo(v?.cannot && v.cannot !== '?' ? v.cannot : '') }
  const keep = async (): Promise<void> => {
    const v = video.current; if (!v || !v.videoWidth) return
    setBusy(true); v.pause(); const t = v.currentTime
    try {
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d')!.drawImage(v, 0, 0)
      const [{ photoOf }, m, { jpegOf }] = await Promise.all([import('../../../lib/evidence/moment'), import('../../../lib/evidence/attach'), import('../../../lib/evidence/frames')]), j = await jpegOf(c); if (!j) throw new Error('picture')
      const srt = track ? await (await fileOf(track.id, 'original'))?.text() ?? null : null, { file, moment } = photoOf(j, p.name, t, srt), got = await m.attachFiles(projectId, [file], spot ?? null, loadPerson())
      if (!got.ids.length) { say({ text: f('There is no room left in this browser for: {{names}}.', { names: file.name }) }); return }
      say({ text: `${spot ? f('Kept as a photo, and attached here.') : f('Kept as a photo of the site.')} ${moment.place ? f('Its place is the one the drone wrote.') : ''} ${moment.at ? '' : f('It has no date: say it in Photos and plans.')}`.replace(/ +/g, ' ').trim(), undo: () => void m.undoBrought(projectId, got).then((ok) => { if (ok) say(null) }) })
    } catch { say({ text: f('This picture could not be taken. Move the video a little and try again.') }) } finally { setBusy(false) }
  }
  const go = (t: number): void => { const v = video.current; if (v) { v.currentTime = t; setNow(t) } }
  if (gone) return <p role="alert" className="py-4 text-[14px]">{f('The file itself is not in this browser: only what is written of it.')}</p>
  return (
    <div className="flex flex-col gap-2">
      {no !== null ? <p role="alert" data-testid="look-cannot" className="py-4 max-w-[60ch] text-[14px] leading-relaxed">{no ? f('This browser cannot play this video ({{codec}}). It is kept as it is: download it, or export it in H.264 and attach that one.', { codec: no }) : f('This browser cannot play this video. It is kept as it is: download it, or export it in H.264 and attach that one.')}</p>
        : <video ref={video} src={src?.url} controls playsInline preload="auto" aria-label={p.name} className="w-full max-h-[calc(100dvh-300px)] rounded-[8px] bg-[var(--surface-2)]" onLoadedMetadata={(e) => { if (mine?.second) e.currentTarget.currentTime = mine.second; if (!e.currentTarget.videoWidth) void cannot() }} onError={() => void cannot()} onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} />}
      {no === null && <div className="flex flex-wrap items-center gap-2">
        {spot && <Quiet className={tap} disabled={!src} onClick={() => { video.current?.pause(); void point({ second: Math.round(now * 10) / 10 }) }}><Crosshair aria-hidden size={15} />{f('Mark minute {{time}}', { time: clock(now) })}</Quiet>}
        <Primary className={tap} disabled={!src || busy} onClick={() => void keep()}>{f('Keep this picture as a photo')}</Primary>
      </div>}
      <Said said={said} /><Others p={p} spot={spot} go={(at) => go(at.second ?? 0)} />
    </div>
  )
}

const TableLook = page(() => import('./table/TableLook'))
export default function LookAt(props: Props) {
  const project = useProjects().find((x) => x.id === props.projectId)
  if (lookOf(props.p.name) === 'table') return project ? <Suspense fallback={null}><TableLook project={project} proof={props.p} onClose={props.onClose} /></Suspense> : null
  return <Dialog title={props.p.name} size="xl" onClose={props.onClose}>{lookOf(props.p.name) === 'video' ? <Film {...props} /> : <Sheet {...props} />}</Dialog>
}
