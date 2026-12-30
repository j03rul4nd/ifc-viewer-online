// The clipboard, in the forms that each browser lets: with its name as a link,
// and plain. True only when it was copied for sure (docs/LINKS.md, C1 and C4).

import type { Rich } from '../../../lib/workspace/links/rich'

/** For browsers without ClipboardItem: the copy of the keyboard, with our two forms in it. */
function byHand(r: Rich): boolean {
  if (typeof document.execCommand !== 'function') return false
  let put = false
  const on = (e: ClipboardEvent): void => { if (!e.clipboardData) return; e.clipboardData.setData('text/html', r.html); e.clipboardData.setData('text/plain', r.plain); e.preventDefault(); e.stopImmediatePropagation(); put = true }
  document.addEventListener('copy', on, true)
  try { return document.execCommand('copy') && put } catch { return false } finally { document.removeEventListener('copy', on, true) }
}
export async function copyRich(r: Rich): Promise<boolean> {
  const c = typeof navigator === 'undefined' ? undefined : navigator.clipboard
  if (c?.write && typeof ClipboardItem !== 'undefined') {
    try { await c.write([new ClipboardItem({ 'text/html': new Blob([r.html], { type: 'text/html' }), 'text/plain': new Blob([r.plain], { type: 'text/plain' }) })]); return true } catch { /* not this form, or not allowed: the next one */ }
  }
  if (byHand(r)) return true
  try { if (!c?.writeText) return false; await c.writeText(r.plain); return true } catch { return false }
}
