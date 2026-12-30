// The viewer's side of comparing: what App calls, in one place, so that App only
// says where. docs/COMPARE_ANYWHERE.md.

import { lazy, Suspense } from 'react'
import { askDropped, askWhat, showCompared, useCompareAny, type Asked } from '../../../lib/compare/any/open'
import '../../../lib/compare/any/gate'
import { ofScene, type Version } from '../../../lib/compare/any/version'
import { useSceneStore } from '../../../stores/sceneStore'
import type { ViewerAPI } from '../../../lib/viewer'

const Host = lazy(() => import('./CompareHost').then((m) => ({ default: m.CompareHost })))
/** Nothing is loaded until somebody asks. */
export default function AppCompare() {
  const on = useCompareAny((s) => !!s.asked || !!s.shown || !!s.dropped)
  return on ? <Suspense fallback={null}><Host /></Suspense> : null
}

export interface FromScene { viewer: ViewerAPI | null; /** Opens the comparator of always. */ openClassic: () => void }
function sceneOf(o: FromScene): Asked | null {
  const { models, activeModelId } = useSceneStore.getState()
  const bases = [...models].sort((a, b) => Number(b.id === activeModelId) - Number(a.id === activeModelId)).flatMap((m) => ofScene(m.id) ?? []).filter((v) => v.size > 0)
  return bases.length ? {
    bases, viewer: o.viewer,
    classic: (before, after) => {
      if (!before || !after) { o.openClassic(); return }
      void import('../revisionStore').then(({ giveRevision }) => giveRevision(before, after)).finally(o.openClassic)
    },
  } : null
}
/** The Compare button. With nothing on screen that can be compared, the comparator of always. */
export function compareScene(o: FromScene): void { const a = sceneOf(o); if (a) askWhat(a); else o.openClassic() }

/** Two models that are both on screen (the version banner): the scene is not painted. False: one has no file behind. */
export function comparePair(o: FromScene, baseId: string, headId: string): boolean {
  const a = sceneOf(o), of = (id: string): Version | undefined => a?.bases.find((v) => v.modelId === id), x = of(baseId), y = of(headId)
  if (!a || !x || !y) return false
  showCompared({ ...a, bases: [x, ...a.bases.filter((v) => v !== x)] }, [x, y])
  return true
}

/**
 * An IFC dropped on a scene. When it looks like another version of something on
 * it, the person is asked; when it does not, it goes on as always at once.
 */
export function compareOrAdd(o: FromScene, files: readonly File[], add: () => void): void {
  const a = files.length === 1 ? sceneOf(o) : null
  if (!a) { add(); return }
  void import('../../../lib/compare/any/dropped').then(({ looksLike }) => looksLike(files[0], a.bases)).then((like) => {
    if (like) askDropped({ file: files[0], like, add, asked: { ...a, bases: [like, ...a.bases.filter((v) => v !== like)] } }); else add()
  }, add)
}
