// The photos of the site on the page of a project: how many, and the way in.

import { isFilming } from '../../../../lib/evidence/filming'
import { hasMade } from '../../../../lib/evidence/levels'
import { routesOf } from '../../../../lib/evidence/route'
import { usePlaces } from '../../../../lib/evidence/rows'
import { isBare, useEvidence, useMap, type Evidence } from '../../../../lib/evidence/store'
import { useTaking } from '../../../../lib/evidence/taking'
import type { Project } from '../../../../lib/workspace/projects/model'
import { Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { sitePath } from './path'
import { useS } from './strings'
import TakingBar from './TakingBar'
import { useAhead } from './useAhead'
import Hint from '../../../covers/Hint'

/** What somebody brought or wrote already: with it, the site is not one more thing that could be done. */
function useBrought(project: Project): { e: Evidence; says: string[]; levels: boolean } | null {
  const { many } = useS(), e = useEvidence(project.id), places = usePlaces(project.id), map = useMap(project.id)
  if (e === 'loading' || places === 'loading' || map === 'loading') return null
  const plans = map?.over?.length ?? 0, walks = routesOf(places.rows).length
  return { e, says: [...(e.proofs.length ? [many('{{n}} photo/{{n}} photos', e.proofs.length)] : []), ...(plans ? [many('{{n}} plan/{{n}} plans', plans)] : []), ...(walks ? [many('{{n}} walk/{{n}} walks', walks)] : [])], levels: hasMade(places.rows) }
}

/** On the page of a version, that is where one lands after dropping a model: where the photos and the levels are. */
export function SiteLink({ project, first = false }: { project: Project; /** The first model of the project: who comes for the photos is told where they go. */ first?: boolean }) {
  const { t } = useS(), b = useBrought(project)
  useAhead(project, !!b && (b.says.length > 0 || b.levels))
  return b && (first || b.says.length > 0 || b.levels) ? <button type="button" data-testid="site-link" onClick={() => openWorkspace(sitePath(project.id))} className="min-h-[44px] sm:min-h-[28px] text-left text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:underline underline-offset-4 rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{[t('Levels, plans and photos of the site'), ...b.says].join(' · ')}</button> : null
}

/** `at`: over the numbers when there is something in it, and after them when it is only an offer. */
export default function SiteLine({ project, at, quiet }: { project: Project; at?: 'top' | 'end'; /** Its photos are already on the page: only what is happening, or is wrong. */ quiet?: boolean }) {
  const { t, many } = useS(), b = useBrought(project), taking = useTaking(project.id)
  // The page of a project has it twice, and one is enough.
  useAhead(project, !!b && (b.says.length > 0 || b.levels), at !== 'top')
  if (!b) return null
  const { e } = b, full = b.says.length > 0 || b.levels || !!taking?.busy; if (at && full !== (at === 'top')) return null
  const bare = taking?.busy || isFilming(project.id) ? 0 : e.proofs.filter(isBare).length
  if (quiet && e.ok && !bare && !taking?.busy) return null
  return (
    <div data-testid="project-site" className="grid gap-x-8 gap-y-3 py-5 border-t border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0"><h3 className="text-[15px] font-medium">{full && project.deliveries.length ? t('Levels, plans and photos of the site') : t('Photos and plans of the site')}</h3><p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{!e.ok ? t('This browser does not let us read what is kept here. Nothing was lost: close the other tabs of this page and try again.') : b.says.length ? [...b.says, ...(bare ? [many('{{n}} without its picture/{{n}} without their picture', bare)] : [])].join(' · ') : b.levels ? t('Its levels are written. What is missing is their plans and their photos.') : project.deliveries.length ? t('Drop the photos all at once: they sort themselves by visit. Drop also the plans you have, and each one goes to its level.') : t('It works with no model too: write the levels, lay a plan on each one and put the photos.')}</p>{taking?.busy && taking.at && <div className="mt-3 text-[13.5px]"><TakingBar projectId={project.id} first={taking.at} /></div>}</div>
      <Hint id="photos" project={project} side="left"><Quiet className="!h-[44px] sm:!h-[36px] justify-self-start" onClick={() => openWorkspace(sitePath(project.id))}>{e.proofs.length ? t('See the photos') : t('Photos and plans')}</Quiet></Hint>
    </div>
  )
}
