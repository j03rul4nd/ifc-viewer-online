// A question answered in a card: its name opens it large, and so does any of its
// points, with what it is made of. A kept one whose project is not here says so.

import { useState } from 'react'
import { asked, writeFigure, type FigurePlace } from '../../../lib/workspace/figures/place'
import { projectsIn } from '../../../lib/workspace/figures/keep'
import { openWorkspace } from '../sections/MyChecklist'
import { Skeleton } from '../ui'
import { askName } from './beside-asks'
import type { Figures } from './facts'
import { Drawing } from './Figure'
import type { Spot } from './Graph'
import { useFig } from './strings'

export default function Small({ place, name, x, tools }: { place: FigurePlace; name?: string; x: Figures; tools?: React.ReactNode }) {
  const { t } = useFig(), [at, setAt] = useState<Spot | null>(null), gone = x.ready ? projectsIn(place).filter((id) => !x.all.projects.some((p) => p.id === id)) : []
  const q = asked({ ...place, start: false }, x.all.today)[0], one = x.of(q), title = name ?? askName(x.f, x.name, q), path = (s?: Spot): string => writeFigure({ ...place, at: s && one ? `${one.a.steps[s.i].key}~${one.a.series[s.s].key}` : '' })
  const go = (s?: Spot): void => openWorkspace(path(s))
  return (
    <section data-testid="fig-small" className="min-w-0" aria-label={title}>
      <div className="mb-2 flex items-center gap-2"><h3 className="min-w-0 flex-1 text-[13px] font-medium [overflow-wrap:anywhere]"><a href={`${import.meta.env.BASE_URL ?? '/'}workspace/${path()}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go() }} className="inline-flex items-center min-h-[44px] sm:min-h-[28px] rounded-[6px] text-[var(--text)] no-underline hover:underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{title}</a></h3>{tools}</div>
      {gone.length > 0 ? <p data-testid="fig-lost" className="text-[13px] text-[var(--text-dim)]">{t('Its project is not here any more.')}</p>
        : !one ? <Skeleton rows={2} /> : <Drawing a={one.a} say={one.say} form={q.form} height={132} at={at} onAt={setAt} held={null} onHold={(s) => { if (s) go(s) }} />}
    </section>
  )
}
