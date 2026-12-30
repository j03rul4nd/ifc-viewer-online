// ─── The client's document, to read it here ──────────────────────────────────
// What was found is marked. A sentence that was missed is marked with the mouse
// or with a click, and becomes a rule that remembers its page.

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { marksOf, type Mark, type Seen } from '../../../../lib/requirements/annex/marks'
import { Dialog, Primary, Quiet } from '../../ui'
import { Find } from './SetsTab'
import { useR } from './rules-i18n'
import { TOPIC_NAMES } from './topic-names'

/** Full stops, semicolons and bullets part the text; "art. 5", "3.2" and "Ifc.Wall" do not. */
export function sentences(page: string): string[] {
  const out: string[] = []
  let from = 0
  for (const m of page.matchAll(/[.;:!?](?=\s+[\p{Lu}¿¡«"•‣▪●·-])|\s(?=[•‣▪●]\s)|(?<=[。；])/gu)) {
    const to = m.index + m[0].length
    if (to - from < 25 || /\b(art|núm|num|nº|no|pág|pag|fig|ap|apdo|sr|dr|z\.b|bzw|bijv|p\.ej|e\.g|i\.e)\.$/i.test(page.slice(Math.max(0, to - 8), to))) continue
    out.push(page.slice(from, to)); from = to
  }
  if (page.slice(from).trim()) out.push(page.slice(from))
  return out
}
const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function DocText({ name, pages, seen, at, onRule, onClose }: { name: string; pages: string[]; seen: Seen[]; /** Page to begin with. */ at: number; onRule: (text: string, page: number) => void; onClose: () => void }) {
  const r = useR(), [page, setPage] = useState(() => Math.min(Math.max(1, at), pages.length)), [q, setQ] = useState(''), [chosen, setChosen] = useState<number[]>([]), [free, setFree] = useState(''), box = useRef<HTMLDivElement>(null)
  // Each paragraph, each row of a table, with its sentences numbered through the page.
  const { parts, starts, blocks } = useMemo(() => {
    const parts: string[] = [], starts: number[] = [], blocks: Array<{ from: number; to: number; row: boolean }> = []
    let line = 0
    for (const b of (pages[page - 1] ?? '').split('\n')) {
      if (b.trim()) {
        const row = b.includes('\u2003'), l = row ? [b] : sentences(b)
        blocks.push({ from: parts.length, to: parts.length + l.length, row })
        let at = line
        for (const s of l) { parts.push(s); starts.push(at); at += s.length }
      }
      line += b.length + 1
    }
    return { parts, starts, blocks }
  }, [pages, page])
  const found = useMemo(() => { const w = fold(q).trim(); return w.length < 2 ? null : pages.flatMap((p, i) => (fold(p).replace(/\s+/g, ' ').includes(w) ? [i + 1] : [])) }, [pages, q])
  const marks = useMemo(() => marksOf(seen, pages[page - 1] ?? '', page), [seen, pages, page])
  const nameOf = (m: Mark): string => (m.what === 'date' ? r('A date') : m.what === 'data' ? r('Name of a piece of data') : r(TOPIC_NAMES[m.what]))
  const go = (n: number): void => { setPage(n); setChosen([]); setFree('') }
  // To what is looked for, or to the first thing that was found on that page.
  useEffect(() => { const b = box.current, m = b?.querySelector<HTMLElement>(q.trim().length > 1 ? 'mark' : 'strong'); b?.scrollTo(0, m ? Math.max(0, m.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 90) : 0) }, [page, q])
  useEffect(() => { if (found?.length && !found.includes(page)) go(found[0]) }, [found]) // eslint-disable-line react-hooks/exhaustive-deps
  const text = free || chosen.slice().sort((a, b) => a - b).map((i) => parts[i].replace(/\s+/g, ' ').trim()).join(' ')
  const next = (d: 1 | -1): number | undefined => { const l = found ?? pages.map((_, i) => i + 1); return d > 0 ? l.find((x) => x > page) : [...l].reverse().find((x) => x < page) }
  const arrow = 'ws-press grid h-[var(--tap,38px)] w-[var(--tap,38px)] place-items-center rounded-[8px] border border-[var(--border)] disabled:opacity-40 sm:h-[34px] sm:w-[34px]'
  return (
    <Dialog size="xl" title={name} onClose={onClose} footer={<><Quiet onClick={onClose}>{r('Close')}</Quiet><Primary disabled={!text} onClick={() => onRule(text.slice(0, 600), page)}><Plus size={14} aria-hidden />{r('Make a rule of this')}</Primary></>}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Find value={q} onChange={setQ} label={r('Search in the document')} />
        <span className="flex items-center gap-1.5 text-[12.5px] tabular-nums">
          <button type="button" className={arrow} aria-label={r('Page before')} disabled={!next(-1)} onClick={() => go(next(-1)!)}><ChevronLeft size={15} aria-hidden /></button>
          <span role="status">{found && !found.length ? r('It is not there') : r('Page {{a}} of {{b}}', { a: page, b: pages.length })}</span>
          <button type="button" className={arrow} aria-label={r('Next page')} disabled={!next(1)} onClick={() => go(next(1)!)}><ChevronRight size={15} aria-hidden /></button>
        </span>
      </div>
      <p className="mb-2 text-[12.5px] text-[var(--text-dim)]">{marks.length ? r('In bold, what we found. Press a sentence that we missed.') : r('Nothing is marked on this page. Press a sentence that we missed.')}</p>
      <div ref={box} className="max-h-[52vh] overflow-y-auto rounded-[10px] border border-[var(--border)] px-4 py-3 text-[13.5px] leading-[1.65] [overflow-wrap:anywhere]"
        onMouseUp={() => { const s = getSelection(), t = s && !s.isCollapsed && box.current?.contains(s.anchorNode) ? s.toString().replace(/\s+/g, ' ').trim() : ''; setFree(t.length > 3 ? t : ''); if (t.length > 3) setChosen([]) }}>
        {!parts.length && <p className="text-[var(--text-dim)]">{r('This page has no text.')}</p>}
        {blocks.map((b) => <p key={`${page}-${b.from}`} dir="auto" className={b.row ? 'border-b border-[var(--border)] py-1 whitespace-pre-wrap last:border-0' : 'mb-2.5'}>{parts.slice(b.from, b.to).map((s, k) => {
          const i = b.from + k
          const on = chosen.includes(i)
          return <span key={`${page}-${i}`} role="button" tabIndex={0} aria-pressed={on} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFree(''); setChosen(on ? chosen.filter((x) => x !== i) : [...chosen, i]) } }}
            onClick={() => { if (getSelection()?.isCollapsed === false) return; setFree(''); setChosen(on ? chosen.filter((x) => x !== i) : [...chosen, i]) }}
            className={`cursor-pointer rounded-[4px] ${on ? 'bg-[color-mix(in_srgb,var(--accent)_18%,transparent)]' : 'hover:bg-[var(--surface-2)]'}`}><Marked s={s} at={starts[i]} found={marks} q={q} title={nameOf} />{' '}</span>
        })}</p>)}
      </div>
    </Dialog>
  )
}

/** A sentence, with what was found in it in bold: a mark that goes over two sentences is in both. */
function Marked({ s, at: start, found, q, title }: { s: string; at: number; found: readonly Mark[]; q: string; title: (m: Mark) => string }) {
  const marks: Array<[number, number, string]> = []
  for (const m of found) { const a = Math.max(0, m.from - start), b = Math.min(s.length, m.to - start); if (a < b) marks.push([a, b, title(m)]) }
  const w = fold(q).trim(), f = fold(s)
  // Only while folding keeps the length: with letters that become two, the place would be another.
  if (w.length > 1 && f.length === s.length) for (let i = f.indexOf(w); i >= 0; i = f.indexOf(w, i + w.length)) marks.push([i, i + w.length, ''])
  marks.sort((a, b) => a[0] - b[0])
  const out: Array<string | JSX.Element> = []
  let at = 0
  for (const [a, b, t] of marks) { if (a < at) continue; out.push(s.slice(at, a), t ? <strong key={a} title={t}>{s.slice(a, b)}</strong> : <mark key={a} className="rounded-[3px] bg-[color-mix(in_srgb,var(--warn)_35%,transparent)] text-[var(--text)]">{s.slice(a, b)}</mark>); at = b }
  out.push(s.slice(at))
  return <>{out}</>
}
