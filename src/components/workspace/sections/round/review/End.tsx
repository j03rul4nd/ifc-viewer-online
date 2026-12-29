// The end of a review, and the review with nothing in it: what is left, what
// could not be checked, and one next step. What was put off is not decided.

import type { ReactNode } from 'react'
import { tagOf } from '../../../../../lib/workspace/share/number'
import type { Next } from './next'
import type { Checked } from '../../../../../lib/workspace/decide/review'
import { Primary, Quiet, fmtInt } from '../../../ui'
import { saidText } from '../send/said'
import { useS } from '../send/strings'
import { useR } from '../strings'
import type { Tally } from './list'
import type { Gap, Words } from './say'

const tall = '!h-[46px] md:!h-[38px] !text-[14px]'
export interface Searching { text: string; pct?: number; stop?: () => void }
export function Gaps({ gaps, w, onDo, searching }: { gaps: readonly Gap[]; w: Words; onDo: (what: NonNullable<Gap['do']>) => void; searching: Searching | null }) {
  const r = useR()
  const acts = [...new Set(gaps.flatMap((g) => g.do ?? []))]
  return (
    <div data-testid="review-gaps">
      <ul className="space-y-1.5 text-[13.5px] leading-relaxed">{gaps.map((g) => <li key={g.text} className="[overflow-wrap:anywhere]">{g.text}</li>)}</ul>
      {searching?.pct !== undefined ? (
        <div className="mt-3">
          <div className="flex items-center gap-3"><p role="status" className="flex-1 min-w-0 text-[13px] text-[var(--text-dim)]">{searching.text}</p>{searching.stop && <Quiet className={tall} onClick={searching.stop}>{r('Stop')}</Quiet>}</div>
          <div className="mt-2 h-[3px] rounded-full bg-[var(--border)] overflow-hidden" role="progressbar" aria-label={searching.text} aria-valuenow={searching.pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-[var(--text)] motion-safe:transition-[width]" style={{ width: `${Math.max(2, searching.pct)}%` }} /></div>
        </div>
      ) : searching ? <p role="status" className="mt-2 text-[13px] text-[var(--text-dim)]">{searching.text}</p> : acts.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{acts.map((a) => <Quiet key={a} className={`${tall} !text-[var(--text)] !border-[var(--border-control)]`} onClick={() => onDo(a)}>{a === 'search' ? w.t('Look for clashes') : a === 'seats' ? w.t('See how they fit') : w.t('Compare again')}</Quiet>)}</div>}
    </div>
  )
}

export default function End({ aside, label, tally, any, checked, gaps, w, searching, next, onNext, onGap, onBack, onLater, onList, onSend }: {
  /** What happened to the others and nobody is asked about. */ aside?: ReactNode; label: string; tally: Tally; /** Something was decided, here or in another version. */ any: boolean; checked: Checked; gaps: readonly Gap[]; w: Words; searching: Searching | null
  /** Another discipline that still asks for something: it comes before sending, because a message has the whole project in it. */ next: Next | null; onNext: () => void
  onGap: (what: NonNullable<Gap['do']>) => void; onBack: () => void; onLater: () => void; onList: () => void; onSend: () => void
}) {
  const { s } = useS(), { left: open, later, decided } = tally
  // Clashes nobody has looked for can bring more decisions: it is not said that it is over.
  const blind = gaps.some((g) => g.do === 'search')
  const { problems: p, clashes: c } = checked, still = checked.still, /** Also what was put off in the review of another discipline. */ put = p.later + c.later, told = (p.told ?? 0) + (c.told ?? 0)
  const title = open ? w.n('{{n}} decision is left/{{n}} decisions are left', open) : later ? w.n('Nothing left to decide now; {{n}} waits for later/Nothing left to decide now; {{n}} wait for later', later)
    : decided ? (blind ? w.t('What was checked is decided') : put ? w.t('There is nothing left to decide now') : w.t('Everything in {{label}} is decided', { label })) : checked.sure ? w.t('There is nothing to decide') : w.t('Nothing to decide in what was checked')
  // "0 problems · 4 clashes": for everybody a clash is a problem.
  const seen = [(p.now > (p.data ?? 0) || (!p.data && !(c.state !== 'not-searched' && !c.unseen && c.now))) && w.n('{{n}} problem/{{n}} problems', p.now - (p.data ?? 0)), !!p.data && w.n('{{n}} missing piece of information/{{n}} missing pieces of information', p.data), c.state !== 'not-searched' && !c.unseen && w.n('{{n}} clash/{{n}} clashes', c.now)].filter(Boolean).join(' · ')
  const how = [p.accepted + c.accepted > 0 && w.n('{{n}} accepted/{{n}} accepted', p.accepted + c.accepted), put > 0 && w.n('{{n}} for later/{{n}} for later', put), p.assigned + c.assigned > 0 && w.n('{{n}} with somebody/{{n}} with somebody', p.assigned + c.assigned), told > 0 && w.n('{{n}} marked as done/{{n}} marked as done', told)].filter(Boolean).join(' · ')
  return (
    <div data-testid="review-end" className="max-w-[62ch]">
      <h2 tabIndex={-1} data-review-title className="text-[26px] sm:text-[32px] leading-[1.15] font-semibold tracking-[-0.02em] outline-none [text-wrap:balance]">{title}</h2>
      {open > 0 && later > 0 && <p className="mt-3 text-[15px] leading-relaxed">{w.n('{{n}} more waits for later./{{n}} more wait for later.', later)}</p>}
      <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{w.t('In this version: {{list}}', { list: seen })}</p>
      {how && <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{w.t('Of them: {{list}}', { list: how })}</p>}
      {c.others > 0 && <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{w.n('There is {{n}} more clash between other disciplines. It is in the review of either of them./There are {{n}} more clashes between other disciplines. They are in the review of either of them.', c.others)}</p>}
      {!open && !blind && next && <p className="mt-3 text-[15px] leading-relaxed">{w.n('In {{label}}, {{n}} decision is left./In {{label}}, {{n}} decisions are left.', next.left, { label: next.name })}</p>}
      <div className="mt-6 flex flex-wrap gap-2">
        {open > 0 ? <><Primary className={tall} onClick={onBack}>{w.t('Go on with what is left')}</Primary><Quiet className={tall} onClick={onSend}>{w.t('Prepare to send')}</Quiet></> : blind ? <>{!searching && <Primary className={tall} onClick={() => onGap('search')}>{w.t('Look for clashes')}</Primary>}<Quiet className={tall} onClick={onSend}>{w.t('Prepare to send')}</Quiet></> : next ? <><Primary className={tall} onClick={onNext}>{w.t('Review {{label}}', { label: next.name })}</Primary><Quiet className={tall} onClick={onSend}>{w.t('Prepare to send')}</Quiet></> : <Primary className={tall} onClick={onSend}>{w.t('Prepare to send')}</Primary>}
        {later > 0 && <Quiet className={tall} onClick={onLater}>{w.n('See the one for later/See the {{n}} for later', later)}</Quiet>}
        {any && <Quiet className={tall} onClick={onList}>{w.t('See what was decided')}</Quiet>}
      </div>
      {aside && <div className="mt-8 [&>*]:mb-0">{aside}</div>}
      {still.length > 0 && (
        <section className="mt-8">
          <h3 className="text-[15px] font-semibold">{w.t('They said it was done, and it still fails')}</h3>
          <ul className="mt-1 space-y-1 text-[13.5px] leading-relaxed">{still.map((x) => <li key={x.guid} className="[overflow-wrap:anywhere]">{tagOf(x)}{x.title}<span className="block text-[var(--text-dim)]">{saidText(s, x.said, label)}</span></li>)}</ul>
        </section>
      )}
      {gaps.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-1 text-[15px] font-semibold">{w.t('What was not checked')}</h3>
          <Gaps gaps={open ? gaps : gaps.map((g) => (g.do === 'search' ? { text: g.text } : g))} w={w} onDo={onGap} searching={searching} />
        </section>
      )}
    </div>
  )
}
