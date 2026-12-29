// ─── What the requirements of a project ask for ──────────────────────────────
// Pure, and by itself: the page of who checks a file before sending it says it
// too, and brings nothing of what is kept in this browser.

import { parseIds } from '../../ids/ids-parser'
import type { IdsFacet, IdsValue } from '../../ids/ids-types'
import type { Project } from '../projects/model'
import type { Asked } from './known'

const exact = (v: IdsValue | undefined): string => (v && 'simpleValue' in v ? v.simpleValue : '')
function fieldOf(f: IdsFacet): string {
  if (f.kind === 'property') return [exact(f.propertySet), exact(f.baseName)].filter(Boolean).join('.')
  return f.kind === 'attribute' ? exact(f.name) : f.kind === 'classification' ? exact(f.system) : ''
}
/** The requirements of the project, by the name their problems carry. */
export function asksOf(p: Pick<Project, 'check'>): Map<string, Asked> {
  const out = new Map<string, Asked>()
  if (p.check.kind !== 'ids') return out
  try {
    for (const s of parseIds(p.check.xml).specifications) {
      const had = out.get(`ids:${s.name}`), need = s.requirements.filter((r) => r.cardinality === 'required').map((r) => fieldOf(r.facet)).filter(Boolean)
      // Two with one name cannot be told apart in the list of problems.
      out.set(`ids:${s.name}`, had ? { need: [...new Set([...had.need, ...need])], want: '' } : { need, want: (s.instructions || s.description || '').trim() })
    }
  } catch { /* the list goes without them */ }
  return out
}
