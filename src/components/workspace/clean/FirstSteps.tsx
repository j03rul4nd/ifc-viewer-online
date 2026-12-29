// The first steps, on Today while there is one left, and in its menu always. One
// button: the one of the next step. What is done says so by itself.

import { ArrowRight, Check, X } from 'lucide-react'
import type { FirstStep, StepId } from '../../../lib/workspace/first-steps'
import { useTx } from '../i18n'
import NewVersion from '../sections/round/NewVersion'
import { useW } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export default function FirstSteps({ steps, go, onAway, titled = true }: { steps: readonly FirstStep[]; go: Partial<Record<StepId, () => void>>; /** It can be put away. */ onAway?: () => void; titled?: boolean }) {
  const w = useW(), tx = useTx(), next = steps.find((s) => !s.done)?.id, left = steps.filter((s) => !s.done).length
  const WORDS: Record<StepId, [string, string, string]> = {
    bring: [w('Bring a model'), w('Its problems are seen at once.'), w('Go to Projects')],
    give: [w('Give one thing to somebody'), w('In the review, press “Assign” in one of its problems.'), w('Go to the review')],
    tell: [w('Send them their message'), w('It is copied with one press. The problems of a model go with a link, and they answer without an account.'), w('Write to them')],
    next: [w('Bring the next version'), w('It says by itself what is fixed and what is still there.'), ''],
  }
  return (
    <section data-testid="first-steps" aria-label={tx('Get set up')} className={titled ? 'mt-8 max-w-[720px] rounded-[8px] bg-[var(--surface)] px-4 pt-2 pb-1' : ''}>
      {titled && <div className="flex items-center gap-2 min-h-[36px]"><h2 className="text-[15px] font-semibold">{tx('Get set up')}</h2><span className="flex-1 text-[13px] text-[var(--text-dim)] tabular-nums">{w('{{n}} of {{of}}', { n: steps.length - left, of: steps.length })}</span>
        {onAway && <button type="button" onClick={onAway} aria-label={tx('Not now: {{name}}', { name: tx('Get set up') })} title={tx('Not now')} className={`-mr-2 w-11 h-11 sm:w-[34px] sm:h-[34px] grid place-items-center rounded-[8px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><X aria-hidden size={16} /></button>}</div>}
      <ol className="k-rows [--from:34px]">{steps.map(({ id, done }, i) => { const [title, detail, action] = WORDS[id], on = id === next, run = go[id]; return (
        <li key={id} data-step={id} data-done={done} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
          <span aria-hidden className={`shrink-0 grid place-items-center w-[22px] h-[22px] rounded-full border text-[12px] tabular-nums ${done ? 'border-transparent text-[var(--ok)]' : on ? 'border-[var(--accent)] text-[var(--accent-text)] font-medium' : 'border-[var(--border)] text-[var(--text-dim)]'}`}>{done ? <Check size={15} /> : i + 1}</span>
          <span className="flex-1 min-w-[180px]"><span className={`block text-[15px] ${done ? 'text-[var(--text-dim)]' : on ? 'font-medium' : ''}`}>{title}{done && <span className="sr-only">: {tx('Done')}</span>}</span>{on && <span className="block text-[13px] text-[var(--text-dim)]">{detail}</span>}</span>
          {on && (id === 'next' ? <NewVersion quiet /> : run && <button type="button" onClick={run} className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[28px] text-[13px] font-medium text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] ${ring}`}>{action}<ArrowRight aria-hidden size={15} /></button>)}
        </li>) })}</ol>
      {!left && <p className="py-2 text-[13px] text-[var(--text-dim)]">{w('You have done them all. The “?” next to each title says the rest.')}</p>}
    </section>
  )
}
