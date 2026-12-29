// Two people changed the same rule: both are seen, and one is chosen.

import { useState } from 'react'
import type { EirRule } from '../../../../lib/eir/eir-types'
import { Dialog, Primary, Quiet } from '../../ui'
import { beside } from './beside'
import { useR } from './rules-i18n'
import type { Doubt } from './team-library'

export default function JoinDialog({ d, describe, onDone }: { d: Doubt; describe: (r: EirRule) => string; onDone: (pick: ReadonlyMap<string, 'mine' | 'theirs'> | null) => void }) {
  const r = useR(), [pick, setPick] = useState<ReadonlyMap<string, 'mine' | 'theirs'>>(new Map())
  const option = (id: string, who: 'mine' | 'theirs', rule: EirRule | undefined, other: EirRule | undefined) => (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-[var(--border)] px-3 py-2 text-[13px] has-[:checked]:border-[var(--text-dim)]">
      <input type="radio" name={id} className="mt-[3px] accent-[var(--accent)]" checked={pick.get(id) === who} onChange={() => setPick(new Map(pick).set(id, who))} />
      <span className="min-w-0 [overflow-wrap:anywhere]"><span className="block text-[12px] text-[var(--text-faint)]">{who === 'mine' ? r('Yours') : r('The one already saved')}</span>{rule ? describe(rule) : r('Rule removed')}{rule && beside(rule, other, r).map((x) => <span key={x.label} className="block text-[12.5px]"><span className="text-[var(--text-dim)]">{x.label}:</span> <bdi>{x.text}</bdi></span>)}</span>
    </label>
  )
  return (
    <Dialog size="lg" title={r('Somebody else changed “{{name}}” at the same time', { name: d.theirs.name })} dismissable={false} onClose={() => undefined}
      footer={<><Quiet onClick={() => onDone(null)}>{r('Drop my changes')}</Quiet><Primary disabled={pick.size < d.clashes.length} onClick={() => onDone(pick)}>{r('Join them')}</Primary></>}>
      <div className="space-y-4">
        {d.clashes.length > 0 && <p className="text-[13px] text-[var(--text-dim)]">{r('The rest is already joined. Choose only in these.')}</p>}
        {d.notDone && <p className="text-[13px]">{r('The version you sent or approved has changed meanwhile, so it is still a draft. Read it again.')}</p>}
        {d.clashes.map((c) => <div key={c.id} className="space-y-1.5">{option(c.id, 'mine', c.mine, c.theirs)}{option(c.id, 'theirs', c.theirs, c.mine)}</div>)}
      </div>
    </Dialog>
  )
}
