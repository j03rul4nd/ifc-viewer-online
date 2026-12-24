import { captureDropEntries } from './expand-drop'

/**
 * A file dropped on the home page before the app has started. The inline script
 * in index.html takes it from the browser and leaves it here; without it the
 * browser would leave the page to open or download the file.
 */
export interface EarlyDrop {
  files: File[] | null
  entries: FileSystemEntry[] | null
  /** Stays true once something was dropped: the page must not reload itself after that. */
  got: boolean
  stop: () => void
}

declare global {
  interface Window { __earlyDrop?: EarlyDrop }
}

/**
 * The app listens from now on: stop the inline script and hand over what it held.
 * Safe to call again: the second time there is nothing left.
 */
export function takeEarlyDrop(): { files: File[]; entries: ReturnType<typeof captureDropEntries> } | null {
  const held = typeof window === 'undefined' ? undefined : window.__earlyDrop
  if (!held) return null
  held.stop()
  const { files, entries } = held
  held.files = null
  held.entries = null
  return files && files.length > 0 ? { files, entries: entries as ReturnType<typeof captureDropEntries> } : null
}
