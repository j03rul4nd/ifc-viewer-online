// Data with a place of its own over the plan: plots, pipes, limits. What is
// drawn of it, and its list. It comes in by the door of ../own.

import { useEffect, useMemo, useState } from 'react'
import { FileUp, Trash2 } from 'lucide-react'
import type { Frame } from '../../../../lib/evidence/frame'
import { AROUND_M, drawLand, readLand, type Drawn, type NoLand, type NoOffer } from '../../../../lib/evidence/land'
import { fileOf } from '../../../../lib/evidence/store'
import type { Land } from '../../../../lib/evidence/types'
import type { VectorLayerData } from '../../../../lib/layers/geojson'
import { wsLocale } from '../../i18n'
import { fmtInt } from '../../ui'
import { noGroundText } from './OwnGround'
import { useS } from './strings'
import { metres } from './words'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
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

export const noLandText = (t: T, why: NoLand): string => (why === 'no-system' ? t('Its coordinates are metres, and it does not say in which system. Export it again with its system, or as GeoJSON in degrees.') : why === 'unknown-system' ? t('It is in a coordinate system that is not known here. Export it in WGS84 or in UTM.') : why === 'empty' ? t('There is nothing in it.') : t('There is nothing here that can be put on the map. It can be GeoJSON, GeoPackage, Shapefile in a zip, KML or GPX.'))
export const noOfferText = (t: T, why: NoOffer): string => (why === 'not-wfs' ? t('This is not the address of a WFS that can be read.') : why === 'other-crs' ? t('It answers in a coordinate system that is not known here. Export it in WGS84 or in UTM.') : noGroundText(t, why))

/** What there is to say of one: that it is far, whose it is, that there was more. */
export function landSaid(l: Land, d: LandOn | undefined, gone: boolean, t: T, many: ReturnType<typeof useS>['many'], lang: string): string {
  if (gone) return t('Its file is not in this browser.')
  const far = d && !d.n && Number.isFinite(d.near)
  return [
    ...(l.on && far ? [t('Nothing of it is near: the nearest is {{far}} away.', { far: metres(d.near, lang) })] : l.on && d?.out ? [many('{{n}} more is farther than {{far}}, and is not drawn./{{n}} more are farther than {{far}}, and are not drawn.', d.out, { n: fmtInt(d.out), far: metres(AROUND_M, lang) })] : []),
    ...(l.from ? [t('Of {{host}}, brought on {{day}}.', { host: l.from.host, day: new Date(l.at).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }) })] : []), ...(l.from?.more ? [t('The server had more than it gave.')] : []),
  ].join(' ')
  }

export default function LandList({ list, lands, bad, onBring, onChange, onDrop }: {
  list: readonly Land[]; lands: readonly LandOn[]; bad: ReadonlySet<string>; /** The door by which more comes in. */ onBring: () => void
  onChange: (id: string, what: Partial<Land>) => void; onDrop: (l: Land) => void
}) {
  const { t, many } = useS(), lang = wsLocale()
  const say = (l: Land): string => landSaid(l, lands.find((x) => x.id === l.id), bad.has(l.id), t, many, lang)
  return (
    <div data-testid="site-lands" className="mt-2 pt-3 border-t border-[var(--border)]">
      <p className="text-[13px] font-medium text-[var(--text-dim)]">{t('Data of the land')}</p>
      <ul>{list.map((l) => { const s = say(l); return (
        <li key={l.id} className="py-1">
          <div className="flex items-center gap-1"><label className="flex-1 min-w-0 flex items-center gap-2.5 min-h-[40px] sm:min-h-[32px] text-[14px] cursor-pointer"><input type="checkbox" checked={l.on} onChange={() => onChange(l.id, { on: !l.on })} className="accent-[var(--accent)] w-4 h-4 shrink-0" /><span className="truncate" title={l.name}>{l.name}</span></label>
            <button type="button" onClick={() => onDrop(l)} aria-label={t('Take {{name}} away', { name: l.name })} title={t('Take {{name}} away', { name: l.name })} className={`w-10 h-10 sm:w-8 sm:h-8 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><Trash2 size={14} aria-hidden /></button></div>
          {s && <p className="pl-[26px] text-[12.5px] leading-snug text-[var(--text-dim)]">{s}</p>}
        </li>) })}</ul>
      <button type="button" onClick={onBring} data-testid="site-land-new" className={`mt-1 w-full inline-flex items-center gap-2 min-h-[40px] sm:min-h-[34px] text-left text-[14px] text-[var(--accent)] hover:underline rounded-[6px] ${ring}`}><FileUp size={15} className="shrink-0" aria-hidden />{t('Bring plots, pipes or limits')}</button>
    </div>
  )
}
