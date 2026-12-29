// What Today shows first: in which place, folded or put away. For the company, or
// only for who is looking. What waits and what one is asked are always there.

import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { arranged, asItWas, FIXED, moved, sayOrder, type Block, type Place } from '../../../../lib/workspace/theirs/arrange'
import type { Cells } from '../../../../lib/workspace/theirs/store'
import { useTh, type Tht } from '../../theirs/strings'
import { useMine, useTheirs } from '../../theirs/use'
import { Quiet } from '../../ui'
import { small } from '../all-work/pick'
import type { Saved } from './save'

export const blockName = (t: Tht, b: Block): string => (b === 'asks' ? t('What you are asked') : b === 'waits' ? t('What waits for you') : b === 'site' ? t('On site') : b === 'graphs' ? t('Your graphs') : b === 'way' ? t('What is in the way') : b === 'week' ? t('This week') : t('Projects'))
/** The arrow at the end of the list: it does nothing, and whoever is there with the keyboard does not lose the place. */
export const still = `${small} aria-disabled:opacity-30 aria-disabled:cursor-default`
const NONE: Cells = {}

export default function Order({ saved, mine: only }: { saved: Saved; /** Only for this person. */ mine?: boolean }) {
  const { t } = useTh(), company = useTheirs(), mine = useMine(), l = arranged(company, only ? mine : NONE), changed = l.some((p) => p.from === (only ? 'mine' : 'company'))
  const say = (x: readonly Place[], text: string): void => { saved.save(sayOrder(x), text) }
  return (
    <div data-testid="ours-order">
      <ol className="k-rows">{l.map((p, i) => { const name = blockName(t, p.id), fixed = FIXED.has(p.id); return (
        <li key={p.id} className={`flex items-center gap-1 py-1 ${p.away ? 'text-[var(--text-dim)]' : ''}`}>
          <span className="flex-1 min-w-0 text-[15px] [overflow-wrap:anywhere]">{name}{p.away && <span className="ml-2 text-[12px]">{t('Put away')}</span>}</span>
          {!fixed && !p.away && <button type="button" aria-pressed={p.fold} onClick={() => say(l.map((x) => (x.id === p.id ? { ...x, fold: !p.fold } : x)), t('Kept.'))} className="min-h-[var(--tap,36px)] sm:min-h-[28px] px-2 text-[13px] text-[var(--accent-text)] rounded-[6px] hover:underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{p.fold ? t('Open') : t('Fold')}</button>}
          <button type="button" className={still} aria-disabled={!i} onClick={() => i && say(moved(l, p.id, -1), t('Kept.'))} aria-label={t('“{{name}}”, before', { name })}><ArrowUp aria-hidden size={15} /></button>
          <button type="button" className={still} aria-disabled={i === l.length - 1} onClick={() => i < l.length - 1 && say(moved(l, p.id, 1), t('Kept.'))} aria-label={t('“{{name}}”, after', { name })}><ArrowDown aria-hidden size={15} /></button>
          {fixed ? <span aria-hidden className={small} /> : p.away ? <Quiet onClick={() => say(l.map((x) => (x.id === p.id ? { ...x, away: false } : x)), t('“{{name}}” is back.', { name }))}>{t('Bring it back')}</Quiet>
            : <button type="button" className={small} onClick={() => say(l.map((x) => (x.id === p.id ? { ...x, away: true } : x)), t('“{{name}}” is put away.', { name }))} aria-label={t('Put away “{{name}}”', { name })}><X aria-hidden size={15} /></button>}
        </li>) })}</ol>
      {changed && <Quiet className="mt-3" onClick={() => saved.save(asItWas(), t('As it was.'))}>{only ? t('As the company has it') : t('As it was')}</Quiet>}
    </div>
  )
}
