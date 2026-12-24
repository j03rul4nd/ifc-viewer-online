// The first thing this version did to the others, in one sentence, on its page.
import { Quiet, fmtInt } from '../../../ui'
import type { Affected } from '../../../../../lib/workspace/round-affected/types'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { form } from '../strings'
import { useClashT } from '../viewer/clash-strings'
import { toldOf } from './affected'
import { groupText } from './affected-words'
import { useC } from './strings'

export default function AffectedLine({ run, a, onSee }: { run: ClashRun; a: Affected; onSee: () => void }) {
  const c = useC(), tr = useClashT(), { groups } = toldOf(run, a), t = groups[0] && groupText(groups[0], c, tr), more = groups.length - 1
  if (!t) return null
  return (
    <div data-testid="affected-line" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div className="flex-1 min-w-[220px]">
        <p className="text-[14px] font-medium [overflow-wrap:anywhere]">{t.title}</p>
        <p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere] empty:hidden">{[t.why, more > 0 && form(c('And {{n}} more thing/And {{n}} more things', { n: fmtInt(more) }), more, tr.lang)].filter(Boolean).join(' ')}</p>
      </div>
      <Quiet className="!h-[44px] sm:!h-[34px]" onClick={onSee}>{c('See who is affected')}</Quiet>
    </div>
  )
}
