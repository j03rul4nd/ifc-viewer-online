// All the work of here, as the page Work has it, for the search.

import type { Issue } from '../../../lib/workspace/issues/model'
import type { Project } from '../../../lib/workspace/projects/model'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { noExtras } from '../../../lib/workspace/work/extra'
import { loadWork } from '../../../lib/workspace/work/store'
import { entriesOf, ME, today, type Entry } from '../../../lib/workspace/work/work-all'
import { everybody } from '../sections/all-work/names'
import { personOf } from '../work/roster'

export function entries(issues: readonly Issue[], projects: readonly Project[]): { list: Entry[]; name: (id: string) => string; people: Array<{ id: string; name: string }>; today: string } {
  const me = loadPerson()
  return { list: entriesOf({ issues, work: loadWork() ?? [], projects, extras: noExtras(), me }), name: (id) => (id === ME ? me : personOf(id).name), people: [...(me ? [{ id: ME, name: me }] : []), ...everybody(issues, me).map((n) => ({ id: n, name: n }))], today: today() }
}
