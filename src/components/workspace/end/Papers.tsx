// The documents that go, one by one. A contract that goes by mistake does not
// come back, so each one that is not ticked says why.

import { useMemo, useState } from 'react'
import { spotsOf } from '../../../lib/evidence/spots'
import { whyNot } from '../../../lib/workspace/end/choose'
import { KINDS, type Job } from '../../../lib/workspace/end/job'
import { tiesOf } from '../../../lib/workspace/end/ties'
import { day } from '../../../lib/workspace/round-send/strings'
import { localDayOf } from '../../../lib/site/local-date'
import { fold } from '../search/fuzzy'
import { inputClass, Quiet } from '../ui'
import { useE } from './strings'

/** With more than these, a search. */
const MANY = 10
const ORDER = [null, 'table', 'older', 'loose', 'where', 'not-here'] as const

export default function Papers({ job, docs, lang, busy, onChange }: { job: Job; docs: ReadonlySet<string>; lang: string; busy: boolean; onChange: (ids: readonly string[], on: boolean) => void }) {
  const end = useE(), [find, setFind] = useState('')
  // In the order they start, so that none moves when it is ticked.
  const all = useMemo(() => {
    const every = { lang, kinds: new Set(KINDS), docs: new Set(job.documents.map((x) => x.p.id)) }
    return job.documents.map((x) => { const to = [...new Set([...tiesOf(x.p, job, every).map((t) => t.text), x.floor, x.zone].filter(Boolean))].join(' · '); const now = job.later.get(x.p.id)?.now; return { id: x.p.id, name: x.p.name, why: whyNot(x, job), mine: spotsOf(x.p).some((s) => s.to === 'task'), newer: now && { name: now.name, date: day(localDayOf(now.addedAt), lang) }, to, words: fold(`${x.p.name} ${to}`) } })
      .sort((a, b) => ORDER.indexOf(a.why) - ORDER.indexOf(b.why) || a.name.localeCompare(b.name, lang, { numeric: true }))
  }, [job, lang])
  const asked = fold(find.trim()).split(/\s+/), shown = all.filter((x) => asked.every((w) => x.words.includes(w)))
  // Two versions can have one name: the day tells them apart.
  const older = (n: { name: string; date: string }): string => end('There is a newer version: {{name}} ({{date}}).', n)
  const WHY = { table: end('It may have prices. It goes only if you tick it here.'), older: end('This one goes only if you tick it here.'), loose: end('Linked to nothing: look at it before giving it.'), where: end('It can say where it was recorded. It goes only if you tick it here.'), 'not-here': end('Its file is not in this browser.') }
  return (
    <div role="group" aria-label={end('Documents that go')} className="mb-2 rounded-[10px] border border-[var(--border)] p-3" data-testid="end-papers">
      <div className="flex flex-wrap items-center gap-2">
        {all.length > MANY && <input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label={end('Search by name or by what it is linked to')} placeholder={end('Search')} className={`${inputClass} !w-auto min-w-0 flex-[1_1_200px] !h-[44px] sm:!h-[34px]`} />}
        <Quiet disabled={busy} className="!h-[44px] sm:!h-[34px]" onClick={() => onChange(shown.filter((x) => x.why !== 'where' && x.why !== 'not-here' && x.why !== 'table').map((x) => x.id), true)}>{end('All')}</Quiet>
        <Quiet disabled={busy} className="!h-[44px] sm:!h-[34px]" onClick={() => onChange(shown.map((x) => x.id), false)}>{end('None')}</Quiet>
      </div>
      <ul className="mt-2 max-h-[45vh] overflow-y-auto overscroll-contain">
        {shown.map((x) => <li key={x.id}><label className="flex min-h-[44px] items-start gap-3 py-1.5 pl-1 cursor-pointer text-[14px]">
          <input type="checkbox" checked={docs.has(x.id) && x.why !== 'not-here'} disabled={busy || x.why === 'not-here'} onChange={(e) => onChange([x.id], e.target.checked)} className="mt-0.5 w-[18px] h-[18px] shrink-0 accent-[var(--accent)]" />
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{x.name}{x.to && <span className="block text-[13px] text-[var(--text-dim)]">{x.to}</span>}{(x.newer || x.why) && <span className="block text-[13px] text-[var(--text-dim)]">{[x.newer && older(x.newer), x.why && (x.why === 'loose' && x.mine ? end('Only in a task, and tasks do not go: look at it before giving it.') : WHY[x.why])].filter(Boolean).join(' ')}</span>}</span>
        </label></li>)}
      </ul>
      {!shown.length && <p role="status" className="mt-2 text-[13px] text-[var(--text-dim)]">{end('No document has those words.')}</p>}
    </div>
  )
}
