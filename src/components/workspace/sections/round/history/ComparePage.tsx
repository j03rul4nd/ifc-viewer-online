// What changed between any two versions of a discipline? This is only its address,
// that can be sent to somebody: the screen is the one of every comparison
// (docs/COMPARE_ANYWHERE.md). /workspace/round/<project>/compare?from=&to=

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Skeleton } from '../../../ui'
import { closeCompare, showCompared, useCompareAny, type Several } from '../../../../../lib/compare/any/open'
import { ofDelivery } from '../../../../../lib/compare/any/version'
import { streamOf, type Project } from '../../../../../lib/workspace/projects/model'
import { chainName } from '../../projects/chain-name'
import { useJ } from '../../projects/strings'
import { openWorkspace, replaceWorkspace } from '../../MyChecklist'
import { useR } from '../strings'
import { askedSeveral, askedVersions, compareFromPath } from './place'
import { useH } from './strings'

const read = (): { from: string; to: string; several: Several | null } => ({ ...askedVersions(location.search), several: askedSeveral(location.search) })
function useAsked(): ReturnType<typeof read> {
  const [asked, set] = useState(read)
  useEffect(() => { const on = (): void => set(read()); addEventListener('popstate', on); return () => removeEventListener('popstate', on) }, [])
  return asked
}

export default function ComparePage({ project: p }: { project: Project | undefined }) {
  const h = useH(), r = useR(), j = useJ(), asked = useAsked(), title = useRef<HTMLHeadingElement>(null)
  const a = p?.deliveries.find((d) => d.id === asked.from), b = p?.deliveries.find((d) => d.id === asked.to), both = !asked.several && !!a && !!b && a !== b, several = asked.several && p?.deliveries.length ? asked.several : null
  useEffect(() => {
    if (!p || !(several || (a && b && both))) return
    if (several) showCompared({ bases: [], projectId: p.id, several }, [])
    else { const [x, y] = [a!, b!].map((d) => ofDelivery(p, d, chainName(j, p, streamOf(d)))); showCompared({ bases: [y], projectId: p.id }, [x, y]) }
    // Left, by any of its ways: back to the project, unless it led somewhere else.
    let here = true
    const off = useCompareAny.subscribe((s) => { if (here && !s.shown && !s.asked) { here = false; if (compareFromPath(location.pathname)) replaceWorkspace(`projects/${p.id}`) } })
    return () => { here = false; off(); closeCompare() }
  }, [p?.id, a?.id, b?.id, !!several]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!both && !several && (!document.activeElement || document.activeElement === document.body)) title.current?.focus({ preventScroll: true }) }, [both, several])
  if (both || several) return <div data-testid="compare-page"><Skeleton rows={4} /></div>
  const known = a ?? b
  return (
    <div data-testid="compare-page">
      <button type="button" onClick={() => openWorkspace(p ? `projects/${p.id}` : 'projects')} className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] mb-2 max-w-full text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronLeft aria-hidden size={15} className="shrink-0" /><span className="truncate">{p?.name ?? r('Go to Projects')}</span></button>
      <h1 ref={title} tabIndex={-1} className="text-[22px] font-semibold tracking-[-0.015em] outline-none">{p ? h('Compare two versions') : h('The project is not in this browser')}</h1>
      {p && <p className="mt-2 text-[14px] text-[var(--text-dim)]">{h('One of the two versions is not in this project any more.')}{known ? ` (${known.label})` : ''}</p>}
    </div>
  )
}
