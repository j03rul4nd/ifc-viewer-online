// The first sentence, what has to be known before trusting it, and at the end
// what was not compared. What could not be read or measured is never "the same".

import type { RefObject } from 'react'
import type { Column, PartMany } from '../../../../lib/compare/any/many-run'
import type { useRevisionText } from '../../useRevisionText'
import { truths, unreadText } from '../said'
import { many, type At } from '../strings'
import { listOf, toldText } from './look'
import type { Way } from './Rows'
import type { M } from './strings'
import type { GotMany } from './useMany'
import type { Chosen } from './useSet'

type Text = ReturnType<typeof useRevisionText>
export interface Sums { all: number; same: number; dark: number; /** In how many versions the model that is in the fewest could be looked at. */ least: number }
export const sumsOfParts = (parts: readonly PartMany[]): Sums => parts.reduce((s, p) => (p.many && p.many.apart.length < 1 ? { all: s.all + p.many.all, same: s.same + p.many.same, dark: s.dark + p.many.left.shapeless.length + p.many.left.unknown.length, least: Math.min(s.least, p.cols.length) } : s), { all: 0, same: 0, dark: 0, least: Infinity })

/** "Of 50 pieces, 33 are the same in all 4." */
export function headline(m: M, text: Text, s: Sums, n: number): string {
  const { t } = m, v = { all: text.num(s.all), same: text.num(s.same), n }
  if (!s.all) return t('There are no pieces to compare')
  // One that could not be read, or that was not there yet, is not one where they are the same.
  if (s.least < n) return s.same === s.all ? t('What could be compared is the same: {{all}} pieces', v) : s.same ? t('Of {{all}} pieces, {{same}} are the same in the versions that could be compared', v) : t('Of {{all}} pieces, none is the same in the versions that could be compared', v)
  if (s.same === s.all) return many(t('The only piece is the same in all {{v}}/The {{n}} pieces are the same in all {{v}}', { v: n, n: v.all }), s.all, m.lang)
  if (s.same + s.dark === s.all) return t('No changes in what could be compared: {{same}} of {{all}} pieces', v)
  return s.same ? t('Of {{all}} pieces, {{same}} are the same in all {{n}}', v) : t('Of {{all}} pieces, none is the same in all {{n}}', v)
}

export default function Said({ m, a, text, title, cols, parts, set, got, ways, names }: { m: M; a: At; text: Text; title: RefObject<HTMLHeadingElement>; cols: readonly Column[]; parts: readonly PartMany[]; set: Chosen; got: GotMany; ways: readonly Way[]; names: readonly string[] }) {
  const { t, lang } = m, n = cols.length, s = sumsOfParts(parts), any = parts.some((p) => p.many), several = set.parts.length > 1, of = (p: PartMany, x: string): string => (several ? `${p.name}: ${x}` : x)
  const apart = parts.flatMap((p) => p.many?.apart.map(([i, j]) => of(p, t('{{a}} and {{b}} do not look like versions of the same work: they share almost no pieces.', { a: names[p.cols[i]], b: names[p.cols[j]] }))) ?? [])
  const h = !set.known ? a('Opening the files…') : n < 2 ? t('There is only one version') : !got.ready && !any ? t('Comparing them…') : !any ? a('There is nothing to compare') : apart.length && !s.all ? t('They are not compared') : headline(m, text, s, n)
  const top = ways[0], about = [...new Set(parts.flatMap((p) => [
    // What is said of each step: moved as a whole, other units, new identifiers.
    ...(p.many ? p.cols.slice(1).flatMap((c, k) => { const x = p.many!.pair(k, k + 1); return x && !x.model.failure ? truths(a, x.model, text.num).info.map((y) => of(p, `${names[p.cols[k]]} → ${names[c]}: ${y}`)) : [] }) : []),
    ...(p.still && !several ? [t('They are the very same file.')] : []),
    ...(p.missing.length && p.cols.length > 1 ? [t('{{model}} was not there in {{v}}: its pieces are not counted as new.', { model: p.name || names[0], v: listOf(lang, p.missing.map((c) => names[c])) })] : []),
    ...(p.only !== undefined ? [t('{{model}} is only in {{v}}, so it is not compared.', { model: p.name || names[0], v: names[p.cols[0]] })] : []),
  ]))]
  const warn = [...apart, ...parts.flatMap((p) => [
    ...(p.many ? p.cols.slice(1).flatMap((c, k) => { const x = p.many!.pair(k, k + 1); return x && !x.model.failure ? truths(a, x.model, text.num).warn.map((y) => of(p, `${names[p.cols[k]]} → ${names[c]}: ${y}`)) : [] }) : []),
    ...(p.gaps.length ? [of(p, a('Nobody compared {{labels}} with the version before, and the identifiers changed on the way: elements were recognised by their shape alone.', { labels: p.gaps.join(', ') }))] : []),
  ])]
  const bad = parts.flatMap((p) => p.unread.map((u) => of(p, unreadText(a, u.v.name, u.why))))
  return (
    <div className="px-4 pt-6 pb-1 max-w-[820px]">
      <h1 id="many-title" ref={title} tabIndex={-1} aria-live="polite" data-testid="many-headline" className="text-[20px] leading-tight font-semibold tracking-[-0.01em] outline-none">{h}{/[.…]$/.test(h) ? '' : '.'}</h1>
      {top && <p data-testid="many-most" className="mt-1.5 text-[15px]">{ways.slice(0, 2).map((w) => `${toldText(m, w, w.rows.length, names)}.`).join(' ')}{s.dark > 0 ? ` ${many(t('{{n}} could not be compared./{{n}} could not be compared.'), s.dark, lang)}` : ''}</p>}
      {n < 2 && set.known && <p className="mt-2 text-[var(--text-dim)]">{t('With another version, what is different will be here.')}</p>}
      {!set.dated && <p className="mt-1.5 text-[var(--text-dim)]">{a('The files do not say which one is older.')}</p>}
      {bad.map((x) => <p key={x} role="alert" className="mt-2 text-[var(--danger)] [overflow-wrap:anywhere]">{x}</p>)}
      {warn.map((x) => <p key={x} role="alert" className="mt-2 rounded-[8px] bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] px-3 py-2">{x}</p>)}
      {about.map((x) => <p key={x} className="mt-1.5 text-[var(--text-dim)] [overflow-wrap:anywhere]">{x}</p>)}
      {!got.ready && set.known && n > 1 && <div role="status" className="mt-3 max-w-[420px]"><p className="text-[var(--text-dim)]">{got.waiting.length && several ? t('Reading {{name}}', { name: got.waiting[0].name }) : a('Reading the elements and their shape.')}</p><div className="mt-2 h-1 rounded-full bg-[var(--soft-2)] overflow-hidden" role="progressbar" aria-valuenow={got.pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-[var(--accent)] motion-safe:transition-[width]" style={{ width: `${Math.max(3, got.pct)}%` }} /></div></div>}
    </div>
  )
}

export function leftLines(m: M, a: At, text: Text, parts: readonly PartMany[], several: boolean): Array<{ text: string; names: string[] }> {
  const { t } = m, list = (l: ReadonlyArray<{ el: { n: string; c: string } }>): string[] => [...new Set(l.map((r) => r.el.n || text.className(r.el.c)))].slice(0, 8)
  return parts.flatMap((p) => {
    const x = p.many?.left, of = (s: string): string => (several ? `${p.name}: ${s}` : s); if (!x) return []
    return [
      ...(x.shapeless.length ? [{ text: of(a('Without a shape that can be measured: {{n}}', { n: text.num(x.shapeless.length) })), names: list(x.shapeless) }] : []),
      ...(x.unknown.length ? [{ text: of(t('It is not known which piece they are in another version: {{n}}', { n: text.num(x.unknown.length) })), names: list(x.unknown) }] : []),
      ...(x.noId ? [{ text: of(a('Without an identifier, or with one that is repeated: {{n}}', { n: text.num(x.noId) })), names: [] }] : []),
      ...(x.unreadable ? [{ text: of(a('Lines of the file that could not be read: {{n}}', { n: text.num(x.unreadable) })), names: [] }] : []),
      ...(x.redrawn ? [{ text: of(a('Same size, but drawn in another way: {{n}}', { n: text.num(x.redrawn) })), names: [] }] : []),
    ]
  })
}
export function NotCompared({ m, a, text, parts, several }: { m: M; a: At; text: Text; parts: readonly PartMany[]; several: boolean; names: readonly string[] }) {
  const l = leftLines(m, a, text, parts, several); if (!l.length) return null
  return (
    <section data-testid="many-left" className="px-4 py-4 border-t border-[var(--hair)]">
      <h2 className="text-[15px] font-semibold">{a('Not compared')}</h2>
      <ul className="mt-1 grid gap-1 text-[var(--text-dim)]">{l.map((x) => <li key={x.text} className="[overflow-wrap:anywhere]">{x.text}{x.names.length > 0 && <span className="text-[var(--text)]"> ({x.names.join(', ')}{x.names.length === 8 ? '…' : ''})</span>}</li>)}</ul>
    </section>
  )
}
