// The door in "Add data": the free viewer loads nothing of this.

import { useEffect, useState, type ComponentType } from 'react'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { hasProjects } from '../../../../lib/workspace/together-url'

type Row = ComponentType<{ onClose: () => void }>
export default function FromProjectSlot({ onClose }: { onClose: () => void }) {
  const [on] = useState(() => hasProjects() && isSiteOn()), [Is, set] = useState<Row | null>(null)
  // With no network this row is not there, and the rest of the window works: it is asked for again the next time it opens.
  useEffect(() => { let here = on; if (on) void import('./FromProject').then((m) => { if (here) set(() => m.default) }, () => undefined); return () => { here = false } }, [on])
  return Is && <Is onClose={onClose} />
}
