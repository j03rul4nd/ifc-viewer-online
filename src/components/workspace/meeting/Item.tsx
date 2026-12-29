// The line of a menu that opens the meeting, of everything or of one project.

import { NONE } from '../../../lib/workspace/work/work-all'
import { useL } from '../links/strings'
import { MenuItem } from '../Pop'
import { openWorkspace } from '../sections/MyChecklist'
import { meetingPath } from './path'

export default function MeetingItem({ project = '', onPick }: { project?: string; onPick: () => void }) {
  const l = useL()
  return <MenuItem onClick={() => { onPick(); openWorkspace(meetingPath(project === NONE ? '' : project)) }}>{l('Meeting')}</MenuItem>
}
