// Somebody who may look at a shared project and not change it: sees all of this page
// and nothing in it writes. While it is being asked again, what was known stays.

import { useRef } from 'react'
import { useSharing } from '../../../../lib/workspace/share/live'

export function useLooks(projectId: string): boolean {
  const now = useSharing().how[projectId]?.now, last = useRef(false)
  if (now && now !== 'working' && now !== 'no-net') last.current = now === 'looks'
  return last.current
}
