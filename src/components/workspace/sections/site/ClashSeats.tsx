// Under the number of clashes: whether the models were in their place when they
// were crossed. Without that, neither a clash nor a zero is worth anything.

import { signOf } from '../../../../lib/evidence/positions'
import type { ClashRun, ClashSide } from '../../../../lib/workspace/round-clash/types'
import { openWorkspace } from '../MyChecklist'
import { Banner, Quiet } from '../../ui'
import { listText } from '../round/clash/strings'
import { fitsPath } from './path'
import { outText } from './seat-words'
import { useS } from './strings'

export default function ClashSeats({ run, name, lang }: { run: ClashRun; name: (s: ClashSide) => string; lang: string }) {
  const { t } = useS(), seats = run.seats
  if (!seats || run.sides.length < 2) return null
  const list = (l: readonly string[]): string => listText(lang, l)
  const out = outText(run, name, t, lang)
  const unsure = seats.flatMap((s, d) => (!s.ok && !s.floors && (s.say === 'unknown' || s.say === 'fits') ? [name(run.sides[d])] : [])), placed = seats.flatMap((s, d) => (signOf(s.p) ? [name(run.sides[d])] : []))
  const look = <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(fitsPath(run.projectId))}>{t('See how they fit')}</Quiet>, dunno = unsure.length > 0 && t('Not known if they fit with the others, so their clashes still have to be confirmed: {{list}}.', { list: list(unsure) })
  return (
    <div data-testid="clash-seats" data-out={out.length} data-unsure={unsure.length}>
      {out.length > 0 ? <div className="mt-2 mb-3"><Banner tone="warn" title={t('The models are not together, so these clashes are not worth anything yet')} action={look}>{[...out, ...(dunno ? [dunno] : [])].map((x) => <span key={x} className="block">{x}</span>)}</Banner></div>
        : dunno && <div className="mt-1 mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13.5px]"><p className="flex-1 min-w-[240px]">{dunno}</p>{look}</div>}
      {placed.length > 0 && <p className="text-[13px] text-[var(--text-dim)]">{t('Moved before looking, and not where their file says: {{list}}.', { list: list(placed) })} {t('By a few millimetres, pieces that only touch may come out as clashes.')}</p>}
    </div>
  )
}
