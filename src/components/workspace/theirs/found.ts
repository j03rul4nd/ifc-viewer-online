// What is written in the fields of the company, for the search: by the line that
// each issue and each task has there.

import { placesOf } from '../../../lib/evidence/rows'
import type { Issue } from '../../../lib/workspace/issues/model'
import { allFields, ownedIn, ownText, ownValue } from '../../../lib/workspace/theirs/fields'
import { loadCells } from '../../../lib/workspace/theirs/store'
import { NO_PROJECT } from '../../../lib/workspace/work/extra'
import type { WorkItem } from '../../../lib/workspace/work/model'
import { issueKeyOf, workKeys } from '../../../lib/workspace/work/work-all'

export async function ownFound(ids: readonly string[], issues: ReadonlyArray<Pick<Issue, 'guid' | 'n'>>, work: readonly WorkItem[], lang: string): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>(), fields = allFields(loadCells()); if (!fields.length) return out
  const owned = ownedIn((await Promise.all([NO_PROJECT, ...ids].map((id) => placesOf(id)))).flatMap((p) => p.rows)), keys = workKeys(work)
  const said = (thing: string): string[] => (owned.has(thing) ? fields.map((f) => (f.kind === 'yes' ? '' : ownText(f, ownValue(owned, f, thing), lang, ['', '']))).filter(Boolean) : [])
  for (const i of issues) { const l = said(issueKeyOf(i)); if (l.length) out.set(`issue:${i.n}`, l) }
  for (const w of work) { const l = said(keys.get(w.n) ?? ''); if (l.length) out.set(`task:${w.n}`, l) }
  return out
}
