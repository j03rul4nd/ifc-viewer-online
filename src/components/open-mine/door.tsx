// The door in the window of «Open IFC»: asked without loading the workspace.

import { lazy, Suspense } from 'react'
import { hasProjects } from '../../lib/workspace/together-url'

const Door = lazy(() => import('./MineDoor'))
/** Some project with a version, at a glance: who has none sees the window of always. */
export function hasMine(): boolean {
  if (!hasProjects()) return false
  try { return (localStorage.getItem('ifc:workspace-projects:v1') ?? '').includes('"sha256"') } catch { return false }
}
export default function DoorSlot({ onOpened }: { onOpened: () => void }) { return <Suspense fallback={<div className="h-[86px]" />}><Door titled={false} onOpened={onOpened} /></Suspense> }
