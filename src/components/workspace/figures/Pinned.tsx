// The graphs that somebody put in Today or in a project. Without any, nothing of
// this is read but that there are none.

import { useMemo } from 'react'
import { asked } from '../../../lib/workspace/figures/place'
import { projectsIn, type Kept, type Pin } from '../../../lib/workspace/figures/keep'
import { today } from '../../../lib/workspace/work/work-all'
import { useFigures } from './facts'
import Small from './Small'
import { useFig } from './strings'
import { useKeptFigures } from './useKeptFigures'

export default function Pinned({ where, project = '', className = '' }: { where: Pin; project?: string; className?: string }) {
  const kept = useKeptFigures(), list = kept?.list.filter((k) => k.pins.includes(where) && (where === 'today' || projectsIn(k.place).includes(project))) ?? []
  return list.length ? <These list={list} project={project} className={className} /> : null
}
function These({ list, project, className }: { list: readonly Kept[]; project: string; className: string }) {
  const { t } = useFig(), key = list.map((k) => k.ask).join('|'), day = today(), asks = useMemo(() => list.flatMap((k) => asked(k.place, day).slice(0, 1)), [key, day]), x = useFigures(asks, project) // eslint-disable-line react-hooks/exhaustive-deps
  return <section data-testid="fig-pinned" className={className}><h2 className="mb-3 text-[15px] font-semibold">{t('Graphs')}</h2><div className="grid gap-x-10 gap-y-8 grid-cols-1 lg:grid-cols-2">{list.map((k) => <Small key={k.id} place={k.place} name={k.name} x={x} />)}</div></section>
}
