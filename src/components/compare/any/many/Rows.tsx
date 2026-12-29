// What is not the same: first in how many ways, each with its number and its
// band; and inside, the pieces, the ones that read the same in one row.

import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { patternsOf, type Against, type Pattern } from '../../../../lib/compare/any/many'
import { cellIn, type Row } from '../../../../lib/compare/any/many-run'
import type { useRevisionText } from '../../useRevisionText'
import { changeText } from '../said'
import { useA, type At } from '../strings'
import Band from './Band'
import { toldText } from './look'
import { useM, type M } from './strings'

const FIRST = 12, MORE = 200
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)]'
type Text = ReturnType<typeof useRevisionText>
/** One row, or several that would read the same. */
export interface Alike { id: string; list: Row[] }
export interface Way extends Omit<Pattern, 'rows'> { rows: Row[]; alike: Alike[] }

export interface RowsProps {
  /** Letters of the frame too: rooms, storeys. */
  rows: readonly Row[]; names: readonly string[]; against: Against; text: Text
  /** Columns beside the words, or a band under them. */
  wide: boolean
  chosen: string | null; onChoose: (a: Alike | null) => void
  /** With several models, each piece says which one it is of. */
  several: boolean
  open: ReadonlySet<string>; onOpen: (key: string) => void
}

/** What a piece says in a version, in a few words; '' when it is the one it is measured against. */
export function cellText(m: M, a: At, text: Text, r: Row, col: number, against: Against): { text: string; dim: boolean; full?: string } {
  const c = cellIn(r, col, against), { t } = m
  switch (c.is) {
    case 'base': return { text: t('As it is here'), dim: true }
    case 'same': return { text: t('the same'), dim: true }
    case 'away': return { text: t('not there'), dim: true }
    case 'new': return { text: t('new'), dim: false }
    case 'gone': return { text: t('gone'), dim: false }
    case 'no-model': return { text: t('its model was not there'), dim: true }
    case 'unread': return { text: t('its file could not be read'), dim: false }
    case 'dark': return { text: c.why === 'shape' ? t('its shape could not be measured') : t('not known'), dim: false }
    case 'other': {
      if (!c.change) return { text: (text.t as unknown as (k: string) => string)(`rc.kind.${c.kind}`), dim: false }
      const full = changeText(a, text, c.change)
      // The name of the group of data is for who asks for it.
      const more = c.change.kinds.length - 1
      return { text: `${full.replace(/^Pset_\w+\./, '')}${more > 0 ? ` +${more}` : ''}`, full: [full, ...c.change.kinds.slice(1).map((k) => (text.t as unknown as (x: string) => string)(`rc.kind.${k}`))].join(' · '), dim: false }
    }
  }
}

const RANK = ['removed', 'added', 'type_changed', 'reshaped', 'moved', 'relations_changed', 'properties_changed']
/** The ways that the pieces go, and in each the ones that read the same together, what changes most first. */
export function useWays(rows: readonly Row[], against: Against, say: (r: Row, col: number) => string, cols: number): Way[] {
  return useMemo(() => patternsOf(rows.map((r) => ({ ...r, mark: r.whole, row: r }))).map((p): Way => {
    const by = new Map<string, Alike>(), list = (p.rows as unknown as Array<{ row: Row }>).map((x) => x.row)
    for (const r of list) {
      const k = JSON.stringify([r.part.stream, r.el.n.replace(/[\s:._-]*\d+$/, ''), r.el.c, r.el.storey ?? '', ...Array.from({ length: cols }, (_, c) => say(r, c))])
      const had = by.get(k); if (had) had.list.push(r); else by.set(k, { id: `${r.part.stream}|${r.key}`, list: [r] })
    }
    const rank = (r: Row): number => Math.min(...Array.from({ length: cols }, (_, c) => { const x = cellIn(r, c, against); return x.is === 'gone' ? 0 : x.is === 'new' ? 1 : x.is === 'other' ? RANK.indexOf(x.kind) : 9 }))
    const order = new Map([...by.values()].map((x) => [x.id, rank(x.list[0])]))
    return { ...p, rows: list, alike: [...by.values()].sort((x, y) => order.get(x.id)! - order.get(y.id)! || y.list.length - x.list.length || x.list[0].el.n.localeCompare(y.list[0].el.n, undefined, { numeric: true })) }
  }), [rows, against, say, cols])
}

export default function Rows(p: RowsProps & { ways: readonly Way[] }) {
  const m = useM(), a = useA(), { names, wide } = p, n = names.length, [more, setMore] = useState<Record<string, number>>({}), [inside, setInside] = useState<ReadonlySet<string>>(new Set())
  const grid = wide ? { gridTemplateColumns: `minmax(240px, 1.1fr) repeat(${n}, minmax(0, 1fr))` } : undefined
  const piece = (x: Alike, one?: Row): React.ReactNode => {
    const r = one ?? x.list[0], count = one ? 1 : x.list.length, id = one ? `${x.id}/${one.key}` : x.id, on = p.chosen === id, cells = names.map((_, c) => cellText(m, a, p.text, r, c, p.against))
    const name = r.el.n || p.text.className(r.el.c), many = !one && count > 1
    return (
      <li key={id} data-piece={r.el.n}>
        <button type="button" data-line data-row={id} aria-pressed={on} onClick={() => { p.onChoose(on ? null : one ? { id, list: [one] } : x); if (many) setInside((s) => { const l = new Set(s); if (l.has(x.id)) l.delete(x.id); else l.add(x.id); return l }) }}
          className={`w-full text-left min-h-[44px] py-2 pr-4 ${wide ? 'pl-4' : one ? 'pl-14' : 'pl-10'} ${wide ? 'grid gap-x-[3px] items-start' : 'block'} ${on ? 'bg-[var(--chosen)]' : 'hover:bg-[var(--point)]'} ${ring}`} style={grid}>
          <span className={`block min-w-0 pr-3 ${wide ? (one ? 'pl-10' : 'pl-6') : ''}`}>
            <span className="block text-[13px] [overflow-wrap:anywhere]">{many ? m.t('{{name}} and {{n}} more', { name, n: count - 1 }) : name}</span>
            <span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[p.several && r.part.name, r.el.n && p.text.className(r.el.c), r.el.storey].filter(Boolean).join(' · ')}</span>
          </span>
          {wide ? cells.map((c, i) => <span key={i} title={c.full} className={`block min-w-0 pr-3 text-[13px] [overflow-wrap:anywhere] ${c.dim ? 'text-[var(--text-dim)]' : ''}`}>{c.text}</span>)
            : <span className="block mt-0.5 text-[12px]">{cells.map((c, i) => (c.dim ? null : <span key={i} className="block [overflow-wrap:anywhere]"><span className="text-[var(--text-dim)]">{names[i]}: </span>{c.text}</span>))}</span>}
        </button>
        {many && (inside.has(x.id) || !!p.chosen?.startsWith(`${x.id}/`)) && <ul>{x.list.slice(0, more[x.id] ?? 30).map((r1) => piece(x, r1))}{x.list.length > (more[x.id] ?? 30) && <li>{next(x.id, x.list.length - (more[x.id] ?? 30), 30, 'pl-14')}</li>}</ul>}
      </li>
    )
  }
  const next = (key: string, left: number, from: number, pad: string): React.ReactNode => <button type="button" onClick={() => setMore((s) => ({ ...s, [key]: (s[key] ?? from) + MORE }))} className={`w-full min-h-[44px] ${pad} pr-4 text-left text-[13px] text-[var(--accent-text)] ${ring}`}>{a('Show more ({{n}})', { n: p.text.num(left) })}</button>
  return (
    <ul data-testid="many-ways">
      {p.ways.map((w) => {
        const on = p.open.has(w.key), said = toldText(m, w, w.rows.length, names)
        return (
          <li key={w.key} data-way={w.key} className="border-t border-[var(--hair)]">
            <button type="button" data-line aria-expanded={on} onClick={() => p.onOpen(w.key)} className={`w-full text-left min-h-[44px] px-4 py-2.5 ${wide ? 'grid gap-x-[3px] items-center' : 'block'} hover:bg-[var(--point)] ${ring}`} style={grid}>
              <span className="flex items-start gap-2 min-w-0 pr-3"><ChevronRight aria-hidden size={14} className={`shrink-0 mt-[3px] text-[var(--text-dim)] motion-safe:transition-transform ${on ? 'rotate-90' : ''}`} /><span className="text-[13px] font-medium [overflow-wrap:anywhere]">{said}</span></span>
              <Band mark={w.key === 'little' ? w.mark : w.key} className={wide ? 'col-start-2 -col-end-1' : 'mt-1.5 ml-[22px]'} />
            </button>
            {on && <ul className="pb-2">{w.alike.slice(0, more[w.key] ?? FIRST).map((x) => piece(x))}{w.alike.length > (more[w.key] ?? FIRST) && <li>{next(w.key, w.alike.length - (more[w.key] ?? FIRST), FIRST, 'pl-10')}</li>}</ul>}
          </li>
        )
      })}
    </ul>
  )
}
