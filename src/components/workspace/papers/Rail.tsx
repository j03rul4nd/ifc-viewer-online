// The folders, at the side. The ones somebody made, to which a paper is dragged;
// or the ones that make themselves. Changing from one way to another moves nothing.

import { useState } from 'react'
import { Files, FolderPlus, Star } from 'lucide-react'
import { groupsOf, WAYS, type Item, type Way } from '../../../lib/workspace/papers/items'
import type { FolderSaid, Order } from '../../../lib/workspace/papers/order'
import { MenuItem, Pop } from '../Pop'
import { fmtInt, inputClass } from '../ui'
import { TextField } from '../kit/Fields'
import { LookPick, SignIcon } from './Marks'
import { useY } from './strings'
import { groupName, wayName } from './words'

export const DRAG = 'application/x-ifc-papers'
/** Null: all of them. */
export type Place = { way: Way; v: string } | 'star' | null
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

interface Props { list: readonly Item[]; order: Order; way: Way; at: Place; onWay: (w: Way) => void; onAt: (p: Place) => void; onNew: (name: string) => void; onFolder: (id: string, set: Partial<FolderSaid>, was: string) => void; onMove: (ids: readonly string[], folder: string) => void }
export default function Rail({ list, order, way, at, onWay, onAt, onNew, onFolder, onMove }: Props) {
  const y = useY(), [making, setMaking] = useState<string | null>(null), [over, setOver] = useState<string | null>(null), [naming, setNaming] = useState<{ id: string; text: string } | null>(null), groups = groupsOf(list, way, order), stars = list.filter((i) => i.star).length
  const line = (on: boolean, more = ''): string => `k-row flex w-full min-w-0 items-center gap-2 rounded-[8px] px-2 min-h-[44px] sm:min-h-[34px] text-left text-[13px] ${on ? 'bg-[var(--chosen)] font-medium' : 'hover:bg-[var(--point)]'} ${more} ${ring}`
  const count = (n: number): React.ReactNode => <span className="ml-auto shrink-0 text-[12px] font-normal text-[var(--text-dim)] tabular-nums">{fmtInt(n)}</span>
  return (
    <nav aria-label={y('Folders')} data-testid="papers-rail" className="space-y-0.5">
      <button type="button" aria-current={at === null ? 'true' : undefined} onClick={() => onAt(null)} className={line(at === null)}><Files aria-hidden size={16} strokeWidth={1.8} className="shrink-0 text-[var(--text-dim)]" />{y('All the papers')}{count(list.length)}</button>
      {(stars > 0 || at === 'star') && <button type="button" aria-current={at === 'star' ? 'true' : undefined} onClick={() => onAt('star')} className={line(at === 'star')}><Star aria-hidden size={16} strokeWidth={1.8} className="shrink-0 text-[var(--text-dim)]" />{y('My starred ones')}{count(stars)}</button>}
      <div className="!mt-3 pb-1"><select aria-label={y('How the folders are made')} className={inputClass} value={way} onChange={(e) => onWay(e.target.value as Way)}>{WAYS.map((w) => <option key={w} value={w}>{wayName(y, w)}</option>)}</select></div>
      <ul className="m-0 list-none space-y-0.5 p-0">{groups.map((g) => { const on = typeof at === 'object' && at?.way === way && at.v === g.v, name = groupName(y, way, g), mine = way === 'hand' && !!g.v; return (
        <li key={g.v || 'none'} data-row-of className={`relative flex items-center rounded-[8px] ${over === g.v ? 'outline outline-2 outline-[var(--accent)]' : ''}`}
          onDragOver={way === 'hand' ? (e) => { if (!e.dataTransfer.types.includes(DRAG)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; setOver(g.v) } : undefined} onDragLeave={() => setOver(null)}
          onDrop={way === 'hand' ? (e) => { const l = e.dataTransfer.getData(DRAG); setOver(null); if (!l) return; e.preventDefault(); e.stopPropagation(); onMove(l.split('\n'), g.v) } : undefined}>
          {naming?.id === g.v ? <input autoFocus aria-label={y('Name of the folder')} value={naming.text} maxLength={80} onChange={(e) => setNaming({ id: g.v, text: e.target.value })} onBlur={() => { if (naming.text.trim() && naming.text.trim() !== name) onFolder(g.v, { name: naming.text.trim() }, name); setNaming(null) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setNaming(null) } }} className={inputClass} />
            : <button type="button" aria-current={on ? 'true' : undefined} title={name} onClick={() => onAt(on ? null : { way, v: g.v })} onDoubleClick={mine ? () => setNaming({ id: g.v, text: g.name }) : undefined} onKeyDown={mine ? (e) => { if (e.key === 'F2') { e.preventDefault(); setNaming({ id: g.v, text: g.name }) } } : undefined} className={line(on, mine ? 'pr-9' : '')}><SignIcon sign={g.sign} tint={g.tint} /><span className="truncate">{name}</span>{count(g.n)}</button>}
          {mine && naming?.id !== g.v && <span className="absolute right-0"><Pop label={name} width={270} align="end" button={({ toggle, ref, open }) => <button ref={ref} type="button" aria-label={y('Change the folder {{name}}', { name })} aria-expanded={open} onClick={toggle} className={`k-onrow grid h-[44px] w-[34px] sm:h-[34px] place-items-center rounded-[6px] text-[15px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}>⋯</button>}>
            {(close) => <div className="py-1"><LookPick tint={g.tint} sign={g.sign} onPick={(l) => onFolder(g.v, l, name)} /><MenuItem onClick={() => { close(); setNaming({ id: g.v, text: g.name }) }}>{y('Change its name')}</MenuItem><MenuItem danger onClick={() => { close(); if (on) onAt(null); onFolder(g.v, { gone: true }, name) }}>{y('Delete the folder: its papers stay')}</MenuItem></div>}</Pop></span>}
        </li>) })}</ul>
      {way === 'hand' && (making === null ? <button type="button" onClick={() => setMaking('')} className={`${line(false)} text-[var(--text-dim)]`}><FolderPlus aria-hidden size={16} strokeWidth={1.8} className="shrink-0" />{y('New folder')}</button>
        : <form className="px-1 pt-1" onSubmit={(e) => { e.preventDefault(); if (making.trim()) onNew(making.trim()); setMaking(null) }}><TextField label={y('Name of the folder')} value={making} onChange={setMaking} autoFocus maxLength={80} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setMaking(null) } }} onBlur={() => { if (!making.trim()) setMaking(null) }} /></form>)}
      {way === 'hand' && order.folders.length > 0 && <p className="hidden sm:block px-2 pt-1 text-[12px] text-[var(--text-faint)]">{y('Drag the papers to a folder.')}</p>}
    </nav>
  )
}
