// The way in to the graphs, from the menu of the work and of a project.

import { isSiteOn } from '../../../lib/evidence/flag'
import { writeFigure } from '../../../lib/workspace/figures/place'
import { MenuItem } from '../Pop'
import { openWorkspace } from '../sections/MyChecklist'
import { useFig } from './strings'

export default function FiguresItem({ project, onPick }: { project?: string; onPick: () => void }) {
  const { t } = useFig()
  if (!isSiteOn()) return null
  return <MenuItem onClick={() => { onPick(); openWorkspace(writeFigure({ ask: null, beside: [], project: project ?? '' })) }}>{t('Graphs')}</MenuItem>
}
