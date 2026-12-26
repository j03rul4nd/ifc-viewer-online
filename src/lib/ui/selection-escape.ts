import { anyModalOpen } from './modal-stack'

/**
 * Is this Escape for the selection? Not while something nearer owns the key: a
 * field, a dialog or menu, a tool panel, walk mode. The properties column does
 * not count: it shows the selection, and closing it is not what was asked.
 */
export function clearsSelection(e: KeyboardEvent, on: { panels: readonly string[]; walking: boolean }): boolean {
  if (e.key !== 'Escape' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return false
  const target = e.target as HTMLElement | null
  if (target?.closest?.('input, textarea, select, [contenteditable="true"], [role="menu"], [role="listbox"]')) return false
  if (on.walking || on.panels.some((id) => id !== 'properties')) return false
  if (anyModalOpen()) return false
  return document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]') === null
}
