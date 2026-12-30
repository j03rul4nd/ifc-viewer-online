// In Today, one line for each project where something is in the way of what begins
// in the next days. With nothing in the way, or nothing read, it is not there.

import { useEffect, useMemo, useState } from 'react'
import { placesOf } from '../../../../../lib/evidence/rows'
import { isoDay } from '../../../../../lib/workspace/build/days'
import { stops, tiedOf } from '../../../../../lib/workspace/build-people/bar'
import { beginSoon } from '../../../../../lib/workspace/build-people/soon'
import { inTheWay, type InTheWay } from '../../../../../lib/workspace/build-people/way'
import { SOON } from '../../../../../lib/workspace/build/plans'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { useAll } from '../../all-work/data'
import { openWorkspace } from '../../MyChecklist'
import { daysPath } from '../../site/path'
import { readKept } from '../seen'
import { openText, piecesText, whenText } from './Rest'
import { ring } from './Rows'
import { useP } from './strings'

export default function TodayLine({ projects, className = '' }: { projects: readonly Project[]; className?: string }): JSX.Element | null {
  const p = useP(), all = useAll(), { today } = all, [found, setFound] = useState<Array<{ project: Project; way: InTheWay[] }>>([])
  const tied = useMemo(() => all.entries.filter((e) => e.projectId && stops(e)).map((e) => ({ of: e.projectId, t: tiedOf(e) })).filter(({ t }) => t.pieces.length || t.tasks.length), [all.entries])
  useEffect(() => {
    let live = true; const from = isoDay(today); if (from === null || !all.ready) return
    void (async () => {
      const out: typeof found = []
      for (const project of projects) {
        const l = tied.flatMap((x) => (x.of === project.id ? [x.t] : [])); if (!l.length) continue
        const way = inTheWay(l, await beginSoon(project, (await placesOf(project.id)).rows, readKept(project.id).still ?? [], from, SOON), today); if (!live) return
        if (way.length) out.push({ project, way })
      }
      if (live) setFound(out)
    })().catch(() => undefined)
    return () => { live = false }
  }, [projects, tied, today, all.ready])
  if (!found.length) return null
  return (
    <section aria-labelledby="today-way" data-testid="today-way" className={className}>
      <h2 id="today-way" className="mb-1 text-[15px] font-semibold">{p.t('In the way')}</h2>
      <ul className="k-rows m-0 p-0 list-none max-w-[720px]">{found.map(({ project, way: [w, ...rest] }) => <li key={project.id}><button type="button" onClick={() => openWorkspace(daysPath(project.id, '', today))} className={`w-full min-h-[44px] py-2 text-left text-[13px] rounded-[6px] hover:underline underline-offset-2 [overflow-wrap:anywhere] ${ring}`}>
        <span className="font-medium">{piecesText(p, w)}</span> {whenText(p, w)}: {openText(p, w, all.by)}
        <span className="block text-[12px] text-[var(--text-dim)]">{[project.name, w.who.map(all.name).join(', ') || p.t('Nobody has it'), rest.length ? p.t('See all {{n}}', { n: rest.length + 1 }) : ''].filter(Boolean).join(' · ')}</span>
      </button></li>)}</ul>
    </section>
  )
}
