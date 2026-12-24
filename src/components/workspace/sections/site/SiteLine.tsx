// The photos of the site on the page of a project: how many, and the way in.

import { useEvidence } from '../../../../lib/evidence/store'
import type { Project } from '../../../../lib/workspace/projects/model'
import { Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { sitePath } from './path'
import { useS } from './strings'

export default function SiteLine({ project }: { project: Project }) {
  const { t, many } = useS(), e = useEvidence(project.id)
  if (e === 'loading') return null
  return (
    <div data-testid="project-site" className="grid gap-x-8 gap-y-3 py-5 border-t border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0"><h3 className="text-[15px] font-medium">{t('Photos of the site')}</h3><p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{!e.ok ? t('This browser does not let us read what is kept here. Nothing was lost: close the other tabs of this page and try again.') : e.proofs.length ? many('{{n}} photo/{{n}} photos', e.proofs.length) : t('Drop them all at once: they sort themselves by visit and go to their place on the plan.')}</p></div>
      <Quiet className="!h-[44px] sm:!h-[36px] justify-self-start" onClick={() => openWorkspace(sitePath(project.id))}>{e.proofs.length ? t('See the photos') : t('Add photos')}</Quiet>
    </div>
  )
}
