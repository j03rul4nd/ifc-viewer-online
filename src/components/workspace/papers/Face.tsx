// A paper as it is seen without opening it. While it comes, the shape of a sheet
// with what it is; one that cannot be opened says why, and not only a grey box.

import { Box, FileArchive, FileText, Film, Image as Picture, Mail, Table2, TriangleAlert } from 'lucide-react'
import { lookOf, type Look } from '../../../lib/evidence/spots'
import { shapeOf, type NoFace } from '../../../lib/workspace/papers/face'
import type { KeptFace } from '../../../lib/workspace/papers/faces-store'
import { urlOf } from '../../../lib/workspace/papers/faces'
import { usePicture } from '../sections/site/Thumb'
import { fmtInt } from '../ui'
import './papers.css'
import { useY, type Yt } from './strings'

const ICON: Record<Look, typeof Box> = { picture: Picture, table: Table2, pdf: FileText, model: Box, video: Film, zip: FileArchive, mail: Mail, other: FileText }
export const whyText = (y: Yt, w: NoFace): string => ({ password: y('It has a password: only who knows it can open it.'), broken: y('The file is damaged: it cannot be opened.'), empty: y('There is nothing in it.'), old: y('It is in an old format of Office. Save it again as .docx or .xlsx to see it here.'), big: y('It is too big to be seen here.'), net: y('There is no connection to bring what opens it.'), gone: y('The file itself is not in this browser.'), slow: y('It took too long to open. You can download it.') })[w]
export const kindName = (name: string): string => /\.([a-z0-9]{1,7})$/i.exec(name)?.[1].toUpperCase() ?? ''
/** How much there is in it: what a face cannot show. */
export const sizeText = (y: Yt, k: KeptFace | null): string => (!k ? '' : (k.face.pages ?? 0) > 1 ? y('{{n}} pages', { n: fmtInt(k.face.pages!) }) : k.face.size ? y('{{n}} rows', { n: fmtInt(k.face.size[0]) }) : '')

function Svg({ id }: { id: string }) { const url = usePicture(id, 'original'); return url ? <img src={url} alt="" className="w-full h-full object-contain object-top" /> : null }

/** It fills its place. `small`: in a row, the same one made little. */
export default function Face({ p, k, small }: { p: { id: string; name: string }; k: KeptFace | null; small?: boolean }) {
  const y = useY(), f = k?.face, I = ICON[lookOf(p.name)], shape = shapeOf(p.name)
  if (f?.is === 'picture' && f.image) return <span className="pp-sheet block w-full h-full overflow-hidden" data-face="picture"><img src={urlOf(f.image)} alt="" decoding="async" draggable={false} className="block w-full h-full object-cover object-top" /></span>
  if (shape === 'svg') return <span className="pp-sheet block w-full h-full overflow-hidden" data-face="picture"><Svg id={p.id} /></span>
  if (small) return <span className="grid place-items-center w-full h-full bg-[var(--surface-2)] text-[var(--text-dim)]" data-face={f ? 'icon' : 'wait'}>{f?.why ? <TriangleAlert aria-hidden size={16} strokeWidth={1.8} /> : <I aria-hidden size={18} strokeWidth={1.7} />}</span>
  if (f?.is === 'rows' && f.rows) return (
    <span className="pp-sheet block w-full h-full overflow-hidden" data-face="rows">
      <span className="grid text-[12px] leading-[20px]" style={{ gridTemplateColumns: `repeat(${Math.min(3, Math.max(...f.rows.map((r) => r.length)))}, minmax(0, 1fr))` }}>
        {f.rows.flatMap((r, i) => Array.from({ length: Math.min(3, Math.max(...f.rows!.map((x) => x.length))) }, (_, j) => <span key={`${i}|${j}`} className={`pp-line block truncate px-1.5 border-b ${j ? 'border-l' : ''} ${i < (f.head ?? 0) ? 'pp-head font-semibold' : ''} ${/^[-+]?[\d.,\s]+%?$/.test(r[j] ?? '') ? 'text-right tabular-nums' : ''}`}>{r[j] || '\u00a0'}</span>))}
      </span></span>)
  if (f?.is === 'lines') return (
    <span className="pp-sheet block w-full h-full overflow-hidden px-3 pt-2.5 text-[12px] leading-[17px] text-left" data-face="lines">
      {f.word && <span className="pp-ink-2 block mb-1">{y('Its first words')}</span>}
      {f.title && <span className="block mb-1 text-[13px] font-semibold leading-[17px] [overflow-wrap:anywhere]">{f.title}</span>}
      {f.lines?.map((l, i) => <span key={i} className={`block [overflow-wrap:anywhere] ${f.word ? 'mb-1' : 'whitespace-pre-wrap'}`}>{l || '\u00a0'}</span>)}</span>)
  return (
    <span className="grid place-items-center w-full h-full bg-[var(--surface-2)] text-[var(--text-dim)] px-3" data-face={f ? (f.why ? 'why' : 'icon') : 'wait'}>
      <span className="grid justify-items-center gap-1.5 text-center text-[12px] leading-[16px]">
        {f?.why ? <TriangleAlert aria-hidden size={18} strokeWidth={1.7} /> : <I aria-hidden size={26} strokeWidth={1.4} />}<span className="font-medium">{kindName(p.name)}</span>{f?.why && <span>{whyText(y, f.why)}</span>}</span></span>)
}
