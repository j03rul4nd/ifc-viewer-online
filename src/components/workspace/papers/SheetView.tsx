// A table read whole. Its rows are in the thread that opened it: here there are
// only the ones that are seen, and a hundred thousand of them move as fifty do.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MOST_HITS, type Leaf, type LeafAsk } from '../../../lib/workspace/tables/leaf'
import { leafAt } from '../../../lib/workspace/tables/run'
import { wsLocale } from '../i18n'
import { fmtInt, Skeleton } from '../ui'
import { whyText } from './Face'
import { usesComma } from '../attach/table/asking'
import { cut, type ViewProps } from './find'
import { useY } from './strings'

const ROW = 28, STEP = 200
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus-ring)]'

export default function SheetView({ id, name, find, at, onHits }: ViewProps) {
  const y = useY(), [book, setBook] = useState<Leaf | null>(null), [no, setNo] = useState(''), [sheet, setSheet] = useState(0), [top, setTop] = useState(0), [high, setHigh] = useState(600), [, more] = useState(0), [cell, setCell] = useState<{ r: number; c: number; v: string } | null>(null)
  const box = useRef<HTMLDivElement>(null), parts = useRef(new Map<string, string[][] | 'coming'>()), [hits, setHits] = useState<{ q: string; sheet: number; l: Array<[number, number]>; n: number }>({ q: '', sheet: 0, l: [], n: 0 })
  const ask = useCallback(async (a: Omit<LeafAsk, 'file' | 'comma'>): Promise<Leaf | null> => { const r = await leafAt({ ...a, comma: usesComma(wsLocale()), file: { id, name } }).catch(() => null); if (r?.ok) return r.value; setNo(y('The file is damaged: it cannot be opened.')); if (r) setNo(whyText(y, r.why === 'locked' ? 'password' : r.why === 'other' ? 'broken' : r.why)); return null }, [id, name, y])
  useEffect(() => { let on = true; parts.current.clear(); setBook(null); setNo(''); setSheet(0); setCell(null); void ask({ do: 'book' }).then((b) => { if (on && b) { setBook(b); setSheet(Math.max(0, b.sheets?.findIndex((s) => s.read > 0) ?? 0)) } }); return () => { on = false } }, [ask])
  const s = book?.sheets?.[sheet], head = s && s.head > 0 ? s.head : 0, total = s ? s.read : 0
  const wide = useMemo(() => s?.widths.map((n) => Math.min(380, Math.max(56, Math.round(n * 7.9 + 24)))) ?? [], [s])
  const from = Math.max(0, Math.floor(top / ROW) - 8), to = Math.min(total, Math.ceil((top + high) / ROW) + 8)
  useEffect(() => {
    if (!s) return
    for (let k = Math.floor(from / STEP); k <= Math.floor(Math.max(0, to - 1) / STEP); k++) { const key = `${sheet}|${k}`; if (parts.current.has(key)) continue; parts.current.set(key, 'coming'); void ask({ do: 'rows', sheet, from: k * STEP, to: (k + 1) * STEP }).then((l) => { if (l?.rows) { parts.current.set(key, l.rows); more((n) => n + 1) } else parts.current.delete(key) }) }
    if (parts.current.size > 60) for (const k of [...parts.current.keys()].slice(0, 20)) if (parts.current.get(k) !== 'coming') parts.current.delete(k)
    if (head && !parts.current.has(`${sheet}|0`)) { parts.current.set(`${sheet}|0`, 'coming'); void ask({ do: 'rows', sheet, from: 0, to: STEP }).then((l) => { if (l?.rows) { parts.current.set(`${sheet}|0`, l.rows); more((n) => n + 1) } }) }
  }, [s, sheet, from, to, head, ask])
  const rowAt = (i: number): string[] | null => { const p = parts.current.get(`${sheet}|${Math.floor(i / STEP)}`); return Array.isArray(p) ? p[i % STEP] ?? [] : null }
  useLayoutEffect(() => { const b = box.current; if (!b) return; const o = new ResizeObserver(() => setHigh(b.clientHeight)); o.observe(b); setHigh(b.clientHeight); return () => o.disconnect() }, [!!s]) // eslint-disable-line react-hooks/exhaustive-deps -- when there is a table to measure
  useEffect(() => { if (box.current) box.current.scrollTop = 0; setTop(0); setCell(null) }, [sheet])
  useEffect(() => { let on = true; if (!s || !find.trim()) { setHits({ q: '', sheet, l: [], n: 0 }); onHits({ n: 0 }); return } onHits({ n: 0, busy: [0, 1] }); void ask({ do: 'find', sheet, text: find }).then((r) => { if (on && r) { setHits({ q: find, sheet, l: r.hits ?? [], n: r.n ?? 0 }); onHits({ n: r.n ?? 0 }) } }); return () => { on = false } }, [find, sheet, s]) // eslint-disable-line react-hooks/exhaustive-deps -- the rest does not change what is found
  const here = hits.l[Math.min(at, hits.l.length - 1)]
  useEffect(() => { const b = box.current; if (!b || !here) return; const x = wide.slice(0, here[1]).reduce((a, w) => a + w, 48); b.scrollTo({ top: Math.max(0, here[0] * ROW - b.clientHeight / 2), left: x + (wide[here[1]] ?? 0) > b.scrollLeft + b.clientWidth || x - 60 < b.scrollLeft ? Math.max(0, x - 120) : b.scrollLeft }) }, [here, wide])
  if (no) return <p role="alert" className="p-6 text-[13px]">{no}</p>
  if (!book || !s) return <div className="p-6"><Skeleton rows={8} /></div>
  const all = wide.reduce((a, w) => a + w, 48), headRows = Array.from({ length: head }, (_, i) => rowAt(i)), rows = Array.from({ length: Math.max(0, to - Math.max(from, head)) }, (_, i) => Math.max(from, head) + i)
  const line = (r: string[] | null, i: number, isHead: boolean): React.ReactNode => <>
    <span className="pp-head pp-ink-2 pp-line sticky left-0 z-[1] shrink-0 w-[48px] border-r px-1 text-right text-[12px] tabular-nums leading-[28px] select-none" aria-hidden>{i + 1}</span>
    {wide.map((w, c) => { const v = r?.[c] ?? '', on = !isHead && here && here[0] === i && here[1] === c; return (
      <span key={c} role={isHead ? 'columnheader' : 'cell'} onClick={v ? () => setCell({ r: i, c, v }) : undefined} style={{ width: w }} className={`pp-line shrink-0 truncate border-r px-2 leading-[28px] ${isHead ? 'font-semibold' : ''} ${s.numbers[c] ? 'text-right tabular-nums' : ''} ${on ? 'pp-hit-on' : ''} ${cell?.r === i && cell.c === c ? 'outline outline-2 -outline-offset-2 outline-[var(--pp-from)]' : ''}`}>
        {hits.q && v ? cut(v, hits.q).map((x, k) => (x.hit ? <mark key={k} className="pp-hit text-inherit">{x.t}</mark> : x.t)) : v}</span>) })}</>
  return (
    <div className="flex h-full min-h-0 flex-col">
      {(book.sheets!.length > 1 || !!book.hidden?.length) && <div role="tablist" aria-label={y('Sheets')} className="flex shrink-0 gap-1 overflow-x-auto px-3 py-1.5">{book.sheets!.map((x, i) => <button key={i} type="button" role="tab" aria-selected={i === sheet} onClick={() => setSheet(i)} className={`shrink-0 h-[44px] sm:h-[28px] max-w-[220px] truncate rounded-[6px] px-2.5 text-[13px] ${i === sheet ? 'bg-[var(--chosen)] font-medium' : 'text-[var(--text-dim)] hover:bg-[var(--point)]'} ${ring}`}>{x.name || y('Sheet {{n}}', { n: i + 1 })}</button>)}</div>}
      <div ref={box} data-testid="sheet-view" data-own-keys tabIndex={0} role="table" aria-label={s.name || name} aria-rowcount={s.total} onScroll={(e) => setTop(e.currentTarget.scrollTop)} className={`pp-sheet flex-1 min-h-0 overflow-auto text-[13px] ${ring}`}>
        <div className="relative" style={{ width: all, height: total * ROW }}>
          {head > 0 && <div className="pp-head sticky top-0 z-[2]">{headRows.map((r, i) => <div key={i} role="row" className="pp-line flex border-b" style={{ height: ROW }}>{line(r, i, true)}</div>)}</div>}
          {rows.map((i) => <div key={i} role="row" aria-rowindex={i + 1} className="pp-line absolute left-0 flex border-b" style={{ top: i * ROW, height: ROW }}>{line(rowAt(i), i, false)}</div>)}
        </div>
      </div>
      <div className="shrink-0 border-t border-[var(--hair)] px-3 py-1.5 max-md:px-[64px] max-md:text-center text-[12px] text-[var(--text-dim)]">
        {cell ? <p className="max-h-[88px] overflow-auto text-[13px] text-[var(--text)] [overflow-wrap:anywhere]" data-testid="cell-whole"><span className="text-[var(--text-dim)]">{y('Row {{n}}', { n: fmtInt(cell.r + 1) })}: </span>{cell.v}</p>
          : <p>{[y('{{n}} rows', { n: fmtInt(Math.max(0, s.total - s.head)) }), y('{{n}} columns', { n: fmtInt(s.columns) }), s.read < s.total && y('Only the first {{n}} are shown', { n: fmtInt(s.read) }), s.unsaved > 0 && y('{{n}} formulas without a saved value: their cell is empty here', { n: fmtInt(s.unsaved) }), !!book.hidden?.length && y('Hidden sheets, not shown: {{names}}', { names: book.hidden.slice(0, 3).join(', ') }), hits.n > MOST_HITS && y('Only the first {{n}} are marked', { n: fmtInt(MOST_HITS) })].filter(Boolean).join(' · ')}</p>}
      </div>
    </div>
  )
}
