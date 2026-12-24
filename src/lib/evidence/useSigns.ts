// Where the models are moved to today, for a screen that shows what was measured
// with them. With the site off it is nothing, at once, and nothing is opened.

import { useEffect, useState } from 'react'
import type { Delivery, Project } from '../workspace/projects/model'
import { isSiteOn } from './flag'
import { usePlacesTurn } from './rows'

const NONE: ReadonlyMap<string, string> = new Map()
/** Undefined while it is being read. */
export function useSigns(project: Project | undefined, versions: readonly Delivery[]): ReadonlyMap<string, string> | undefined {
  const on = isSiteOn() && !!project, n = usePlacesTurn(on ? project.id : ''), key = on ? `${project.id}|${versions.map((d) => d.id).join()}|${n}` : '', [v, set] = useState<{ key: string; signs: ReadonlyMap<string, string> }>()
  useEffect(() => {
    if (!key || !project) return
    let live = true
    void import('./seats').then((m) => m.signsNow(project, versions)).catch(() => NONE).then((signs) => { if (live) set({ key, signs }) })
    return () => { live = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return !on ? NONE : v?.key === key ? v.signs : undefined
}
