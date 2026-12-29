// A model too big to be read for a cover alone. When a person has it open in a
// viewer of ours, that viewer is asked for its picture: nothing is opened twice.

import type { CdeFile } from '../workspace/cde/model'
import { MOST_MB } from './plan'

export const tooBig = (f: CdeFile): boolean => f.type === 'ifc' && f.size > MOST_MB * 1024 * 1024

/** Asks once and keeps what comes, without the page waiting for it. */
export function coverFromOpen(w: Window | null | undefined, f: CdeFile): void {
  if (!w || !tooBig(f)) return
  const requestId = `cover-${f.id}`
  const off = (): void => { clearTimeout(timer); removeEventListener('message', on) }, timer = setTimeout(off, 90_000)
  const on = (e: MessageEvent): void => {
    const d = e.data as { source?: string; type?: string; requestId?: string; cover?: unknown } | null
    if (e.source !== w || e.origin !== location.origin || d?.source !== 'ifc-validator' || d.type !== 'capture-result' || d.requestId !== requestId) return
    off(); if (d.cover instanceof Blob) { const image = d.cover; void import('./covers').then((m) => m.keepOpened(f, image)).catch(() => undefined) }
  }
  addEventListener('message', on)
  w.postMessage({ type: 'ifcviewer:capture', requestId, cover: true, clip: false }, location.origin)
}
