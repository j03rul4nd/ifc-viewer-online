// The versions, over their columns: how each one is called, when it came, what
// is in it when it is a day of several models, and which one somebody says holds.

import type { Column } from '../../../../lib/compare/any/many-run'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { Holds } from '../../../../lib/workspace/round/holds'
import { dayOf } from '../look'
import { HoldsCell } from './Holds'
import { useM } from './strings'
import type { Chosen } from './useSet'

export default function Heads({ cols, project, set, wide, holds, onHold }: { cols: readonly Column[]; project?: Project; set: Chosen; wide: boolean; holds: Holds | null; onHold: (deliveryId: string) => void }) {
  const { t, lang } = useM(), n = cols.length, one = set.parts.length === 1
  return (
    <div data-testid="many-heads" className="sticky top-0 z-[2] grid gap-x-[3px] px-4 py-2.5 bg-[var(--surface)] shadow-[0_1px_0_var(--hair)]" style={{ gridTemplateColumns: `${wide ? 'minmax(240px, 1.1fr) ' : ''}repeat(${n}, minmax(0, 1fr))` }}>
      {wide && <span className="self-end pr-3 text-[12px] text-[var(--text-dim)]">{t('A band that goes on is the same piece. Where it breaks, it changed.')}</span>}
      {cols.map((c) => {
        const v = one ? c.of[set.parts[0].stream] : null, d = v?.of && project?.deliveries.find((x) => x.id === v.of!.deliveryId)
        return (
          <div key={c.key} className="min-w-0 pr-2" title={v?.fileName}>
            <p className="text-[15px] font-semibold [overflow-wrap:anywhere] line-clamp-2">{c.label}</p>
            {c.at && <p className="text-[12px] text-[var(--text-dim)]">{dayOf(c.at, lang)}</p>}
            {!one && wide && <p className="text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{set.parts.map((p) => `${p.name} ${c.of[p.stream]?.name ?? '–'}`).join(' · ')}</p>}
            {project && d && <HoldsCell project={project} d={d} said={holds} onAsk={() => onHold(d.id)} />}
          </div>
        )
      })}
    </div>
  )
}
