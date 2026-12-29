// What proves it. A value is shown as a value, a measure as a measure; the 3D is
// beside it. Two equal pictures would prove nothing.

import { useState, type ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import What from '../../../what/What'
import { versionOf } from './story-of'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { fmtInt } from '../../../ui'
import { listText } from '../clash/strings'
import { classText, sideText, useClashT } from '../viewer/clash-strings'
import { CLASH_COLORS } from '../viewer/colors'
import { sceneOf } from './scene-of'
import { endsInOrder } from '../viewer/ends'
import { useTranslation } from 'react-i18next'
import { ABSENT } from '../../../../../lib/workspace/projects/model'
import { issueMessage } from '../../../../../lib/issue-message'
import { askedText, builtOfItem, builtText, goneText, noun, shortName, unknownText, type Words } from './say'
import { lengthText } from '../../../../../lib/workspace/round/length'
import { own } from '../../../../../lib/workspace/theirs/words'

const big = 'text-[22px] sm:text-[26px] leading-tight font-semibold tracking-[-0.01em] tabular-nums [overflow-wrap:anywhere]'
const small = 'text-[12.5px] leading-[1.5] text-[var(--text-dim)]'

/** Before and now, side by side; long ones, one under the other. */
function Pair({ before, now, tags, long }: { before: ReactNode; now: ReactNode; tags: [string, string]; long?: boolean }) {
  if (long) return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-[16px] leading-[1.4]" data-testid="proof-pair">
      {([[tags[0], before], [tags[1], now]] as const).map(([tag, value], k) => <div key={k} className="contents"><dt className={`pt-[2px] ${small}`}>{tag}</dt><dd className={`[overflow-wrap:anywhere] ${k ? 'font-semibold' : 'text-[var(--text-dim)]'}`}>{value}</dd></div>)}
    </dl>
  )
  return (
    <dl className="flex flex-wrap items-end gap-x-4 gap-y-2" data-testid="proof-pair">
      <div className="min-w-0"><dt className={small}>{tags[0]}</dt><dd className={`${big} text-[var(--text-dim)]`}>{before}</dd></div>
      <ArrowRight aria-hidden size={20} className="mb-[5px] shrink-0 text-[var(--text-faint)]" />
      <div className="min-w-0"><dt className={small}>{tags[1]}</dt><dd className={big}>{now}</dd></div>
    </dl>
  )
}

/** Names that several elements share, the most repeated first. */
function Names({ i, w }: { i: ReviewItem; w: Words }) {
  const by = new Map<string, number>(), classes = new Map<string, string[]>()
  for (const p of i.prints) if (p.k === 'problem') { const n = p.n || /"(.*)"/.exec(p.m)?.[1] || ''; if (n) { by.set(n, (by.get(n) ?? 0) + 1); classes.set(n, [...(classes.get(n) ?? []), p.c]) } }
  const list = [...by].sort((a, b) => b[1] - a[1]), top = list.slice(0, 3), most = top[0]?.[1] ?? 1
  if (!top.length) return null
  return (
    <div data-testid="proof-names">
      <ul className="space-y-2.5">
        {top.map(([n, k]) => (
          <li key={n}>
            <p className="flex items-baseline gap-3 text-[14px]"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">“{shortName(n)}”</span><span className="tabular-nums font-medium">{w.t('{{n}} {{what}}', { n: fmtInt(k), what: noun(w.lang, classes.get(n) ?? [], k) })}</span></p>
            <span aria-hidden className="mt-1 block h-[3px] rounded-full bg-[var(--text-dim)]" style={{ width: `${Math.max(2, (k / most) * 100)}%` }} />
          </li>
        ))}
      </ul>
      {list.length > top.length && <p className={`mt-2 ${small}`}>{w.n('and {{n}} more name/and {{n}} more names', list.length - top.length)}</p>}
    </div>
  )
}

/** Two elements that cross: how deep, and who they are, in the colours of the picture. */
function Crossing({ i, input, w, at }: { i: ReviewItem; input: ReviewInput; w: Words; at: number }) {
  const tr = useClashT(), run = input.clashes!, c = run.clashes[at], d = i.was?.diff
  if (!c) return null
  const cause = run.causes[i.cause!], twice = cause?.kind === 'duplicates', most = i.most ?? 0
  const depth = twice || c.depth === undefined ? null : lengthText(c.depth, w.lang)
  return (
    <div data-testid="proof-clash">
      {d?.what === 'deeper' || d?.what === 'bigger' ? <Pair before={lengthText(d.from, w.lang)} now={lengthText(d.to, w.lang)} tags={[w.t('When it was accepted'), w.t('Now')]} />
        : depth && <p><span className={`block ${small}`}>{i.size > 1 && c.depth! >= most ? w.t('The deepest of them overlaps') : w.t('They overlap')}</span><span className={big}>{depth}</span>{c.depth! < most && <span data-testid="proof-deepest" className={`mt-1 block ${small}`}>{w.t('In this group there is a deeper one: {{depth}}', { depth: lengthText(most, w.lang) })}</span>}</p>}
      {twice && <p className="max-w-[58ch] text-[14px] leading-relaxed">{w.t('The same class and the same size in the same place: one is on top of the other, so only one is seen.')}</p>}
      <ul className="mt-3 grid gap-2 sm:grid-cols-2" aria-label={w.t('The two elements')}>
        {endsInOrder(run, at).map((e, k) => (
          <li key={k} className="flex items-start gap-2 min-w-0 text-[13.5px] leading-[1.45]">
            <span aria-hidden className={`mt-[4px] shrink-0 w-3 h-3 border border-[var(--border-control)] ${k ? 'rounded-full' : 'rounded-[2px]'}`} style={{ background: CLASH_COLORS[k] }} />
            <span className="min-w-0"><span className="block [overflow-wrap:anywhere]"><What of={((d) => (d && e.g ? { kind: 'element' as const, project: input.project, delivery: d, el: { g: e.g, n: e.n, c: e.c, ...(e.s ? { storey: e.s } : {}) } } : null))(versionOf(input, i, e.g))}>{shortName(e.n) || classText(w.lang, e.c, 'label')}</What></span><span className={`block [overflow-wrap:anywhere] ${small}`}>{[classText(w.lang, e.c, 'label').replace(/^Ifc.*/, ''), sideText(run, e.d, tr), e.s].filter(Boolean).join(' · ')}</span></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Each piece, and how far it is now from where the plans it was built with had it. */
function Built({ i, input, w }: { i: ReviewItem; input: ReviewInput; w: Words }) {
  const list = builtOfItem(i, input), [all, setAll] = useState(false), shown = all ? list : list.slice(0, 5)
  return (
    <div data-testid="proof-built">
      <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {shown.map((x) => { const d = versionOf(input, i, x.el.g); return (
          <li key={x.el.g} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2 text-[14px]">
            <span className="min-w-0 [overflow-wrap:anywhere]"><What of={d ? { kind: 'element', project: input.project, delivery: d, el: x.el } : null}>{shortName(x.el.n) || classText(w.lang, x.el.c, 'label')}</What></span>
            <span className="font-medium tabular-nums">{builtText(x, w)}</span>
          </li>
        ) })}
      </ul>
      {list.length > shown.length && <button type="button" onClick={() => setAll(true)} className="mt-1 min-h-[44px] sm:min-h-[32px] rounded-[6px] text-[13px] text-[var(--accent-text)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{w.t('Show more ({{n}})', { n: fmtInt(list.length - shown.length) })}</button>}
    </div>
  )
}

export default function Proof({ i, input, w }: { i: ReviewItem; input: ReviewInput; w: Words }) {
  const { t } = useTranslation('validation', { useSuspense: false }), p = i.proof, prev = input.project.deliveries.find((d) => d.id === input.round.fromId)?.label ?? '', here = input.delivery.label
  if (i.about === 'built') return <Built i={i} input={input} w={w} />
  if (p.kind === 'unknown') { const x = unknownText(p.why, w), at = input.clashes && i.cause !== undefined ? input.clashes.causes[i.cause]?.show : undefined; return <><div data-testid="proof-unknown" className="text-[14px] leading-relaxed"><p>{x.why}</p>{x.need && <p className="mt-1 text-[var(--text-dim)]">{x.need}</p>}</div>{at !== undefined && <div className="mt-3"><Crossing i={i} input={input} w={w} at={at} /></div>}</> }
  if (p.kind === 'gone') return <p className="text-[14px] leading-relaxed">{goneText(i, w, here, prev)}</p>
  // The name of the project has no place in the model: nothing to compare there.
  if (p.kind === 'views') return prev && sceneOf(i, input, false) ? <p className="text-[14px] leading-relaxed">{w.t('Compare the two versions in the model, from the same place.')}</p> : null
  if (p.kind === 'clash') return <Crossing i={i} input={input} w={w} at={p.clash} />
  if (i.rule === 'RULE_DUPLICATE_NAME') return <Names i={i} w={w} />
  if (i.rule === 'RULE_EMPTY_PROPERTY_VALUE') {
    const names = [...new Set(i.prints.flatMap((x) => (x.k === 'problem' ? /Property "(.*?)"/.exec(x.m)?.[1] ?? [] : [])))]
    return names.length > 3 ? <p className="text-[14px] leading-relaxed [overflow-wrap:anywhere]" data-testid="proof-fields">{listText(w.lang, names.slice(0, 12))}{names.length > 12 && <span className="text-[var(--text-dim)]"> {w.n('and {{n}} more name/and {{n}} more names', names.length - 12)}</span>}</p> : null
  }
  // A sentence of the checker is not a value: it goes in the detail.
  const none = <span className="font-normal text-[var(--text-dim)]">{w.t('nothing')}</span>, raw = !p.field && i.was?.diff.what !== 'value', d = i.was?.diff
  if (d?.what === 'asks') return <div data-testid="proof-asks"><p className="mb-2 text-[13.5px]"><span className="text-[var(--text-dim)]">{w.t('Asked for')}</span> <span className="font-medium [overflow-wrap:anywhere]">{p.field}</span></p><Pair before={askedText(d.from, w) || none} now={askedText(d.to, w) || none} long={d.from.length > 22 || d.to.length > 22} tags={[w.t('When it was accepted'), w.t('Now')]} /></div>
  // "12, and now 1" is not true when nobody can say what became of some of them: the sentence tells it.
  if (d?.what === 'more') return d.lost ? null : <Pair before={fmtInt(d.from)} now={fmtInt(d.to)} tags={[w.t('When it was accepted'), w.t('Now')]} />
  // Of the file and of no element: what the checker found is all there is to see, in the language of the person.
  if (raw && !i.els.length) {
    const said = [...new Set(i.prints.flatMap((x) => (x.k === 'problem' && x.m && x.m !== ABSENT ? [issueMessage(x.m, t, (k, s) => own(w.lang, k, s))] : [])))]
    return said.length ? <div className="max-w-[58ch] space-y-1 text-[14px] leading-relaxed [overflow-wrap:anywhere]" data-testid="proof-file">{said.slice(0, 3).map((x) => <p key={x}>{x}</p>)}</div> : null
  }
  // "It has no type" is all there is to say: "it says nothing" under it proves nothing.
  if (raw || (p.before === null && !p.after && !p.asked)) return null
  // The comparison writes a dash where there was nothing.
  const plain = (v: string | null): string => (!v || v === '—' ? '' : v), was = plain(p.before), now = plain(p.after)
  return (
    <div data-testid="proof-value">
      {p.field && <p className="mb-2 text-[13.5px]"><span className="text-[var(--text-dim)]">{w.t('The data')}</span> <span className="font-medium [overflow-wrap:anywhere]">{p.field}</span>{i.prints.length > 1 && <span className="text-[var(--text-dim)]"> · {w.t('for example, in one of them')}</span>}</p>}
      {p.before !== null ? <Pair before={was || none} now={now || none} long={was.length > 22 || now.length > 22} tags={[i.was?.diff.what === 'value' ? w.t('When it was accepted') : prev, here]} />
        : <p><span className={`block ${small}`}>{w.t('It says')}</span><span className={now.length > 22 ? 'text-[16px] font-semibold [overflow-wrap:anywhere]' : big}>{now || none}</span></p>}
      {p.asked && <p className="mt-2 text-[13.5px] [overflow-wrap:anywhere]"><span className="text-[var(--text-dim)]">{w.t('Asked for')}</span> {askedText(p.asked, w)}</p>}
      {p.unsure && <p className={`mt-1 ${small}`}>{w.t('What it had in {{before}} was not kept.', { before: prev })}</p>}
    </div>
  )
}
