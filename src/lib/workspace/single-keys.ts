// Shortcuts of one letter (c, j, k, x, v, y, /) can be turned off: with dictation
// software a spoken word types them one by one (WCAG 2.1.4). On by default.

const KEY = 'ifc-ws-single-keys'

export function singleKeys(): boolean {
  try { return localStorage.getItem(KEY) !== 'off' } catch { return true }
}

export function setSingleKeys(on: boolean): void {
  try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off') } catch { /* private mode: stays on */ }
}
