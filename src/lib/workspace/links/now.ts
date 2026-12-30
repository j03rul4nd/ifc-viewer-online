// What of this tab a link needs: the switches that a preview has on and the
// build does not. For somebody who pays there are none.

import { isPricingPreview } from '../../pricing/pricing-preview'
import { isDoorOn } from '../../pricing/door'
import { isRoundOn } from '../round/flag'
import { isSiteOn } from '../../evidence/flag'

const built = (v: unknown): boolean => v === 'true' || v === '1', env = import.meta.env
export function switchesNow(): Record<string, string> {
  return {
    ...(isPricingPreview() ? (built(env.VITE_FEATURE_PRICING) ? {} : { preview: 'pricing' }) : !built(env.VITE_FEATURE_WORKSPACE) && isDoorOn() ? { door: '1' } : {}),
    ...(!built(env.VITE_FEATURE_ROUND) && isRoundOn() ? { round: '1' } : {}),
    ...(!built(env.VITE_FEATURE_SITE) && isSiteOn() ? { site: '1' } : {}),
  }
}
/** Whole, to be pasted somewhere else. */
export const whole = (path: string): string => `${location.origin}${(env.BASE_URL ?? '/').replace(/\/$/, '')}${path}`
