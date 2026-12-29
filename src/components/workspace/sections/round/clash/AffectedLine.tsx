// The first thing this version did to the others, in one sentence, on its page.
import { Quiet, fmtInt } from '../../../ui'
import type { Affected } from '../../../../../lib/workspace/round-affected/types'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { form } from '../strings'
import { degrees } from '../../site/how'
import { sideText, useClashT } from '../viewer/clash-strings'
import { toldOf } from './affected'
import { groupText, metres } from './affected-words'
import { useC } from './strings'

export default function AffectedLine({ run, a, than, onSee }: { run: ClashRun; a: Affected; /** The version the rest of the page compares with. What an option does to the others is measured against the one that counts. */ than?: string | null; onSee: () => void }) {
  const c = useC(), tr = useClashT(), { groups } = toldOf(run, a), more = groups.length - (a.whole ? 0 : 1)
  const t = a.whole ? { title: a.whole.turn ? c('All of {{side}} has turned {{deg}}', { side: sideText(run, a.d, tr), deg: degrees(a.whole.turn, tr.lang) }) : c('All of {{side}} has moved {{d}}', { side: sideText(run, a.d, tr), d: metres(Math.hypot(...a.whole.by), tr.lang) }), why: run.seats?.length && run.seats.every((s) => s.ok) ? c('As they are now, the models are in their place.') : c('If the others have not moved too, nothing is where it was with them.') } : groups[0] && groupText(groups[0], c, tr)
  if (!t) return null
  return (
    <div data-testid="affected-line" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
      <div className="flex-1 min-w-[220px]">
        <p className="text-[13px] font-medium [overflow-wrap:anywhere]">{t.title}</p>
        <p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere] empty:hidden">{[than && a.from.deliveryId !== than && c('Here, compared with {{label}}.', { label: a.from.label }), t.why, more > 0 && form(c('And {{n}} more thing/And {{n}} more things', { n: fmtInt(more) }), more, tr.lang)].filter(Boolean).join(' ')}</p>
      </div>
      <Quiet className="!h-[44px] sm:!h-[34px]" onClick={onSee}>{c('See who is affected')}</Quiet>
    </div>
  )
}
