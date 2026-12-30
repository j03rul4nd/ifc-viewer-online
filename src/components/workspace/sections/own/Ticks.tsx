// In the list of a plan: the drawings and the maps that go over it, seen or not.
// The rest of what can be done with them is on their page.

import { broughtId } from '../../../../lib/evidence/own/said'
import type { OwnGround } from '../../../../lib/evidence/own-ground'
import { tellRows } from '../../../../lib/evidence/rows'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { Middle } from '../../kit/Bits'
import { useO } from './strings'
import type { Brought } from './useBrought'

export default function BroughtTicks({ projectId, brought: b, own }: { projectId: string; brought: Brought; own: readonly OwnGround[] }) {
  const { t } = useO(), over = own.filter((g) => b.beside.get(g.id)?.over), list = [...over.map((g) => ({ id: g.id, name: g.name, on: b.beside.get(g.id)!.on !== false, gone: false })), ...[...b.drawings].reverse().map((d) => ({ id: d.id, name: d.name, on: d.on, gone: b.gone.has(d.id) }))]
  if (!list.length) return null
  return (
    <div data-testid="site-brought" className="mt-2 pt-3 border-t border-[var(--border)]">
      <p className="text-[13px] font-medium text-[var(--text-dim)]">{t('Maps and drawings of the place')}</p>
      <ul>{list.map((x) => <li key={x.id}>
        <label className="flex items-center gap-2.5 min-h-[44px] sm:min-h-[34px] text-[13px]"><input type="checkbox" checked={x.on} onChange={() => void tellRows(projectId, loadPerson(), 'person', [{ id: broughtId(x.id), kind: 'brought', set: { on: !x.on } }])} className="shrink-0" /><Middle text={x.name} /></label>
        {x.gone && <p className="pl-[26px] pb-1 text-[12px] text-[var(--text-dim)]">{t('Its file is not in this browser.')}</p>}
      </li>)}</ul>
    </div>
  )
}
