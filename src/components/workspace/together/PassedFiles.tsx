// What was passed, file by file: a picture is seen as one, and each one that a
// browser shows opens by itself. A small picture is not having opened it; one
// that was seen whole is, and whoever passed it is told so.

import { useEffect, useRef, useState } from 'react'
import type { ApiPassed, ApiPassFile } from '../../../lib/cloud/together-api'
import type { Facts } from '../../../lib/evidence/pdf-facts'
import { fmtBytes } from '../../../lib/workspace/cde/model'
import { pictureOf, sheetOf } from '../../../lib/workspace/pass/look'
import { showable } from '../../../lib/workspace/pass/arrive'
import { shortMoment } from '../dates'
import { useG } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', PICTURE = /\.(jpe?g|png|webp|gif)$/i, MOST = 12e6, FEW = 6
/** `id` is '' while its files are on their way: there is nothing to look at yet. A PDF larger than this is not brought only to show its first page. */
const PAPER = /\.pdf$/i, SHEET = 5e6
export default function PassedFiles({ p, onSee, onSeen }: { p: ApiPassed; onSee: (hash: string) => void; /** Its only picture was there whole, before their eyes. */ onSeen?: () => void }) {
  const g = useG(), pictures = p.over ? [] : p.files.filter((f) => PICTURE.test(f.n) && f.s <= MOST).slice(0, FEW), rest = p.files.filter((f) => !pictures.includes(f)), one = p.files.length === 1
  return <>
    {pictures.length > 0 && <ul className="mt-1.5 flex w-full flex-wrap gap-2">{pictures.map((f) => <li key={f.h} className="max-w-full"><button type="button" title={f.n} aria-label={g('See “{{what}}”', { what: f.n })} onClick={() => onSee(f.h)} className={`block max-w-full overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] ${ring}`}><Picture id={p.sent ? p.id : ''} hash={f.h} name={f.n} alone={pictures.length === 1} onSeen={one ? onSeen : undefined} /></button></li>)}</ul>}
    {rest.length > 0 && <ul className="w-full">{rest.map((f, k) => <li key={f.h + f.n} className="flex min-w-0 items-center gap-2 py-0.5 text-[13px]">
      {!p.over && k < FEW && PAPER.test(f.n) && f.s <= SHEET ? <Sheet id={p.sent ? p.id : ''} f={f} onSee={onSee} /> : <span className="min-w-0"><Name f={f} opens={!p.over && showable(f.n)} onSee={onSee} /><span className="block text-[12px] text-[var(--text-dim)]">{fmtBytes(f.s)}</span></span>}
    </li>)}</ul>}
  </>
}
function Name({ f, opens, onSee }: { f: ApiPassFile; opens: boolean; onSee: (hash: string) => void }) {
  return opens ? <button type="button" onClick={() => onSee(f.h)} className={`block max-w-full truncate min-h-[44px] sm:min-h-[28px] text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] ${ring}`}>{f.n}</button> : <span className="block truncate">{f.n}</span>
}
/** Two of the same name are told apart by their first page, how much they weigh and their pages. */
function Sheet({ id, f, onSee }: { id: string; f: ApiPassFile; onSee: (hash: string) => void }) {
  const g = useG(), [is, setIs] = useState<Facts | null>(null)
  useEffect(() => { if (!id) return; let on = true; void sheetOf(id, f.h).then((x) => { if (on) setIs(x) }); return () => { on = false } }, [id, f.h])
  return <>
    <span aria-hidden className="block h-[56px] w-[44px] shrink-0 overflow-hidden rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)]">{is?.url && <img src={is.url} alt="" className="h-full w-full object-cover object-top" />}</span>
    <span className="min-w-0"><Name f={f} opens onSee={onSee} /><span className="block text-[12px] text-[var(--text-dim)]">{[fmtBytes(f.s), is?.pages && g('Pages: {{n}}', { n: is.pages }), is?.made && g('made on {{day}}', { day: shortMoment(is.made) })].filter(Boolean).join(' · ')}</span></span>
  </>
}
function Picture({ id, hash, name, alone, onSeen }: { id: string; hash: string; name: string; alone: boolean; onSeen?: () => void }) {
  const [url, setUrl] = useState(''), [bad, setBad] = useState(false), img = useRef<HTMLImageElement>(null), seen = useRef(onSeen), size = alone ? 'h-[160px]' : 'h-[72px] w-[96px]'
  seen.current = onSeen
  useEffect(() => { if (!id) return; let on = true; void pictureOf(id, hash).then((u) => { if (on) { if (u) setUrl(u); else setBad(true) } }); return () => { on = false } }, [id, hash])
  const look = (): void => {
    if (!seen.current || !img.current || typeof IntersectionObserver === 'undefined') return
    const o = new IntersectionObserver((l) => { if (!l.some((x) => x.intersectionRatio > 0.9)) return; o.disconnect(); if (document.visibilityState === 'visible') seen.current?.(); seen.current = undefined }, { threshold: [0.91, 1] }); o.observe(img.current)
  }
  return url && !bad ? <img ref={img} src={url} alt={name} onLoad={look} onError={() => setBad(true)} className={`${size} ${alone ? 'w-auto max-w-full object-contain' : 'object-cover'}`} /> : <span className={`grid ${size} ${alone ? 'w-[200px]' : ''} place-items-center px-1 text-center text-[12px] text-[var(--text-dim)]`}><span className="line-clamp-3 [overflow-wrap:anywhere]">{name}</span></span>
}
