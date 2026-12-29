// One paper in the page: its face and its name, or one line of a list. Ticked
// with its box, with Ctrl or Shift, or by dragging a box around several.

import { memo, useRef } from 'react'
import { Pin, Star, TriangleAlert } from 'lucide-react'
import type { Label } from '../../../lib/workspace/papers/order'
import { grows } from '../kit/grow'
import { shortDay } from '../dates'
import Face, { kindName, sizeText } from './Face'
import { LabelMark, SignIcon } from './Marks'
import type { Paper } from './model'
import Name, { type NameHandle } from './Name'
import { useY } from './strings'
import { amountText, kindWord } from './words'

export interface CardActs { open: (id: string) => void; tick: (id: string, on: boolean, range: boolean) => void; name: (id: string, typed: string, was: string) => void; star: (id: string, on: boolean) => void; drag: (id: string, e: React.DragEvent) => void }
interface Props { x: Paper; labels: readonly Label[]; ticked: boolean; /** Another one here has this name: when it came, and who brought it. */ twin?: string; /** Where it says what is looked for. */ where?: string; /** Some are ticked: a press ticks. */ some: boolean; acts: CardActs; row?: boolean; asked?: boolean; menu: (x: Paper) => React.ReactNode }
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

function Card({ x, labels, twin, where, ticked, some, acts, row, asked, menu }: Props) {
  const y = useY(), { p, i, k } = x, name = useRef<NameHandle>(null), its = labels.filter((l) => i.labels.includes(l.id)), d = i.data, doubt = [d.supplier, d.number, d.day, d.total ?? d.net].some((v) => v?.doubt)
  const press = (e: React.MouseEvent): void => { if (e.shiftKey) acts.tick(p.id, true, true); else if (some || e.ctrlKey || e.metaKey) acts.tick(p.id, !ticked, false); else acts.open(p.id) }
  const keys = (e: React.KeyboardEvent): void => { if (e.key === 'F2') { e.preventDefault(); name.current?.edit() } else if (e.key === ' ' && e.target === e.currentTarget) { e.preventDefault(); acts.tick(p.id, !ticked, e.shiftKey) } }
  const tick = <label className={`grid h-[44px] w-[44px] sm:h-[28px] sm:w-[28px] shrink-0 place-items-center ${row ? '-ml-2 sm:ml-0' : 'absolute left-0 top-0 z-[2] sm:left-1 sm:top-1 rounded-[6px]'} ${ticked || some ? '' : 'k-onrow max-sm:hidden'} ${row ? '' : 'bg-[var(--surface)]'}`}><input type="checkbox" checked={ticked} aria-label={y('Choose {{name}}', { name: i.name })} onChange={(e) => acts.tick(p.id, e.target.checked, !!(e.nativeEvent as MouseEvent).shiftKey)} /></label>
  const star = <button type="button" aria-pressed={i.star} aria-label={i.star ? y('Take off my star') : y('Put my star')} title={i.star ? y('Take off my star') : y('Put my star')} onClick={() => acts.star(p.id, !i.star)} className={`grid h-[44px] w-[34px] sm:h-[28px] sm:w-[28px] shrink-0 place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] ${i.star ? '' : 'k-onrow'} ${ring}`}><Star aria-hidden size={15} strokeWidth={1.8} fill={i.star ? 'currentColor' : 'none'} /></button>
  const mark = <>{i.pin && <Pin aria-label={y('Pinned for all')} size={13} strokeWidth={1.9} className="shrink-0 text-[var(--text-dim)]" />}{(i.sign || i.tint) && <SignIcon sign={i.sign} tint={i.tint} size={14} />}</>
  const face = (cls: string): React.ReactNode => <button type="button" {...grows(`paper|${p.id}`)} data-face-of={p.id} aria-label={y('Open {{name}}', { name: i.name })} onClick={press} onKeyDown={keys} className={`relative block shrink-0 overflow-hidden rounded-[6px] text-left shadow-[0_0_0_1px_var(--hair)] ${ticked ? '!shadow-[0_0_0_2px_var(--accent)]' : ''} ${cls} ${ring}`}><Face p={{ id: p.id, name: p.name }} k={k} small={row} /></button>
  const amount = amountText(y, d), is = kindWord(y, d), said = where && <span data-testid="found-in" className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{where}</span>, warn = doubt && <TriangleAlert aria-label={y('Something in it could be read in two ways')} size={13} className="shrink-0 text-[var(--warn)]" />
  if (row) return (
    <li data-paper={p.id} data-row-of draggable onDragStart={(e) => acts.drag(p.id, e)} className={`flex items-center gap-2.5 rounded-[8px] py-1.5 sm:px-1.5 ${ticked || asked ? 'bg-[var(--chosen)]' : 'hover:bg-[var(--point)]'}`}>
      {tick}{face('h-[44px] w-[34px]')}
      <span className="min-w-0 flex-1 text-[13px]"><span className="flex items-center gap-1.5">{mark}<Name ref={name} name={i.name} onOpen={() => acts.open(p.id)} onName={(t, was) => acts.name(p.id, t, was)} className="font-medium" /></span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-[var(--text-dim)]">{(is || d.number) && <span className="hidden truncate lg:inline tabular-nums">{[is, d.number?.v].filter(Boolean).join(' ')}</span>}<span className="line-clamp-2 lg:hidden">{[is, d.supplier?.v, d.number?.v, d.day && shortDay(d.day.v), amount].filter(Boolean).join(' · ') || kindName(p.name)}</span>{twin && <span className="truncate">{twin}</span>}{i.old && <span className="shrink-0">{y('There is a newer one')}</span>}{x.under > 0 && <span className="shrink-0">{y('The valid one. Older: {{n}}', { n: x.under })}</span>}{its.map((l) => <LabelMark key={l.id} l={l} />)}</span>{said}</span>
      <span className="hidden lg:block w-[168px] truncate text-[13px]" title={d.supplier?.v}>{d.supplier?.v}</span><span className="hidden lg:block w-[96px] truncate text-[13px] tabular-nums">{d.day && shortDay(d.day.v)}</span><span className="hidden lg:flex w-[128px] items-center justify-end gap-1 text-right text-[13px] tabular-nums">{warn}{amount}</span>
      <span className="flex shrink-0 items-center">{star}{menu(x)}</span>
    </li>)
  // What the browser skips off screen also shuts in what is fixed: with its menu open the card is whole, or the menu went out of the screen.
  return (
    <li data-paper={p.id} data-row-of draggable onDragStart={(e) => acts.drag(p.id, e)} className={`relative min-w-0 rounded-[8px] p-1.5 ${ticked || asked ? 'bg-[var(--chosen)]' : 'hover:bg-[var(--point)]'} [content-visibility:auto] [contain-intrinsic-size:auto_300px] has-[[aria-expanded=true]]:[content-visibility:visible]`}>
      {tick}{face('w-full aspect-[5/6]')}
      <div className="mt-1.5 text-[13px]">
        <span className="flex items-start gap-1.5">{(i.pin || i.sign || i.tint) && <span className="mt-[3px] flex gap-1">{mark}</span>}<Name ref={name} name={i.name} lines={2} onOpen={() => acts.open(p.id)} onName={(t, was) => acts.name(p.id, t, was)} className="font-medium leading-[18px]" /></span>
        {d.supplier && <span className="mt-0.5 block truncate text-[12px] text-[var(--text-dim)]">{d.supplier.v}</span>}
        <span className="flex items-center gap-1 text-[12px] text-[var(--text-dim)] tabular-nums"><span className="line-clamp-2">{[is, d.day && shortDay(d.day.v), amount].filter(Boolean).join(' · ') || [kindName(p.name), sizeText(y, k)].filter(Boolean).join(' · ')}</span>{warn}</span>
        {said}
        {twin && <span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{twin}</span>}
        {i.old && <span className="block text-[12px]">{y('There is a newer one')}</span>}
        {x.under > 0 && <span className="block text-[12px]">{y('The valid one. Older: {{n}}', { n: x.under })}</span>}
        {its.length > 0 && <span className="mt-1 flex flex-wrap gap-1">{its.slice(0, 3).map((l) => <LabelMark key={l.id} l={l} />)}{its.length > 3 && <span className="text-[12px] text-[var(--text-dim)]">+{its.length - 3}</span>}</span>}
      </div>
      <span className={`absolute right-1.5 top-1.5 z-[2] flex rounded-[6px] sm:right-2.5 sm:top-2.5 ${i.star ? 'bg-[var(--surface)]' : 'k-onrow bg-[var(--surface)]'}`}><span className="max-sm:hidden">{star}</span>{menu(x)}</span>
    </li>)
}
export default memo(Card)
