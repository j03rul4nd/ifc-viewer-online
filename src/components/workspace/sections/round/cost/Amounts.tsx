// The quantities that change from one version to the other and, only with the
// prices of the person, about how much money that is.

import { useState } from 'react'
import { Quiet, fmtInt } from '../../../ui'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { costOf, lineChanged, moneyText, roundCost } from '../../../../../lib/workspace/round/cost'
import type { CostLine } from '../../../../../lib/workspace/round/cost-types'
import type { Round } from '../../../../../lib/workspace/round/types'
import { classText } from '../../../../../lib/workspace/round-send/minutes'
import { and } from '../../../../../lib/workspace/round-send/strings'
import { useS } from '../send/strings'
import Prices from './Prices'
import { PieceSign } from '../../../signs/Sign'

const signed = (n: number, lang: string, digits = 0): string => { const t = Math.abs(n).toLocaleString(lang, { maximumFractionDigits: digits }); return n > 0 ? `+${t}` : `−${t}` }

export default function Amounts({ round, project }: { round: Round; project: Project }) {
  const { s, tr, lang } = useS(), [asking, setAsking] = useState(false)
  const money = roundCost(round, project.prices), all = (money.cost ?? costOf(round.quantities ?? [], undefined)).lines, lines = all.filter(lineChanged)
  const cost = money.cost?.currency ? money.cost : null, lost = round.model.notCompared, names = (w: (l: CostLine) => boolean): string => and(lines.filter(w).map((l) => classText(tr, l.ifcClass)), lang)
  const bare = cost && names((l) => l.why === 'no-price'), blind = cost && names((l) => l.amount === null && !!l.why && l.why !== 'no-price')
  const num = (n: number): string => n.toLocaleString(lang, { maximumFractionDigits: 2 })
  const notes = [
    cost && cost.total !== null && tr('It is an estimate: the difference in quantity by the prices of the project.'), bare && tr('Without a price: {{list}}.', { list: bare }), blind && tr('Not estimated, because their volume could not be measured the same way in both versions: {{list}}.', { list: blind }),
    cost && money.retyped > 0 && (money.retyped === 1 ? tr('1 element changed its type. It counts as one less of the old type and one more of the new.') : tr('{{n}} elements changed their type. They count as fewer of the old type and more of the new.', { n: fmtInt(money.retyped) })),
    project.prices && money.why === 'unreadable' && tr('The cost was not estimated: part of a file could not be read.'),
    !project.prices && lost.unreadable > 0 && (lost.unreadable === 1 ? tr('1 line of a file could not be read.') : tr('{{n}} lines of a file could not be read.', { n: fmtInt(lost.unreadable) })),
    lost.noGeometry > 0 && (lost.noGeometry === 1 ? tr('1 element has no shape that can be measured.') : tr('{{n}} elements have no shape that can be measured.', { n: fmtInt(lost.noGeometry) })),
  ].filter((x): x is string => !!x)
  // "0.46 → 0.46" says nothing: what only changes beyond what is written is the same.
  const seen = lines.filter((l) => l.countBefore !== l.countAfter || l.missing.before + l.missing.after > 0 || num(l.volumeBefore) !== num(l.volumeAfter) || !!l.amount)
  return (
    <div data-testid="round-amounts">
      {cost && cost.total !== null && lines.length > 0 && <p className="mb-3 text-[16px] font-semibold tabular-nums">{tr(lines.some((l) => l.amount === null) ? 'Estimate of a part of the change: {{amount}}' : 'Estimate of the change: {{amount}}', { amount: cost.total ? tr('about {{amount}}', { amount: moneyText(cost.total, cost.currency, lang) }) : moneyText(0, cost.currency, lang) })}</p>}
      {!seen.length ? <p className="py-8 text-[14px] text-[var(--text-dim)]">{tr('The quantities are the same.')}</p> : (
        <ul className="border-t border-[var(--border)] divide-y divide-[var(--border)]">
          {seen.map((l) => {
            const n = l.countAfter - l.countBefore, v = l.volumeAfter - l.volumeBefore, blind = { before: l.countBefore > 0 && l.missing.before >= l.countBefore, after: l.countAfter > 0 && l.missing.after >= l.countAfter }, none = l.missing.before >= l.countBefore && l.missing.after >= l.countAfter, part = !none && l.missing.before + l.missing.after > 0
            return (
              <li key={l.ifcClass} data-class={l.ifcClass} className="py-2.5 flex items-start gap-3 text-[13px] tabular-nums">
                <PieceSign c={l.ifcClass} className="mt-px text-[var(--text-dim)]" />
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-medium [overflow-wrap:anywhere]">{classText(tr, l.ifcClass)}</p>
                  <p className="text-[var(--text-dim)]">{s('Units: {{a}} → {{b}}', { a: num(l.countBefore), b: num(l.countAfter) })}{n !== 0 && <span className="ml-1.5 text-[var(--text)]">{signed(n, lang)}</span>}</p>
                  <p className="text-[var(--text-dim)]">{none ? s('Volume not measured') : <>{s('Volume: {{a}} → {{b}} m³', { a: blind.before ? '—' : num(l.volumeBefore), b: blind.after ? '—' : num(l.volumeAfter) })}{!blind.before && !blind.after && num(l.volumeBefore) !== num(l.volumeAfter) && <span className="ml-1.5 text-[var(--text)]">{signed(v, lang, 2)}</span>}</>}</p>
                  {part && <p className="text-[12.5px] text-[var(--text-dim)]">{s('Volume not measured in {{a}} before and {{b}} now', { a: num(l.missing.before), b: num(l.missing.after) })}</p>}
                  {l.twice && <p className="text-[12.5px] text-[var(--text-dim)]">{s('The file draws some of them twice in the same place: {{n}} m³ are repeated.', { n: num(l.twice.after || l.twice.before) })}</p>}
                </div>
                {cost && <p className="shrink-0 pt-px text-[14px]">{l.amount === null ? <span className="text-[13px] text-[var(--text-dim)]">{s('no estimate')}</span> : moneyText(l.amount, cost.currency, lang)}</p>}
              </li>
            )
          })}
        </ul>
      )}
      {notes.length > 0 && <div className="mt-3 space-y-1 text-[13px] text-[var(--text-dim)]">{notes.map((x) => <p key={x}>{x}</p>)}</div>}
      {all.length > 0 && <Quiet className="mt-4 !h-[44px] sm:!h-[34px]" onClick={() => setAsking(true)}>{project.prices ? s('Change prices') : s('Set prices')}</Quiet>}
      {asking && <Prices project={project} lines={all} onClose={() => setAsking(false)} />}
    </div>
  )
}
