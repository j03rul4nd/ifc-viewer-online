// ─── map-offer ────────────────────────────────────────────────────────────────
// After a page that died, the model comes back alone and the map is one press
// away: bringing both back is how a tab closes for ever.

import i18n from '../../i18n/config'
import { SAFE_MAP_SESSION } from '../../stores/geoStore'
import { toast } from '../../stores/toastStore'
import { justCrashed } from '../perf/load-crash-guard'
import { mapHeldAfterCrash } from './map-crash-guard'

let offered = false

/** Show the map now, or after a crash say why it is not here and offer it. */
export function showOrOffer(show: () => void): void {
  if (!mapHeldAfterCrash(SAFE_MAP_SESSION, justCrashed())) { show(); return }
  if (offered) return
  offered = true
  toast(i18n.t('toasts:viewer.mapHeld'), 'info', { duration: 0, action: { label: i18n.t('toasts:viewer.mapShow'), run: show } })
}
