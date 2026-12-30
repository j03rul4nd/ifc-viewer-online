// In "Add data", before anything else: what the project of this model already
// has. One press, and it waits to be put where one points.

import { useIn3d } from '../../../../lib/workspace/papers/placing'
import { usePlaces } from '../../../../lib/evidence/rows'
import { seatsOf } from '../../../../lib/workspace/papers/seats'
import { Quiet } from '../../ui'
import { useY } from '../strings'
import Choose from './Choose'
import { useMain, type Main } from './on'

export default function FromProject({ onClose }: { onClose: () => void }) { const main = useMain(); return main ? <Its main={main} onClose={onClose} /> : null }
function Its({ main, onClose }: { main: Main; onClose: () => void }) {
  const y = useY(), rows = usePlaces(main.project.id), on = new Set(rows === 'loading' ? [] : seatsOf(rows.rows).map((s) => s.paper)), set = useIn3d((s) => s.set)
  return (
    <section data-ground="" data-testid="from-project" className="text-[var(--text)]">
      <div className="mb-2 flex items-center gap-3"><h3 className="min-w-0 flex-1 truncate text-[13px] font-medium">{y('Already in {{name}}', { name: main.project.name })}</h3><Quiet onClick={() => { set({ open: true }); onClose() }}>{y('See all')}</Quiet></div>
      <Choose main={main} on={on} most={8} search={false} onPick={(p, name) => { set({ placing: { ids: [p.id], names: name } }); onClose() }} />
    </section>
  )
}
