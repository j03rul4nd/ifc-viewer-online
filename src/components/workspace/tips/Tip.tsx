// The line of a tip (lib/workspace/tips): beside its thing and never over it.

import { useEffect, useState } from 'react'
import { Lightbulb, X } from 'lucide-react'
import { isSiteOn } from '../../../lib/evidence/flag'
import { localDate } from '../../../lib/site/local-date'
import { keepTips, mayShow, over, readTips, seen, type TipId } from '../../../lib/workspace/tips'
import { useRoundOn } from '../sections/round/on'
import { Quiet } from '../ui'
import { useTip } from './strings'

const CHANGED = 'ws-tips-changed'
/** What it says was done without it, or it was closed: it does not come back. */
export function endTip(id: TipId): void { const k = readTips(); if (k.gone.includes(id)) return; keepTips(over(k, id)); dispatchEvent(new Event(CHANGED)) }

const SAYS: Record<TipId, { text: string; act?: string }> = {
  'two-versions': { text: /* t */ 'There are two versions now. You can see what changed from one to the other.', act: /* t */ 'See what changed' },
  'drop-it': { text: /* t */ 'Next time, drop the file anywhere on this page. You are asked if it is not clear which model it is of.' },
  'a-name': { text: /* t */ '{{name}} has something to do now. In Team, one press copies the message for them.', act: /* t */ 'Go to Team' },
}

export default function Tip({ id, when, name, onAct, className = '' }: { id: TipId; /** Its moment has come. */ when: boolean; name?: string; onAct?: () => void; className?: string }) {
  const t = useTip(), round = useRoundOn(), [shown, setShown] = useState(false)
  useEffect(() => {
    if (!when || !round || !isSiteOn()) { setShown(false); return }
    const today = localDate(), k = readTips(); setShown(mayShow(k, id, today) && keepTips(seen(k, id, today)))
    const on = (): void => { if (readTips().gone.includes(id)) setShown(false) }
    addEventListener(CHANGED, on); return () => removeEventListener(CHANGED, on)
  }, [id, when, round])
  if (!shown) return null
  const say = SAYS[id]
  return (
    <div role="note" data-testid="tip" data-tip={id} className={`flex items-start gap-3 rounded-[8px] bg-[var(--surface-2)] py-2 pl-3 pr-2 ${className}`}>
      <Lightbulb size={16} strokeWidth={1.8} aria-hidden className="mt-[14px] sm:mt-[9px] shrink-0 text-[var(--text-dim)]" />
      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-4 gap-y-1"><p className="flex-1 basis-[220px] py-[7px] text-[13px] leading-[1.5] [overflow-wrap:anywhere]">{t(say.text, { name })}</p>
        {say.act && onAct && <Quiet className="!h-[44px] sm:!h-[34px] !text-[var(--text)]" onClick={() => { endTip(id); onAct() }}>{t(say.act)}</Quiet>}</div>
      <Quiet aria-label={t('Close and do not say it again')} className="!h-[44px] !w-[44px] sm:!h-[34px] sm:!w-[34px] !px-0 shrink-0" onClick={() => endTip(id)}><X size={16} aria-hidden /></Quiet>
    </div>
  )
}
