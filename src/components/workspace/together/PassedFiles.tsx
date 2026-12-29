// What was passed, file by file: a picture is seen as one, and each one that a
// browser shows opens by itself. A small picture is not having opened it: whoever
// passed it is told so only when it is.

import { useEffect, useState } from 'react'
import type { ApiPassed } from '../../../lib/cloud/together-api'
import { pictureOf } from '../../../lib/workspace/pass/look'
import { showable } from '../../../lib/workspace/pass/arrive'
import { useG } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', PICTURE = /\.(jpe?g|png|webp|gif)$/i, MOST = 12e6, FEW = 6
export default function PassedFiles({ p, onSee }: { p: ApiPassed; onSee: (hash: string) => void }) {
  const g = useG(), pictures = p.over ? [] : p.files.filter((f) => PICTURE.test(f.n) && f.s <= MOST).slice(0, FEW), rest = p.files.filter((f) => !pictures.includes(f))
  return <>
    {pictures.length > 0 && <ul className="mt-1.5 flex w-full flex-wrap gap-2">{pictures.map((f) => <li key={f.h}><button type="button" title={f.n} aria-label={g('See “{{what}}”', { what: f.n })} onClick={() => onSee(f.h)} className={`block overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] ${ring}`}><Picture id={p.id} hash={f.h} name={f.n} alone={pictures.length === 1} /></button></li>)}</ul>}
    {rest.length > 0 && <ul className="w-full">{rest.map((f) => <li key={f.h + f.n} className="truncate text-[13px]">{!p.over && showable(f.n) ? <button type="button" onClick={() => onSee(f.h)} className={`max-w-full truncate min-h-[44px] sm:min-h-[28px] text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] ${ring}`}>{f.n}</button> : <span className="block truncate py-1">{f.n}</span>}</li>)}</ul>}
  </>
}
function Picture({ id, hash, name, alone }: { id: string; hash: string; name: string; alone: boolean }) {
  const [url, setUrl] = useState(''), [bad, setBad] = useState(false), size = alone ? 'h-[132px] w-[200px]' : 'h-[72px] w-[96px]'
  useEffect(() => { let on = true; void pictureOf(id, hash).then((u) => { if (on) { if (u) setUrl(u); else setBad(true) } }); return () => { on = false } }, [id, hash])
  return url && !bad ? <img src={url} alt={name} onError={() => setBad(true)} className={`${size} object-cover`} /> : <span className={`grid ${size} place-items-center px-1 text-center text-[12px] text-[var(--text-dim)]`}><span className="line-clamp-3 [overflow-wrap:anywhere]">{name}</span></span>
}
