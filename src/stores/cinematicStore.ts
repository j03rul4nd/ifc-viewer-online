// ─── Cinematic presentation panel open state ─────────────────────────────────
import { create } from 'zustand'

interface CinematicStore {
  open: boolean
  setOpen: (open: boolean) => void
}

export const useCinematicStore = create<CinematicStore>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}))
