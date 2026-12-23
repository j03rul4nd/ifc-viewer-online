// ─── Is the original IFC here? ────────────────────────────────────────────────
// A model opened from a server conversion (`/?frag=`) has its geometry, tree and
// properties, but no IFC bytes. Whatever reads the bytes (validate, IDS, export,
// edit, quantities) asks here first and says so in plain words.

import i18n from 'i18next'
import { modelRegistry } from './model-registry'
import { toast } from '../stores/toastStore'

/** Registered, but without its IFC bytes. An unknown id is not "missing its IFC". */
export function lacksIfc(modelId: string | null | undefined): boolean {
  return !!modelId && modelRegistry.getBuffer(modelId) === null && modelRegistry.get(modelId) !== null
}

export const needsIfcText = (): string => i18n.t('toasts:model.needsIfc')

/** Toast why nothing happened; true when the model lacks its IFC. */
export function refuseWithoutIfc(modelId: string | null | undefined): boolean {
  if (!lacksIfc(modelId)) return false
  toast(needsIfcText(), 'info')
  return true
}
