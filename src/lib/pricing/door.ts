// ─── The door of the paid workspace ───────────────────────────────────────────
// Until now /workspace opened only with the pricing preview: whoever paid for
// Project found the home page there. With this switch on (`VITE_FEATURE_WORKSPACE`,
// or `?door=1` for one tab) it opens for a company with that plan, without the
// controls of the preview and without a single invented figure. Off for
// everybody, and closed while La Ronda is: it is what the workspace is made of.
//
// The start of the app reads this file: who comes in is worked out in door-entry.ts.
// It is a door and not a safe: what is behind it is in this browser and belongs
// to the visitor. The server checks the plan of each thing it does.

import { isRoundOn } from '../workspace/round/flag'
import { isPricingPreview } from './pricing-preview'

const KEY = 'ifc:door', SEEN = 'ifc-workspace-paid-until'
/** How long somebody who paid gets in when nobody answers: a site has days without network. */
const TRUST_MS = 14 * 86_400_000

export function isDoorOn(search: string = typeof location !== 'undefined' ? location.search : ''): boolean {
  const v = import.meta.env.VITE_FEATURE_WORKSPACE as string | undefined, param = new URLSearchParams(search).get('door')
  let own: string | null = param
  try { if (param === '1' || param === '0') sessionStorage.setItem(KEY, param); own = sessionStorage.getItem(KEY) } catch { /* storage blocked: the address alone decides */ }
  return (own === '1' || (own !== '0' && (v === 'true' || v === '1'))) && isRoundOn(search)
}
/** The address /workspace exists: for the team that looks at the preview, or for everybody, with the door in front. */
export const isWorkspaceOpen = (): boolean => isPricingPreview() || isDoorOn()
/** Somebody's own workspace, and not the preview of the team. */
export const isOwnWorkspace = (): boolean => !isPricingPreview() && isDoorOn()

export function isTrusted(now = Date.now()): boolean {
  try { const until = Number(localStorage.getItem(SEEN)); return until > now && until <= now + TRUST_MS } catch { return false }
}
export function trust(yes: boolean, now = Date.now()): void {
  try { if (yes) localStorage.setItem(SEEN, String(now + TRUST_MS)); else localStorage.removeItem(SEEN) } catch { /* then it asks each time */ }
}
