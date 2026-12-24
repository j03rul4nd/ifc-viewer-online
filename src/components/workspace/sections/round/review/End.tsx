// The end of a review, and the review with nothing in it: what was decided,
// what is left, what could not be checked, and one next step.

import type { Checked } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { Primary, Quiet, fmtInt } from '../../../ui'
import { saidText } from '../send/said'
import { useS } from '../send/strings'
import { useR } from '../strings'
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
      ) : searching ? <p role="status" className="mt-2 text-[13px] text-[var(--text-dim)]">{searching.text}</p> : acts.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{acts.map((a) => <Quiet key={a} className={`${tall} !text-[var(--text)] !border-[var(--border-control)]`} onClick={() => onDo(a)}>{a === 'search' ? w.t('Look for clashes') : w.t('Prepare the round again')}</Quiet>)}</div>}
    </div>
  )
}

export default function End({ label, items, checked, gaps, w, leftOn, searching, onGap, onLeft, onBack, onList, onSend }: {
  label: string; items: readonly ReviewItem[]; checked: Checked; gaps: readonly Gap[]; w: Words; /** Going through what was there before too. */ leftOn: boolean; searching: Searching | null
  onGap: (what: NonNullable<Gap['do']>) => void; onLeft: () => void; onBack: () => void; onList: () => void; onSend: () => void
}) {
  const { s } = useS(), open = items.filter((x) => !x.done).length, old = leftOn ? 0 : checked.problems.left.n + checked.clashes.left.n, count = (f: (x: ReviewItem) => boolean): number => items.filter(f).length
  const did = ([['assign', '{{n}} assigned/{{n}} assigned'], ['accept', '{{n}} accepted/{{n}} accepted'], ['later', '{{n}} left for later/{{n}} left for later'], ['close', '{{n}} issue closed/{{n}} issues closed'], ['reopen', '{{n}} issue opened again/{{n}} issues opened again'], ['keep', '{{n}} issue left as it was/{{n}} issues left as they were']] as const)
    .flatMap(([a, text]) => { const n = count((x) => x.done?.what === a); return n ? [w.n(text, n)] : [] })
  // Clashes nobody has looked for can bring more decisions: it is not said that it is over.
  const blind = gaps.some((g) => g.do === 'search')
  const title = open ? w.n('{{n}} decision is left/{{n}} decisions are left', open) : items.length ? (blind ? w.t('What was checked is decided') : w.t('The round is reviewed')) : checked.sure ? w.t('There is nothing to decide') : w.t('Nothing to decide in what was checked')
  const { problems: p, clashes: c } = checked, still = checked.still
  const seen = [w.n('{{n}} problem/{{n}} problems', p.now), c.state !== 'not-searched' && w.n('{{n}} clash/{{n}} clashes', c.now), p.accepted + c.accepted > 0 && w.n('{{n}} accepted/{{n}} accepted', p.accepted + c.accepted), p.assigned + c.assigned > 0 && w.n('{{n}} with somebody/{{n}} with somebody', p.assigned + c.assigned)].filter(Boolean).join(' · ')
  return (
    <div data-testid="review-end" className="max-w-[62ch]">
      <h2 tabIndex={-1} data-review-title className="text-[26px] sm:text-[32px] leading-[1.15] font-semibold tracking-[-0.02em] outline-none [text-wrap:balance]">{title}</h2>
      {did.length > 0 && <p className="mt-3 text-[15px] leading-relaxed">{did.join(' · ')}</p>}
      <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{w.t('In this version: {{list}}', { list: seen })}</p>
      {c.others > 0 && <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{w.n('There is {{n}} more clash between other disciplines. It is decided in the review of either of them./There are {{n}} more clashes between other disciplines. They are decided in the review of either of them.', c.others)}</p>}
      <div className="mt-6 flex flex-wrap gap-2">
        {open > 0 ? <><Primary className={tall} onClick={onBack}>{w.t('Go on with what is left')}</Primary><Quiet className={tall} onClick={onSend}>{w.t('Send the round')}</Quiet></> : blind ? <>{!searching && <Primary className={tall} onClick={() => onGap('search')}>{w.t('Look for clashes')}</Primary>}<Quiet className={tall} onClick={onSend}>{w.t('Send the round')}</Quiet></> : <Primary className={tall} onClick={onSend}>{w.t('Send the round')}</Primary>}
        {items.length > 0 && <Quiet className={tall} onClick={onList}>{w.t('See what was decided')}</Quiet>}
      </div>
      {old > 0 && (
        <section className="mt-8">
          <h3 className="text-[15px] font-semibold">{w.n('{{n}} from before, and nobody has decided about it/{{n}} from before, and nobody has decided about them', old)}</h3>
          <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--text-dim)]">{w.t('They are not from this version, so they are not in the list.')}</p>
          <Quiet className={`${tall} mt-3 !text-[var(--text)] !border-[var(--border-control)]`} onClick={onLeft}>{w.t('Go through them too')}</Quiet>
        </section>
      )}
      {still.length > 0 && (
        <section className="mt-8">
          <h3 className="text-[15px] font-semibold">{w.t('They said it was done, and it still fails')}</h3>
          <ul className="mt-1 space-y-1 text-[13.5px] leading-relaxed">{still.map((x) => <li key={x.guid} className="[overflow-wrap:anywhere]">#{fmtInt(x.n)} {x.title}<span className="block text-[var(--text-dim)]">{saidText(s, x.said, label)}</span></li>)}</ul>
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
