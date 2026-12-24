// Under the number of clashes: whether the models were in their place when they
// were crossed. Without that, neither a clash nor a zero is worth anything.

import { signOf } from '../../../../lib/evidence/positions'
import type { ClashRun, ClashSide } from '../../../../lib/workspace/round-clash/types'
import { openWorkspace } from '../MyChecklist'
import { Banner, Quiet } from '../../ui'
import { listText } from '../round/clash/strings'
import { sitePath } from './path'
import { useS } from './strings'
import { distance } from './words'

export default function ClashSeats({ run, name, lang }: { run: ClashRun; name: (s: ClashSide) => string; lang: string }) {
  const { t } = useS(), seats = run.seats
  if (!seats || run.sides.length < 2) return null
  const list = (l: readonly string[]): string => listText(lang, l), deg = (v: number): string => `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(Math.abs(v))}°`
  const out = seats.flatMap((s, d) => {
    if (s.ok || (!s.floors && (s.say === 'unknown' || s.say === 'fits'))) return []
    const b = name(run.sides[d]), a = s.with === undefined ? '' : name(run.sides[s.with]), by = distance(s.by ?? 0, lang)
    if (s.floors) return [s.floors > 0 ? t('In plan {{b}} agrees with {{a}}, but its floors are {{by}} higher.', { a, b, by: distance(s.floors, lang) }) : t('In plan {{b}} agrees with {{a}}, but its floors are {{by}} lower.', { a, b, by: distance(-s.floors, lang) })]
    return [s.say === 'units' ? t('{{b}} is not of its real size: its unit of length is wrong.', { b }) : s.say === 'turned' ? t('{{b}} is turned {{deg}} against {{a}}.', { a, b, deg: deg(s.turn ?? 0) }) : s.say === 'apart' ? t('{{b}} is {{far}} away from {{a}}.', { a, b, far: by }) : t('{{b}} is {{by}} from where it fits with {{a}}.', { a, b, by })]
  })
  const unsure = seats.flatMap((s, d) => (!s.ok && !s.floors && (s.say === 'unknown' || s.say === 'fits') ? [name(run.sides[d])] : [])), placed = seats.flatMap((s, d) => (signOf(s.p) ? [name(run.sides[d])] : []))
  const look = <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(sitePath(run.projectId))}>{t('See how they fit')}</Quiet>, dunno = unsure.length > 0 && t('Not known if they fit with the others, so their clashes say nothing yet: {{list}}.', { list: list(unsure) })
  return (
    <div data-testid="clash-seats" data-out={out.length} data-unsure={unsure.length}>
      {out.length > 0 ? <div className="mt-2 mb-3"><Banner tone="warn" title={t('The models are not together, so these clashes are not worth anything yet')} action={look}>{[...out, ...(dunno ? [dunno] : [])].map((x) => <span key={x} className="block">{x}</span>)}</Banner></div>
        : dunno && <div className="mt-1 mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13.5px]"><p className="flex-1 min-w-[240px]">{dunno}</p>{look}</div>}
      {placed.length > 0 && <p className="text-[13px] text-[var(--text-dim)]">{t('Moved before looking, and not where their file says: {{list}}.', { list: list(placed) })} {t('By a few millimetres, pieces that only touch may come out as clashes.')}</p>}
    </div>
  )
}
