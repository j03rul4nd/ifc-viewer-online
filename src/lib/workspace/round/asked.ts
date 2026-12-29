// ─── Does a check still look at this element? ───────────────────────────────
// "It is not in the list any more" is only good news when the check still looks
// at it. A slab exported as a generic element, or a wall that stopped being
// load-bearing, leaves the list with the same thing missing.

import { applies } from '../../ids/ids-engine'
import { isLeftOut } from '../../ids/ids-except'
import { canonClass } from '../../ids/ids-engine-facets'
import { parseIds } from '../../ids/ids-parser'
import type { SnapElement } from '../../compare/types'
import { isRequirement, type ProjectCheck } from '../projects/model'

/** They look at every class, or the class itself was what was wrong. */
const ANY_CLASS = new Set(['RULE_PROXY_OVERUSE', 'RULE_DUPLICATE_GUID', 'RULE_EMPTY_PSET', 'RULE_PSET_BOOLEAN_AS_TEXT', 'RULE_EMPTY_PROPERTY_VALUE'])
/** With another class, what was missing can still be seen there. */
const SEEN: Readonly<Record<string, (e: SnapElement) => boolean>> = {
  RULE_EMPTY_NAME: (e) => !!e.name?.trim(), RULE_MISSING_MATERIAL: (e) => !!e.materials?.length, RULE_MISSING_TYPE: (e) => !!e.typeName,
  RULE_MISSING_CLASSIFICATION: (e) => !!e.classifications?.length, RULE_ORPHAN_ELEMENT: (e) => !!e.storey,
}

/** `was`: its class when it failed ('' = not known). `now`: the element as it is, or only its class when the model could not be read. */
export type Asks = (rule: string, was: string, now: SnapElement | string | undefined) => boolean

export function asksOf(check: ProjectCheck): Asks {
  let specs: ReturnType<typeof parseIds>['specifications'] | null = null
  const named = (rule: string): NonNullable<typeof specs> => {
    if (!specs) try { specs = check.kind === 'ids' ? parseIds(check.xml).specifications : [] } catch { specs = [] }
    return specs.filter((s) => `ids:${s.name}` === rule)
  }
  return (rule, was, now) => {
    if (isRequirement(rule)) {
      const list = named(rule)
      // What must not be in the model at all is right as soon as it is not one of those.
      if (list.some((s) => s.cardinality === 'prohibited')) return true
      // Not found, or not read: nobody can say that it still asks about this one.
      return typeof now === 'object' && list.some((s) => applies(now, s.applicability) && !isLeftOut(now, s.except))
    }
    if (ANY_CLASS.has(rule) || !was) return true
    if (now === undefined) return false
    return canonClass(was) === canonClass(typeof now === 'string' ? now : now.ifcClass) || (typeof now === 'object' && !!SEEN[rule]?.(now))
  }
}
