// The photos of the site on the page of a project: how many, and the way in.

import { isBare, useEvidence } from '../../../../lib/evidence/store'
import { useTaking } from '../../../../lib/evidence/taking'
import type { Project } from '../../../../lib/workspace/projects/model'
import { Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { sitePath } from './path'
import { useS } from './strings'
import TakingBar from './TakingBar'

export default function SiteLine({ project }: { project: Project }) {
  const { t, many } = useS(), e = useEvidence(project.id), taking = useTaking(project.id)
  if (e === 'loading') return null
  const bare = taking?.busy ? 0 : e.proofs.filter(isBare).length
  return (
    <div data-testid="project-site" className="grid gap-x-8 gap-y-3 py-5 border-t border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0"><h3 className="text-[15px] font-medium">{project.deliveries.length ? t('Photos of the site') : t('Photos and plans of the site')}</h3><p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{!e.ok ? t('This browser does not let us read what is kept here. Nothing was lost: close the other tabs of this page and try again.') : e.proofs.length ? [many('{{n}} photo/{{n}} photos', e.proofs.length), ...(bare ? [many('{{n}} without its picture/{{n}} without their picture', bare)] : [])].join(' · ') : project.deliveries.length ? t('Drop them all at once: they sort themselves by visit and go to their place on the plan.') : t('It works with no model too: write the levels, lay a plan on each one and put the photos.')}</p>{taking?.busy && taking.at && <div className="mt-3 text-[13.5px]"><TakingBar projectId={project.id} first={taking.at} /></div>}</div>
      <Quiet className="!h-[44px] sm:!h-[36px] justify-self-start" onClick={() => openWorkspace(sitePath(project.id))}>{e.proofs.length ? t('See the photos') : project.deliveries.length ? t('Add photos') : t('Photos and plans')}</Quiet>
    </div>
  )
}
