// On the page of the project: the link others use to send their files, and if
// something that came by it is still waiting.

import { useState } from 'react'
import type { Project } from '../../../../lib/workspace/projects/model'
import { MenuItem } from '../../Pop'
import { Quiet } from '../../ui'
import { useI } from './strings'
import { createLink, useInbox } from './useInbox'

/** In "More", while there is no link and nothing has arrived. */
export function InboxItem({ project, onOpen }: { project: Project; onOpen: () => void }) {
  const { t } = useI(), { is, set, arrived } = useInbox(project)
  return is === 'on' && !set?.link && !arrived.length ? <MenuItem onClick={onOpen}>{t('Files that others send you')}</MenuItem> : null
}

export default function InboxLine({ project, onOpen, brief }: { project: Project; onOpen: () => void; /** Only when there is something in it. */ brief?: boolean }) {
  const { t, many } = useI(), { is, set, arrived, fresh } = useInbox(project), [making, setMaking] = useState(false)
  if (is !== 'on') return null
  const open = !!set?.link || arrived.length > 0
  if (brief && !open) return null
  return (
    <div data-testid="project-inbox" className="grid gap-x-8 gap-y-3 py-5 border-t border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0"><h3 className="text-[15px] font-medium">{t('Files that others send you')}</h3><p className={`mt-1 text-[13.5px] ${fresh ? '' : 'text-[var(--text-dim)]'}`}>{!open ? t('Share one link. Whoever has it sends their IFC without an account. It is checked by itself and arrives here.') : fresh ? many('{{n}} arrived and is not in the project yet/{{n}} arrived and are not in the project yet', fresh) : arrived.length ? t('All that arrived is in the project') : t('The link is open. Nothing has arrived yet.')}</p></div>
      <Quiet className="justify-self-start !h-[44px] sm:!h-[36px]" disabled={making} onClick={() => { if (open) { onOpen(); return } setMaking(true); /* Its page says it if it could not be made. */ void createLink(project, set).finally(onOpen) }}>{!open ? t('Create the link') : fresh ? t('See them') : t('See the link')}</Quiet>
    </div>
  )
}
