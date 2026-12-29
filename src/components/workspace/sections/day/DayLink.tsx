// The way to another day, from the project and from its photos.

import { CalendarDays } from 'lucide-react'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { useRoundOn } from '../round/on'
import { dayPath } from './path'
import { useD } from './strings'

/** `className`: as a link among others; without it, a button. */
export default function DayLink({ projectId, className }: { projectId: string; className?: string }) {
  const { t } = useD(), on = useRoundOn() && isSiteOn(), go = (): void => openWorkspace(dayPath(projectId))
  if (!on) return null
  return className ? <button type="button" onClick={go} className={className}>{t('See another day')}</button> : <Quiet className="!h-[44px] sm:!h-[36px]" onClick={go}><CalendarDays size={15} aria-hidden />{t('See another day')}</Quiet>
}
