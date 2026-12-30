// The board: four columns, or the steps of the company over them (theirs/steps), and a card says its title and one line. It is dragged,
// moved with the keyboard or, in a phone, sent from its menu. Only one column is
// seen at a time there. An empty column takes little room until something comes.

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, Plus } from 'lucide-react'
import { columns, counts, issueIn, rankAt, workIn, type Entry } from '../../../../lib/workspace/work/work-all'
import type { Change } from '../../../../lib/workspace/work/write'
import { MenuItem, Pop } from '../../Pop'
import Count from '../../kit/Count'
import { carry, type Carrying } from '../../kit/carry'
import { moves } from '../../kit/hand'
import Track, { part } from '../../kit/Track'
import { useMay } from '../../together/may'
import { fmtInt, inputClass, Quiet } from '../../ui'
import type { All } from './data'
import { useArrived, useGlide } from './glide'
import { Brief, ColIcon, Finish, movable, ring, small, still, Thumb } from './pick'
import Quick, { type Seed } from './Quick'
import { useA } from './strings'
import { laneOf, toLane, type Lane } from '../../../../lib/workspace/theirs/steps'
import { laneText, useLanes } from '../../theirs/use'

const STEP = 40, FEW = 10
/** The columns of the work, each cut in the steps that are of it. */
function laned(list: readonly Entry[], lanes: readonly Lane[]): Record<string, Entry[]> {
  const of = columns(list), out: Record<string, Entry[]> = Object.fromEntries(lanes.map((l) => [l.id, []]))
  for (const l of Object.values(of)) for (const e of l) out[laneOf(e, lanes).id]!.push(e)
  return out
}

export default function Board({ list, all, openKey, onOpen, oneProject, seed }: { list: readonly Entry[]; all: All; openKey: string | null; onOpen: (key: string) => void; oneProject: boolean; /** What the filter says of what is written here. */ seed?: Seed }) {
  const a = useA(), lanes = useLanes(oneProject ? list[0]?.projectId || seed?.projectId : undefined), ids = useMemo(() => lanes.map((l) => l.id), [lanes]), by = useCallback((id: string): Lane => lanes.find((l) => l.id === id) ?? lanes[0]!, [lanes]), name = (id: string): string => laneText(a, by(id)), cols = useMemo(() => laned(list, lanes), [list, lanes]), [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState<{ col: string; at: number } | null>(null), [more, setMore] = useState<Partial<Record<string, number>>>({}), [seen, setPhone] = useState<string>(() => ids.find((c) => cols[c]!.length) ?? ids[0]!), phone = cols[seen] ? seen : ids[0]!, [writing, setWriting] = useState<string | null>(null), box = useRef<HTMLDivElement>(null)
  useGlide(box, cols)
  const held = useRef<Carrying | null>(null)
  useLayoutEffect(() => held.current?.drawn(), [cols])
  useEffect(() => () => held.current?.stop(), [])
  const follow = useRef<{ key: string; col: string } | null>(null), now = useRef({ cols, all, lanes, by }); now.current = { cols, all, lanes, by }
  // The card that was moved keeps the keyboard, wherever it went.
  useEffect(() => { const f = follow.current; if (!f) return; const b = [...document.querySelectorAll<HTMLElement>(`[data-col=${f.col}] [data-row]`)].find((x) => x.dataset.row === f.key); if (b) { follow.current = null; b.focus() } }, [cols])

  const put = useCallback((e: Entry, col: string, at: number | null): boolean => {
    const { cols: c, all: x, lanes: all4, by: of } = now.current, to = of(col), here = laneOf(e, all4).id, rest = (c[col] ?? []).filter((y) => y.key !== e.key), change: Change = {}
    // An answer about the work of somebody is not given by dropping a card.
    if (to.col !== e.col && !movable(e)) { onOpen(e.key); return false }
    if (col !== here) Object.assign(change, toLane(e, to, all4))
    if (at !== null && to.col !== 'done' && (col !== here || c[col]?.[at]?.key !== e.key)) change.rank = rankAt(rest, Math.min(at, rest.length))
    if (!Object.keys(change).length) return false
    void x.act([[e, change]], col !== here ? a('“{{name}}” is now in {{where}}.', { name: e.title, where: laneText(a, to) }) : undefined)
    return true
  }, [a, onOpen])
  const lift = useCallback((x: PointerEvent, li: HTMLElement): void => {
    if (!box.current) return
    held.current?.stop(); held.current = carry(x, li, { box: box.current, sorted: (id) => now.current.by(id).col === 'done', put: (key, to) => { const e = now.current.all.by.get(key); return !!e && put(e, to.col, to.at) } })
  }, [put])
  const step = useCallback((e: Entry, dx: number, dy: number): void => {
    const { cols: c, lanes: all4, by: of } = now.current, here = laneOf(e, all4).id, col = all4[all4.findIndex((l) => l.id === here) + dx]?.id
    if (dx && col) { if (movable(e) || of(col).col === e.col) { follow.current = { key: e.key, col }; setPhone(col) } put(e, col, null) }
    else if (dy) { const l = c[here] ?? [], at = l.findIndex((x) => x.key === e.key) + dy; if (at >= 0 && at < l.length) { follow.current = { key: e.key, col: here }; put(e, here, at) } }
  }, [put])
  /** Before which card it would fall. */
  const where = (ul: HTMLElement, y: number): number => { const l = [...ul.querySelectorAll<HTMLElement>('[data-card]')].filter((x) => x.dataset.card !== drag); const k = l.findIndex((x) => { const r = x.getBoundingClientRect(); return y < r.top + r.height / 2 }); return k < 0 ? l.length : k }

  return (
    <div data-testid="work-board">
      {/* Four short names are all in sight. Theirs can be many, and long. */}
      {lanes.some((l) => l.name) ? <select aria-label={a('Board')} value={phone} onChange={(x) => setPhone(x.target.value)} className={`${inputClass} md:hidden mb-3 font-medium`}>{ids.map((c) => <option key={c} value={c}>{`${name(c)} (${fmtInt(cols[c]!.filter(counts).length)})`}</option>)}</select> : <Track role="tablist" aria-label={a('Board')} className="md:!hidden mb-3 w-full">
        {ids.map((c) => <button key={c} type="button" role="tab" aria-selected={phone === c} onClick={() => setPhone(c)} data-on={phone === c} className={`${part(phone === c)} !flex-col !gap-0 !min-w-0 !px-1 !whitespace-normal !min-h-[44px] !text-[12px] leading-[14px]`}>{name(c)}<span className="block font-normal"><Count n={cols[c]!.filter(counts).length} /></span></button>)}
      </Track>}
      <div ref={box} className="relative md:flex md:items-stretch md:gap-3 md:overflow-x-auto md:pb-2 md:-mx-1 md:px-1">
        {ids.map((c) => {
          const n = more[c] ?? (by(c).col === 'done' ? FEW : STEP), l = cols[c]!.slice(0, n), rest = drag ? l.filter((x) => x.key !== drag) : l, at = over?.col === c ? over.at : -1, thin = !cols[c]!.length && writing !== c, can = by(c).col === 'todo' || by(c).col === 'doing'
          return (
            <section key={c} aria-label={name(c)} data-col={c} className={`md:data-[over]:!bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] ${phone === c ? '' : 'hidden'} md:block md:rounded-[12px] md:p-2 md:bg-[color-mix(in_srgb,var(--text)_3%,transparent)] motion-safe:transition-[flex-grow,min-width] motion-safe:duration-200 ${thin ? 'md:flex-[0_1_138px] md:min-w-[138px]' : 'md:flex-[1_1_0%] md:min-w-[228px]'} ${at >= 0 ? 'md:!bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]' : ''}`}
              onDragOver={(x) => { if (!drag) return; x.preventDefault(); const k = where(x.currentTarget, x.clientY); setOver((o) => (o?.col === c && o.at === k ? o : { col: c, at: k })) }}
              onDragLeave={(x) => { if (!x.currentTarget.contains(x.relatedTarget as Node | null)) setOver((o) => (o?.col === c ? null : o)) }}
              onDrop={(x) => { if (!drag) return; x.preventDefault(); const e = all.by.get(drag), k = where(x.currentTarget, x.clientY); setDrag(null); setOver(null); if (e) put(e, c, k) }}>
              <div className="hidden md:flex items-center gap-1 min-h-[34px] pl-1.5"><h2 className="flex flex-1 min-w-0 items-center gap-2 text-[13px] font-medium"><ColIcon col={by(c).col} size={15} /><span title={name(c)} className={by(c).name ? 'line-clamp-2 leading-[17px] [overflow-wrap:anywhere]' : 'truncate'}>{name(c)}</span>{cols[c]!.length > 0 && <span className="font-normal text-[var(--text-dim)]"><Count n={cols[c]!.filter(counts).length} /></span>}</h2>
                {can && writing !== c && <button type="button" onClick={() => setWriting(c)} aria-label={a('Write in “{{where}}”', { where: name(c) })} title={a('Write in “{{where}}”', { where: name(c) })} className={`${small} max-md:hidden !min-w-[28px] !h-[28px]`}><Plus aria-hidden size={16} /></button>}</div>
              {can && writing === c && <div className="mt-1 mb-2 max-md:hidden"><Quick small all={all} seed={{ ...seed, col: by(c).col, ...(by(c).name ? { step: c } : {}) }} onLeave={() => setWriting(null)} /></div>}
              <ul className="md:mt-1 min-h-[96px]">
                {l.map((e) => <Card key={e.key} e={e} all={all} on={e.key === openKey} held={drag === e.key} mark={at >= 0 && rest[at]?.key === e.key} project={!oneProject} lanes={lanes} onOpen={onOpen} onHold={setDrag} onLift={lift} onStep={step} onPut={put} />)}
                {at >= rest.length && at >= 0 && <li aria-hidden className="h-[2px] bg-[var(--accent)]" />}
                {!l.length && <li className="md:hidden py-8 text-center text-[13px] text-[var(--text-dim)]">{a('Nothing here.')}</li>}
              </ul>
              {cols[c]!.length > n && <div className="mt-2"><Quiet onClick={() => setMore({ ...more, [c]: n + 100 })}>{a('Show more ({{n}})', { n: fmtInt(cols[c]!.length - n) })}</Quiet></div>}
            </section>)
        })}
      </div>
      <p id="work-board-keys" className="hidden md:block mt-3 text-[12px] text-[var(--text-dim)]">{a('With the keyboard: Shift and the arrows move the card.')}</p>
    </div>
  )
}

const Card = memo(function Card({ e, all, on, held, mark, project, lanes, onOpen, onHold, onLift, onStep, onPut }: { e: Entry; all: All; on: boolean; held: boolean; /** What is dragged would fall before it. */ mark: boolean; project: boolean; lanes: readonly Lane[]; onOpen: (key: string) => void; onHold: (key: string | null) => void; /** Pressed with the mouse: it may be carried. */ onLift: (x: PointerEvent, li: HTMLElement) => void; onStep: (e: Entry, dx: number, dy: number) => void; onPut: (e: Entry, c: string, at: number | null) => unknown }) {
  const a = useA(), { change: may } = useMay(e.projectId), done = e.col === 'done', li = useRef<HTMLLIElement>(null), hand = useRef('')
  useArrived(li, (issueIn(e) ?? workIn(e))?.created)
  return (
    <li ref={li} data-card={e.key} data-glide={e.key} data-cover-card draggable={may} onPointerDown={(x) => { hand.current = x.pointerType; if (x.currentTarget.contains(x.target as Node) && !(x.target as Element).closest('[data-finish]') && may) onLift(x.nativeEvent, x.currentTarget) }} onDragStart={(x) => { if (hand.current !== 'touch' && moves()) { x.preventDefault(); return } x.dataTransfer.effectAllowed = 'move'; x.dataTransfer.setData('text/plain', e.title); onHold(e.key) }} onDragEnd={() => onHold(null)}
      className={`relative pb-2 ${held ? 'opacity-40' : ''} ${mark ? 'before:absolute before:inset-x-0 before:-top-[5px] before:h-[2px] before:bg-[var(--accent)]' : ''}`}>
      <div className={`group relative rounded-[8px] bg-[var(--surface)] ring-1 ${on ? 'ring-[var(--accent)]' : 'ring-[var(--hair)] hover:ring-[var(--border-control)]'} flex items-start`}>
        <span className="pt-0.5"><Finish e={e} all={all} onOpen={() => onOpen(e.key)} size={17} /></span>
        <button type="button" data-row={e.key} aria-current={on || undefined} aria-describedby="work-board-keys" onClick={() => onOpen(e.key)}
          onKeyDown={(x) => { if (!x.shiftKey || x.altKey || x.ctrlKey || x.metaKey) return; const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[x.key]; if (d) { x.preventDefault(); onStep(e, ...d) } }}
          className={`flex-1 min-w-0 min-h-[40px] py-2 pr-2.5 text-left rounded-[6px] ${ring}`}>
          <span className="flex gap-2"><span className={`flex-1 min-w-0 text-[13px] leading-[18px] [overflow-wrap:anywhere] ${done ? 'text-[var(--text-dim)]' : ''}`}>{e.title}</span><Thumb e={e} all={all} /></span>
          <Brief e={e} all={all} project={project} faces />
        </button>
        <span className="shrink-0 p-1 md:absolute md:right-0 md:top-0 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 [&>button]:bg-[var(--surface)]"><Pop label={a('Move “{{name}}”', { name: e.title })} width={200} align="end" button={({ toggle, ref, open }) => <button ref={ref} type="button" onClick={toggle} aria-expanded={open} aria-label={a('Move “{{name}}”', { name: e.title })} title={a('Move')} className={`${small} sm:!min-w-[28px] sm:!h-[28px]`}><ArrowLeftRight aria-hidden size={14} /></button>}>
            {(close) => <div className="py-1">{lanes.map((l) => <MenuItem key={l.id} icon={<ColIcon col={l.col} />} checked={l.id === laneOf(e, lanes).id} onClick={() => { close(); if (l.id !== laneOf(e, lanes).id) onPut(e, l.id, null) }}>{laneText(a, l)}</MenuItem>)}
              {e.col !== 'done' && <div className="mt-1 pt-1 border-t border-[var(--border)]"><MenuItem onClick={() => { close(); onStep(e, 0, -1) }}>{a('Up')}</MenuItem><MenuItem onClick={() => { close(); onStep(e, 0, 1) }}>{a('Down')}</MenuItem></div>}</div>}
          </Pop></span>
      </div>
    </li>
  )
}, still)
