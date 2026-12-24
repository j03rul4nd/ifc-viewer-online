import { useEffect, useRef } from 'react'
import { hasFilePayload } from '../lib/loading/drop-routing'
import { captureDropEntries, filesFromEntries } from '../lib/loading/expand-drop'
import { isPageDrag, watchPageDrags } from '../lib/loading/page-drag'

/**
 * Files dropped anywhere on the home page. Every one is taken from the browser,
 * whatever it is, so the page is never left for the file; what to do with them is
 * the caller's. A drop zone that already took the drop is left alone.
 */
export function useHomeDrop(enabled: boolean, onFiles: (files: File[]) => void): void {
  const handle = useRef(onFiles)
  handle.current = onFiles

  useEffect(() => {
    if (!enabled) return
    watchPageDrags()
    const mine = (e: DragEvent): boolean => !e.defaultPrevented && !isPageDrag() && hasFilePayload(e.dataTransfer)
    const onOver = (e: DragEvent): void => { if (mine(e)) e.preventDefault() }
    const onDrop = (e: DragEvent): void => {
      if (!mine(e)) return
      e.preventDefault()
      const files = Array.from(e.dataTransfer?.files ?? [])
      if (files.length === 0) return
      // Read now: the DataTransfer is emptied once this returns.
      const entries = captureDropEntries(e.dataTransfer)
      if (entries?.some((en) => en.isDirectory)) void filesFromEntries(entries).then((all) => handle.current(all))
      else handle.current(files)
    }
    window.addEventListener('dragover', onOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [enabled])
}
