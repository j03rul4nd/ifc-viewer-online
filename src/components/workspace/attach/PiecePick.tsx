// A piece of the model by the name that people give it, to attach a paper to it
// without going to look for its card.

import { useEffect, useState } from 'react'
import type { Spot } from '../../../lib/evidence/spots'
import { newest } from '../../../lib/workspace/projects/lines'
import type { Project } from '../../../lib/workspace/projects/model'
import { useRereads } from '../../../lib/workspace/round/reread'
import { wsLocale } from '../i18n'
import { findPieces, LETTERS, piecesOf, type Found } from '../search/pieces'
import { Field, fmtInt, inputClass } from '../ui'
import { useNames } from '../what/names'
import { useF } from './strings'

const MOST = 12, MOST_ALIKE = 50
export interface Picked { spots: Spot[]; text: string }
export default function PiecePick({ project, value, onPick }: { project: Project; value: string | null; onPick: (x: Picked | null) => void }) {
  const f = useF(), lang = wsLocale(), { elementName } = useNames(), [s, setS] = useState(''), [got, setGot] = useState<{ q: string; l: Found[] } | null>(null), q = s.trim(), { busy, ended } = useRereads(), reading = newest(project).some((d) => busy.has(d.id))
  useEffect(() => {
    if (q.length < LETTERS) { setGot(null); return }
    let live = true
    const t = setTimeout(() => { void piecesOf([project], project.id).then((l) => { if (live) setGot({ q, l: findPieces(l, q, lang, MOST) }) }, () => { if (live) setGot({ q, l: [] }) }) }, 120)
    return () => { live = false; clearTimeout(t) }
  }, [q, project, lang, ended])
  return (
    <div className="mt-3">
      <Field label={f('Which piece')}><input data-testid="piece-find" value={s} onChange={(e) => { setS(e.target.value); onPick(null) }} placeholder={f('Write its name: bathroom wall')} className={inputClass} /></Field>
      <div role="status" className="mt-1.5 text-[13px] text-[var(--text-dim)]">{q.length > 0 && q.length < LETTERS ? f('Write at least {{n}} letters.', { n: LETTERS }) : got && got.q === q && !got.l.length ? reading ? f('The pieces of the model are being read. In a moment they are here.') : f('No piece of the last versions is called that.') : ''}</div>
      {!!got?.l.length && q.length >= LETTERS && <ul data-testid="piece-list" className="m-0 mt-1 p-0 list-none max-h-[38dvh] overflow-y-auto">{got.l.map((x) => { const on = value === x.el.g, n = x.also.length + 1, many = n > MOST_ALIKE, name = elementName(x.el), to = /^IfcSpace$/i.test(x.el.c) ? 'zone' as const : 'element' as const; return (
        <li key={`${x.delivery.id}|${x.el.g}`}><label className={`flex items-center gap-3 min-h-[48px] sm:min-h-[44px] px-2 rounded-[8px] ${many ? '' : 'cursor-pointer'} ${on ? 'bg-[var(--chosen,var(--surface-2))]' : 'hover:bg-[var(--surface-2)]'}`}>
          <input type="radio" name="piece" className="h-[18px] w-[18px] shrink-0 accent-[var(--accent)]" checked={on} disabled={many} onChange={() => onPick({ spots: [x.el.g, ...x.also].map((id) => ({ to, id, name, d: x.delivery.id })), text: n > 1 ? `${name} (${fmtInt(n)})` : name })} />
          <span className="min-w-0"><span className="block text-[14px] [overflow-wrap:anywhere]">{x.label}</span><span className="block text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[x.hint.split(' · ').filter((h) => h !== project.name).join(' · '), x.delivery.label].filter(Boolean).join(' · ')}</span>{n > 1 && <span className="block text-[12.5px]">{many ? f('{{n}} are called that on this floor. Press the right one in the model, and attach it there.', { n: fmtInt(n) }) : f('{{n}} are called that on this floor: it is attached to all of them.', { n: fmtInt(n) })}</span>}</span>
        </label></li>) })}</ul>}
    </div>
  )
}
