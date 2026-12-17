// ─── Meeting store ───────────────────────────────────────────────────────────
// What the room decided over the current presentation, and the presenter's
// live tools. The presentation itself lives in presentationStore; the two are
// saved together in this browser (lib/meeting/storage) as soon as there is
// something worth keeping.

import { create } from 'zustand'
import { usePresentationStore } from './presentationStore'
import { useSceneStore } from './sceneStore'
import type { MeetingItem } from '../lib/meeting/meeting'
import { relinkModels, savePresentation, type SavedPresentation } from '../lib/meeting/storage'

interface MeetingStore {
  items: MeetingItem[]
  /** When this meeting began (first play): splits new items from earlier ones. */
  startedAt: string | null
  /** Pointer dot following the mouse. */
  pointer: boolean
  /** The stage is black. */
  blank: boolean
  presenterOpen: boolean
  minutesOpen: boolean
  /** The last automatic save was refused by the browser. */
  saveFailed: boolean

  start: () => void
  addItem: (item: Omit<MeetingItem, 'id' | 'createdAt' | 'done'>) => MeetingItem
  updateItem: (id: string, patch: Partial<Pick<MeetingItem, 'text' | 'owner' | 'due' | 'done'>>) => void
  removeItem: (id: string) => void
  setPointer: (on: boolean) => void
  setBlank: (on: boolean) => void
  setPresenterOpen: (on: boolean) => void
  setMinutesOpen: (on: boolean) => void
  /** Open a saved presentation: its stops, and its items as "from before". */
  open: (p: SavedPresentation) => void
}

const CLEAN = { items: [], startedAt: null, pointer: false, blank: false, presenterOpen: false, minutesOpen: false }

export const useMeetingStore = create<MeetingStore>()((set) => ({
  ...CLEAN,
  saveFailed: false,

  start: () => set((s) => (s.startedAt ? s : { startedAt: new Date().toISOString() })),
  addItem: (item) => {
    const full: MeetingItem = { ...item, id: crypto.randomUUID(), createdAt: new Date().toISOString(), done: false }
    set((s) => ({ items: [...s.items, full] }))
    return full
  },
  updateItem: (id, patch) => set((s) => ({
    items: s.items.map((i) => {
      if (i.id !== id) return i
      const next = { ...i, ...patch }
      if (patch.done !== undefined) next.doneAt = patch.done ? new Date().toISOString() : undefined
      return next
    }),
  })),
  removeItem: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
  setPointer: (pointer) => set({ pointer }),
  setBlank: (blank) => set({ blank }),
  setPresenterOpen: (presenterOpen) => set({ presenterOpen }),
  setMinutesOpen: (minutesOpen) => set({ minutesOpen }),
  open: (p) => {
    const loaded = useSceneStore.getState().models
    const store = usePresentationStore.getState()
    store.setTour(relinkModels(p.tour, p.modelFiles, loaded))
    store.setTemplateId(p.templateId)
    // After setTour: a new tour id clears the items (below).
    set({ ...CLEAN, items: p.items })
  },
}))

// A different presentation is a different meeting.
usePresentationStore.subscribe((s, prev) => {
  if (s.tour?.id !== prev.tour?.id) useMeetingStore.setState(CLEAN)
})

// ── Automatic save ───────────────────────────────────────────────────────────

/** Worth keeping: built by hand, or the room wrote something. A one-click demo tour is neither. */
function worthSaving(): boolean {
  const { tour } = usePresentationStore.getState()
  if (!tour || tour.steps.length === 0) return false
  return tour.createdFrom === 'manual' || useMeetingStore.getState().items.length > 0 || tour.steps.some((s) => s.notes)
}

function saveNow(): void {
  if (!worthSaving()) return
  const { tour, templateId } = usePresentationStore.getState()
  const { items } = useMeetingStore.getState()
  const models = useSceneStore.getState().models
  if (!tour) return
  const ok = savePresentation({
    id: tour.id, tour, templateId, items,
    models: models.map((m) => m.fileName),
    modelFiles: Object.fromEntries(models.map((m) => [m.id, m.fileName])),
    updatedAt: new Date().toISOString(),
  })
  if (useMeetingStore.getState().saveFailed === ok) useMeetingStore.setState({ saveFailed: !ok })
}

const SAVE_DELAY_MS = 400

/**
 * Keep the current presentation saved while the recorder or the player is
 * mounted. Returns the stop function, which writes what is still pending.
 */
export function startAutosave(): () => void {
  let timer: number | null = null
  const schedule = (): void => {
    if (timer !== null) window.clearTimeout(timer)
    timer = window.setTimeout(() => { timer = null; saveNow() }, SAVE_DELAY_MS)
  }
  const flush = (): void => {
    if (timer === null) return
    window.clearTimeout(timer); timer = null
    saveNow()
  }
  const offTour = usePresentationStore.subscribe((s, p) => {
    if (s.tour === p.tour) return
    // Another presentation took over: a write still pending would put the old
    // one's items (already cleared) next to it. The new one gets its own save.
    if (s.tour?.id !== p.tour?.id && timer !== null) { window.clearTimeout(timer); timer = null }
    schedule()
  })
  const offItems = useMeetingStore.subscribe((s, p) => { if (s.items !== p.items) schedule() })
  window.addEventListener('pagehide', flush)
  return () => { flush(); offTour(); offItems(); window.removeEventListener('pagehide', flush) }
}
