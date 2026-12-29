// The window of what did not come in of a copy, over whatever page there is.

import { Suspense, useState } from 'react'
import { page } from '../../../page'
import { setCame, setPart, useCame, usePart } from './what-lacks'

const NotWhole = page(() => import('./NotWhole')), Changed = page(() => import('./Changed'))
export default function Lacks() {
  const p = usePart(), came = useCame(), [busy, setBusy] = useState(false)
  if (!p && (came.changed.length || came.hours.length || came.unkept.length || came.renumbered.length || came.apart?.length)) return <Suspense fallback={null}><Changed list={came.changed} hours={came.hours} aside={came} onClose={() => setCame([])} /></Suspense>
  return p && <Suspense fallback={null}><NotWhole of={p.of} busy={busy} onMore={(l) => { setBusy(true); void p.more(l).finally(() => setBusy(false)) }} onClose={() => setPart(null)} /></Suspense>
}
