// Data with a place of its own over the plan: plots, pipes, limits. What is
// drawn of it, its list, and how it is brought: a file, or a WFS that is asked once.

import { useEffect, useMemo, useRef, useState } from 'react'
import { FileUp, Trash2 } from 'lucide-react'
import type { Frame } from '../../../../lib/evidence/frame'
import { AROUND_M, bringWfs, drawLand, isLandFile, readLand, readWfs, type Drawn, type NoLand, type NoOffer, type Offer } from '../../../../lib/evidence/land'
import { keepDocument } from '../../../../lib/evidence/paper'
import { fileOf } from '../../../../lib/evidence/store'
import type { Land } from '../../../../lib/evidence/types'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import type { VectorLayerData } from '../../../../lib/layers/geojson'
import { wsLocale } from '../../i18n'
import { fmtInt, inputClass, Primary, Quiet } from '../../ui'
import HelpButton from '../../help/HelpButton'
import { noGroundText } from './OwnGround'
import { useS } from './strings'
import { metres } from './words'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]', size = '!h-[44px] sm:!h-[34px]'
type T = ReturnType<typeof useS>['t']
interface Box { x0: number; y0: number; x1: number; y1: number }
export interface LandOn extends Drawn { id: string }

/** Read once each: the same file is the same data. */
const read = new Map<string, Promise<VectorLayerData | NoLand | 'gone'>>()
const dataOf = (l: Land): Promise<VectorLayerData | NoLand | 'gone'> => {
  let p = read.get(l.proof)
  if (!p) { p = (async () => { const b = await fileOf(l.proof, 'original'); return b ? readLand(b, l.name) : 'gone' })().catch(() => 'not-land' as const); read.set(l.proof, p); void p.then((x) => { if (typeof x === 'string') read.delete(l.proof) }); if (read.size > 8) read.delete(read.keys().next().value!) }
  return p
}

/** `state`: what there is to say of each one that is on. */
export function useLands(list: readonly Land[], frame: Frame | null, origin: readonly [number, number] | null, box: Box | null): { lands: LandOn[]; bad: ReadonlySet<string> } {
  const [data, set] = useState<ReadonlyMap<string, VectorLayerData | null>>(new Map()), on = useMemo(() => list.filter((l) => l.on), [list]), key = on.map((l) => l.proof).join(), ox = origin?.[0], oy = origin?.[1]
  useEffect(() => { let live = true; for (const l of on) void dataOf(l).then((d) => { if (live) set((m) => new Map(m).set(l.proof, typeof d === 'string' ? null : d)) }); return () => { live = false } }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => ({
    lands: frame && box && ox !== undefined && oy !== undefined ? on.flatMap((l) => { const d = data.get(l.proof); return d ? [{ id: l.id, ...drawLand(d, frame, [ox, oy], box) }] : [] }) : [],
    bad: new Set(on.flatMap((l) => (data.get(l.proof) === null ? [l.id] : []))),
  }), [on, data, frame, ox, oy, box?.x0, box?.y0, box?.x1, box?.y1]) // eslint-disable-line react-hooks/exhaustive-deps
}

const noLandText = (t: T, why: NoLand): string => (why === 'no-system' ? t('Its coordinates are metres, and it does not say in which system. Export it again with its system, or as GeoJSON in degrees.') : why === 'unknown-system' ? t('It is in a coordinate system that is not known here. Export it in WGS84 or in UTM.') : why === 'empty' ? t('There is nothing in it.') : t('There is nothing here that can be put on the map. It can be GeoJSON, GeoPackage, Shapefile in a zip, KML or GPX.'))
const noOfferText = (t: T, why: NoOffer): string => (why === 'not-wfs' ? t('This is not the address of a WFS that can be read.') : why === 'other-crs' ? t('It answers in a coordinate system that is not known here. Export it in WGS84 or in UTM.') : noGroundText(t, why))

export default function LandList({ projectId, list, lands, bad, at, onKeep, onChange, onDrop }: {
  projectId: string; list: readonly Land[]; lands: readonly LandOn[]; bad: ReadonlySet<string>; /** The project in the world. Without it nothing can be brought. */ at: { lat: number; lon: number } | null
  onKeep: (l: Land) => Promise<boolean>; onChange: (id: string, what: Partial<Land>) => void; onDrop: (l: Land) => void
}) {
  const { t, many } = useS(), lang = wsLocale(), [open, setOpen] = useState(false)
  if (!at && !list.length) return null
  const say = (l: Land): string => {
    if (bad.has(l.id)) return t('Its file is not in this browser.')
    const d = lands.find((x) => x.id === l.id), far = d && !d.n && Number.isFinite(d.near)
    return [
      ...(l.on && far ? [t('Nothing of it is near: the nearest is {{far}} away.', { far: metres(d.near, lang) })] : l.on && d?.out ? [many('{{n}} more is farther than {{far}}, and is not drawn./{{n}} more are farther than {{far}}, and are not drawn.', d.out, { n: fmtInt(d.out), far: metres(AROUND_M, lang) })] : []),
      ...(l.from ? [t('Of {{host}}, brought on {{day}}.', { host: l.from.host, day: new Date(l.at).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }) })] : []), ...(l.from?.more ? [t('The server had more than it gave.')] : []),
    ].join(' ')
  }
  return (
    <div data-testid="site-lands" className="mt-2 pt-3 border-t border-[var(--border)]">
      <p className="text-[13px] font-medium text-[var(--text-dim)]">{t('Data of the land')}</p>
      <ul>{list.map((l) => { const s = say(l); return (
        <li key={l.id} className="py-1">
          <div className="flex items-center gap-1"><label className="flex-1 min-w-0 flex items-center gap-2.5 min-h-[40px] sm:min-h-[32px] text-[14px] cursor-pointer"><input type="checkbox" checked={l.on} onChange={() => onChange(l.id, { on: !l.on })} className="accent-[var(--accent)] w-4 h-4 shrink-0" /><span className="truncate" title={l.name}>{l.name}</span></label>
            <button type="button" onClick={() => onDrop(l)} aria-label={t('Take {{name}} away', { name: l.name })} title={t('Take {{name}} away', { name: l.name })} className={`w-10 h-10 sm:w-8 sm:h-8 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><Trash2 size={14} aria-hidden /></button></div>
          {s && <p className="pl-[26px] text-[12.5px] leading-snug text-[var(--text-dim)]">{s}</p>}
        </li>) })}</ul>
      {at && (open ? <Bring projectId={projectId} at={at} onKeep={async (l) => { const ok = await onKeep(l); if (ok) setOpen(false); return ok }} onLeave={() => setOpen(false)} /> : <button type="button" onClick={() => setOpen(true)} data-testid="site-land-new" className={`mt-1 w-full inline-flex items-center gap-2 min-h-[40px] sm:min-h-[34px] text-left text-[14px] text-[var(--accent)] hover:underline rounded-[6px] ${ring}`}><FileUp size={15} className="shrink-0" aria-hidden />{t('Bring plots, pipes or limits')}</button>)}
    </div>
  )
}

const RADII = [200, 500, 2000]
function Bring({ projectId, at, onKeep, onLeave }: { projectId: string; at: { lat: number; lon: number }; onKeep: (l: Land) => Promise<boolean>; onLeave: () => void }) {
  const { t, many } = useS(), lang = wsLocale(), [text, setText] = useState(''), [offer, setOffer] = useState<Offer | null>(null), [type, setType] = useState(''), [radius, setRadius] = useState(RADII[0]), [busy, setBusy] = useState(false), [why, setWhy] = useState(''), input = useRef<HTMLInputElement>(null), box = useRef<HTMLDivElement>(null), live = useRef(true)
  useEffect(() => { live.current = true; box.current?.querySelector('button')?.focus(); return () => { live.current = false } }, [])
  const run = async (what: () => Promise<string>): Promise<void> => { setBusy(true); setWhy(''); const bad = await what().catch(() => t('It could not be saved, and nothing changed. Try again.')); if (live.current) { setBusy(false); setWhy(bad) } }
  /** Empty: it is kept. */
  const keep = async (f: File, from?: Land['from'], name = f.name): Promise<string> => {
    if (!isLandFile(f.name)) return noLandText(t, 'not-land')
    const d = await readLand(f, f.name); if (typeof d === 'string') return noLandText(t, d)
    if (!live.current) return ''
    const proof = await keepDocument(projectId, f, loadPerson())
    return proof && (await onKeep({ id: crypto.randomUUID(), proof, name, on: true, ...(from ? { from } : {}), at: new Date().toISOString(), by: loadPerson() })) ? '' : t('It could not be saved, and nothing changed. Try again.')
  }
  const look = (): Promise<void> => run(async () => { setOffer(null); const o = await readWfs(text); if (!live.current) return ''; if (typeof o === 'string') return noOfferText(t, o); setOffer(o); setType(o.caps.featureTypes[0].name); return '' })
  const bring = (): Promise<void> => run(async () => {
    const r = await bringWfs(offer!, type, at, radius); if (!live.current) return ''
    if (r === 'empty') return t('There is nothing of that within {{far}}.', { far: metres(radius, lang) })
    return typeof r === 'string' ? noOfferText(t, r) : keep(r.file, { host: new URL(offer!.url).hostname, ...(r.more ? { more: true } : {}) }, offer!.caps.featureTypes.find((f) => f.name === type)?.title || type)
  })
  const label = 'block mt-2.5 text-[13px] text-[var(--text-dim)]'
  return (
    <div ref={box} data-testid="site-land-bring" className="mt-1.5">
      <input ref={input} type="file" accept=".geojson,.json,.gpkg,.zip,.kml,.kmz,.gpx,.gml" className="sr-only" tabIndex={-1} aria-hidden data-testid="site-land-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void run(() => keep(f)) }} />
      <Quiet type="button" className={size} disabled={busy} onClick={() => input.current?.click()}>{t('Choose a file')}</Quiet>
      <p className="mt-1.5 text-[12.5px] leading-snug text-[var(--text-dim)]">{t('GeoJSON, GeoPackage, Shapefile in a zip, KML or GPX. It stays in this browser.')}</p>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim() && !busy) void look() }}>
        <div data-help-host className={label}><span className="flex items-center gap-1"><label htmlFor="land-at">{t('Or the address of a WFS')}</label><HelpButton id="land" name={t('Or the address of a WFS')} /></span><input id="land-at" value={text} onChange={(e) => { setText(e.target.value); setWhy(''); setOffer(null) }} autoComplete="off" spellCheck={false} placeholder="https://…/wfs" className={`${inputClass} mt-1 w-full`} /></div>
        <div className="mt-2 flex flex-wrap gap-2">{!offer && <Quiet type="submit" className={size} disabled={busy || !text.trim()}>{busy ? t('One moment…') : t('See what it has')}</Quiet>}<Quiet type="button" className={size} onClick={onLeave}>{t('Leave it')}</Quiet></div>
      </form>
      {offer && <form onSubmit={(e) => { e.preventDefault(); if (!busy) void bring() }}>
        <label className={label}>{many('It has {{n}} kind of thing/It has {{n}} kinds of things', offer.caps.featureTypes.length)}<select value={type} onChange={(e) => { setType(e.target.value); setWhy('') }} className={`${inputClass} mt-1 w-full`}>{offer.caps.featureTypes.map((f) => <option key={f.name} value={f.name}>{f.title || f.name}</option>)}</select></label>
        <label className={label}>{t('How far around the project')}<select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className={`${inputClass} mt-1 w-full`}>{RADII.map((r) => <option key={r} value={r}>{metres(r, lang)}</option>)}</select></label>
        <p className="mt-1.5 text-[12.5px] leading-snug text-[var(--text-dim)]">{t('That server sees which area is asked for. What it gives is kept here, and it is not asked again.')}</p>
        <Primary type="submit" className={`mt-2 ${size}`} disabled={busy}>{busy ? t('One moment…') : t('Bring it')}</Primary>
      </form>}
      {why && <p role="alert" data-testid="site-land-why" className="mt-2.5 text-[13.5px] leading-snug">{why}</p>}
    </div>
  )
}
