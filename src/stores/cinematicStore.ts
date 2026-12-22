// ─── Cinematic presentation panel open state ─────────────────────────────────
import { create } from 'zustand'

/** A scan, splat or capture a clip is about (the layer panel's "Make a clip"). */
export interface CinematicSubject {
  kind: 'cloud' | 'splat' | 'capture'
  id: string
}

interface CinematicStore {
  open: boolean
  /** When set, the clip frames this layer rather than the whole scene. */
  subject: CinematicSubject | null
  setOpen: (open: boolean) => void
  openWithSubject: (subject: CinematicSubject) => void
}

export const useCinematicStore = create<CinematicStore>((set) => ({
  open: false,
  subject: null,
  // Closing forgets the subject: the next clip opened from the toolbar is of the scene.
  setOpen: (open) => set(open ? { open } : { open, subject: null }),
  openWithSubject: (subject) => set({ open: true, subject }),
}))
