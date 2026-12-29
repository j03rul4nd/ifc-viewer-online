// The way to the map of the photos: only where there is one.

import { useEffect, useState } from 'react'
import { MapPinned } from 'lucide-react'
import { isSiteOn } from '../../../../../lib/evidence/flag'
import { proofCount } from '../../../../../lib/evidence/store'
import { MenuItem } from '../../../Pop'
import { Quiet } from '../../../ui'
import { openWorkspace } from '../../MyChecklist'
import { photoMapPath } from './path'
import { useMapWords } from './strings'

export default function MapButton({ projectId, menu }: { /** Without it, the photos of all the projects. */ projectId?: string; /** A line of a menu, that is closed with this. */ menu?: () => void }) {
  const { t } = useMapWords(), [n, setN] = useState(0)
  useEffect(() => { let on = true; if (isSiteOn()) void proofCount(projectId).then((x) => { if (on) setN(x) }); return () => { on = false } }, [projectId])
  if (n > 0 && menu) return <MenuItem onClick={() => { menu(); openWorkspace(photoMapPath(projectId)) }}>{t('Photos on the map')}</MenuItem>
  return n > 0 ? <Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => openWorkspace(photoMapPath(projectId))}><MapPinned size={15} aria-hidden />{t('Photos on the map')}</Quiet> : null
}
