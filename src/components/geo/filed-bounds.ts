// ─── A model's box as its own file states it ─────────────────────────────────
// Where a model is on the earth comes from its file's coordinates. A model the
// app drew beside another one, or on the map, has been moved in the scene: its
// box is read back without that. A move made by hand counts, as it always did:
// it is the person's own correction of the place.

import { boundsAsFiled, poseOf } from '../../lib/coordination-datum'
import { useSceneStore } from '../../stores/sceneStore'
import type { ViewerAPI } from '../../lib/viewer'

export function filedBounds(viewer: ViewerAPI | null | undefined, modelId: string): ReturnType<ViewerAPI['getModelBounds']> {
  const b = viewer?.getModelBounds(modelId) ?? null
  if (!b || !viewer || useSceneStore.getState().models.find((m) => m.id === modelId)?.placedByHand) return b
  return boundsAsFiled(b, poseOf(viewer.getModelTransform(modelId)))
}
