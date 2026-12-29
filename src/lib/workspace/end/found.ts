// ─── What was found in a version ─────────────────────────────────────────────
// The same three numbers as on its page in the app. By how serious they are, as
// «errors» and «warnings», they do not add up to it: what is only a piece of
// advice is in neither, and what nobody wrote is mixed with what is wrong.

import { failing, isRequirement, type Delivery } from '../projects/model'
import { NOT_WRITTEN } from '../round-send/rule-words'

export interface Found { problems: number; /** Data that nobody wrote: the model looks right without them. */ missing: number; /** Repeated names, that are seldom a fault. */ names: number }
export function foundIn(d: Pick<Delivery, 'total' | 'byRule' | 'ids'>): Found {
  let missing = 0, asked = 0
  // What the rules of the project ask for is not in `total`.
  for (const [rule, n] of failing(d)) if (isRequirement(rule)) asked += n; else if (NOT_WRITTEN.has(rule)) missing += n
  const names = d.byRule.RULE_DUPLICATE_NAME ?? 0
  return { problems: Math.max(0, d.total - missing - names) + asked, missing, names }
}
