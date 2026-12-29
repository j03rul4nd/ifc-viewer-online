// The viewer's side of what is mine: App lends its filters here and knows nothing
// else. The free viewer renders nothing and loads nothing. docs/OPEN_MINE.md.

import { lazy, Suspense, useEffect, useRef, type RefObject } from 'react'
import { lend, useMine } from '../../lib/open-mine/state'
import { hasProjects } from '../../lib/workspace/together-url'
import { useSceneStore } from '../../stores/sceneStore'
import type { ViewerAPI } from '../../lib/viewer'

const Host = lazy(() => import('./MineHost'))

export interface Lent {
  api: RefObject<ViewerAPI | null>
  hidden: ReadonlySet<string>; isolated: string | null; element: number | null; elementModel: string | null
  /** Isolated in another way, that a scene cannot say. */
  other: boolean
  setHidden: (s: Set<string>) => void; setIsolated: (s: string | null) => void; setElement: (n: number | null) => void; setElementModel: (s: string | null) => void
  /** The window of «Open IFC» is open, or something else takes the whole view. */
  busy: boolean
  onOpenIfc: () => void
}
const on = hasProjects()
export default function AppMine(p: Lent) { return on ? <Lender {...p} /> : null }

function Lender(p: Lent) {
  const now = useRef(p); now.current = p
  useEffect(() => lend({
    api: () => now.current.api.current,
    filters: () => { const { hidden, isolated, element, elementModel, other } = now.current; return { hidden, isolated, element, elementModel, other } },
    setFilters: (f) => { const n = now.current; n.setHidden(new Set(f.hidden)); n.setIsolated(f.isolated); n.setElement(f.element); n.setElementModel(f.elementModel) },
  }), [])
  // Without models and without any of mine there is nothing to say.
  const some = useSceneStore((s) => s.models.length > 0), step = useMine((s) => !!s.step)
  return some || step || !p.busy ? <Suspense fallback={null}><Host hidden={p.hidden} busy={p.busy} onOpenIfc={p.onOpenIfc} /></Suspense> : null
}
