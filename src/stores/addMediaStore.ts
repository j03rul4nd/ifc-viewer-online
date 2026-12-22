// Add sheet + example gallery bridge. Components outside App (the point-cloud
// panel's gallery, the mobile Add sheet) hand files here; App drains the queue
// into its normal drop routing, so every file takes the same path as a drop.
import { create } from 'zustand'
import type { TrackPoint } from '../lib/addmedia/dji-track'

interface AddMediaStore {
  sheetOpen: boolean
  setSheetOpen(open: boolean): void
  pending: File[]
  request(files: File[]): void
  take(): File[]
  /** Flight tracks of drone clips, by video file name (session only). */
  tracks: Record<string, TrackPoint[]>
  setTrack(video: string, track: TrackPoint[]): void
  /** Cover data URLs by key (example id or scan file key), mirrored from localStorage. */
  covers: Record<string, string>
  setCover(key: string, url: string): void
  /** Scan file key → example id, so a loaded example reuses the example's cover. */
  exampleOf: Record<string, string>
  noteExample(fileName: string, exampleId: string): void
}

export const useAddMediaStore = create<AddMediaStore>()((set, get) => ({
  sheetOpen: false,
  setSheetOpen: (sheetOpen) => set({ sheetOpen }),
  pending: [],
  request: (files) => set((s) => ({ pending: [...s.pending, ...files] })),
  take: () => { const p = get().pending; set({ pending: [] }); return p },
  tracks: {},
  setTrack: (video, track) => set((s) => ({ tracks: { ...s.tracks, [video]: track } })),
  covers: {},
  setCover: (key, url) => set((s) => ({ covers: { ...s.covers, [key]: url } })),
  exampleOf: {},
  noteExample: (fileName, exampleId) => set((s) => ({ exampleOf: { ...s.exampleOf, [fileName]: exampleId } })),
}))
