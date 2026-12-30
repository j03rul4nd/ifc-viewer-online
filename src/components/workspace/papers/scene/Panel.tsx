// The papers that are in the 3D, and the ones of the project that can be put.

import { Focus, MoreHorizontal, X } from 'lucide-react'
import { tellRows, untellRows } from '../../../../lib/evidence/rows'
import { handsNow } from '../../../../lib/open-mine/state'
import type { SeatSaid } from '../../../../lib/workspace/papers/order'
import { useIn3d } from '../../../../lib/workspace/papers/placing'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { toast } from '../../../../stores/toastStore'
import { MenuItem, Pop } from '../../Pop'
import { sheetsPath } from '../../sections/site/path'
import { useY } from '../strings'
import Choose from './Choose'
import type { Main } from './on'
import type { Pinned } from './Pins'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', icon = `grid h-[44px] w-[44px] sm:h-[28px] sm:w-[28px] shrink-0 place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`

export default function Panel({ main, pinned, turned, say, onSee, onClose }: { main: Main; pinned: readonly Pinned[]; turned: boolean; say: (text: string, undo?: () => Promise<boolean>) => void; onSee: (x: Pinned) => void; onClose: () => void }) {
  const y = useY(), set = useIn3d((s) => s.set), { project } = main
  const tell = (x: Pinned, what: Partial<SeatSaid>, text: string): void => void tellRows(project.id, loadPerson(), 'person', [{ id: x.s.id, kind: 'paperseat', set: what }]).then((id) => { if (id === null) toast(y('It could not be saved, and nothing changed. This browser may have no room left.'), 'error'); else say(text, () => untellRows(project.id, id)) })
  const go = ({ at, s }: Pinned): void => { const d = s.as === 'sheet' ? Math.max(8, s.wide) : 6; handsNow()?.api()?.setCameraLookAt({ x: at.x + d * 0.6, y: at.y + d * 0.7, z: at.z + d * 0.6 }, at, true) }
  const size = (x: Pinned, by: number): void => tell(x, { wide: x.s.wide * by, sure: false }, y('{{name}} has another size.', { name: x.name }))
  return (
    <div data-ground="" data-testid="papers-panel" className="max-h-full overflow-y-auto p-3 text-[13px] text-[var(--text)]">
      <div className="mb-2 flex items-center"><h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{y('Papers of {{name}}', { name: project.name })}</h2><button type="button" aria-label={y('Close')} onClick={onClose} className={icon}><X aria-hidden size={15} /></button></div>
      {turned && <p role="alert" className="mb-2 text-[var(--warn)]">{y('This model was turned by hand. Put it back as it was, and then its papers fit.')}</p>}
      {pinned.length > 0 && <section className="mb-4"><h3 className="mb-1 text-[12px] font-medium text-[var(--text-dim)]">{y('In the 3D')}</h3><ul className="m-0 list-none p-0">{pinned.map((x) => (
        <li key={x.s.id} className="flex items-center rounded-[8px] hover:bg-[var(--point)]"><button type="button" onClick={() => onSee(x)} className={`min-w-0 flex-1 truncate rounded-[6px] px-2 py-1.5 text-left max-sm:min-h-[44px] ${ring}`}>{x.name}</button>
          <button type="button" aria-label={y('Go to {{name}}', { name: x.name })} title={y('Go to {{name}}', { name: x.name })} onClick={() => go(x)} className={icon}><Focus aria-hidden size={15} /></button>
          <Pop label={x.name} width={250} align="end" button={({ toggle, ref, open }) => <button ref={ref} type="button" aria-label={y('More of {{name}}', { name: x.name })} aria-expanded={open} onClick={toggle} className={icon}><MoreHorizontal aria-hidden size={16} /></button>}>{(done) => { const then = (f: () => void) => () => { done(); f() }; return <div className="py-1">
            <MenuItem onClick={then(() => set({ placing: { ids: [x.p.id], names: x.name, seat: x.s.id } }))}>{y('Move it')}</MenuItem>
            {x.s.as === 'sheet' && !x.s.over && <><MenuItem onClick={() => tell(x, { turn: (x.s.turn + 90) % 360 }, y('{{name}} is turned.', { name: x.name }))}>{y('Turn it')}</MenuItem><MenuItem onClick={() => size(x, 1.1)}>{y('Larger')}</MenuItem><MenuItem onClick={() => size(x, 1 / 1.1)}>{y('Smaller')}</MenuItem><MenuItem onClick={then(() => window.open(`${import.meta.env.BASE_URL}workspace/${sheetsPath(project.id, '')}`, '_blank', 'noopener'))}>{y('Lay it exactly, on the plan')}</MenuItem></>}
            {x.s.as !== 'photo' && <MenuItem onClick={then(() => tell(x, x.s.as === 'sheet' ? { as: 'pin' } : { as: 'sheet', ...(x.s.wide ? {} : { wide: 20 }) }, y('{{name}} is seen in another way.', { name: x.name })))}>{x.s.as === 'sheet' ? y('Only a sign that opens it') : y('Lying on the floor')}</MenuItem>}
            <MenuItem danger onClick={then(() => tell(x, { gone: true }, y('{{name}} is not in the 3D any more. It is still in the project.', { name: x.name })))}>{y('Take it out of the 3D')}</MenuItem></div> }}</Pop></li>))}</ul></section>}
      <h3 className="mb-1 text-[12px] font-medium text-[var(--text-dim)]">{y('Put one in the 3D')}</h3>
      <Choose main={main} on={new Set(pinned.map((x) => x.s.paper))} onPick={(p, name) => set({ placing: { ids: [p.id], names: name } })} />
    </div>
  )
}
