// ─── Splat layer store ──────────────────────────────────────────────────────────
// Serialisable state of the Gaussian-splat layers in the scene. The Spark
// objects live in src/lib/splat/splat-registry.ts; this store never holds a
// three.js object (repo convention).

import { create } from 'zustand'

export type Vec3 = [number, number, number]

/** Placement applied on top of the splat's own (georef) matrix. Rotation is Euler XYZ in radians. */
export interface SplatTransform {
  position: Vec3
  rotation: Vec3
  scale: number
}

export const IDENTITY_SPLAT_TRANSFORM: SplatTransform = { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 }

export interface SplatLayerEntry {
  id: string
  name: string
  count: number
  anchored: boolean
  visible: boolean
  /** 0..1 */
  opacity: number
  /** Radial reveal, 0..1 (1 = fully shown). */
  reveal: number
  transform: SplatTransform
}

interface SplatStore {
  layers: SplatLayerEntry[]
  add: (entry: SplatLayerEntry) => void
  patch: (id: string, patch: Partial<Omit<SplatLayerEntry, 'id'>>) => void
  remove: (id: string) => void
  clear: () => void
}

export const useSplatStore = create<SplatStore>((set) => ({
  layers: [],
  add: (entry) => set((s) => ({ layers: [...s.layers.filter((l) => l.id !== entry.id), entry] })),
  patch: (id, p) => set((s) => ({ layers: s.layers.map((l) => (l.id === id ? { ...l, ...p } : l)) })),
  remove: (id) => set((s) => ({ layers: s.layers.filter((l) => l.id !== id) })),
  clear: () => set({ layers: [] }),
}))
