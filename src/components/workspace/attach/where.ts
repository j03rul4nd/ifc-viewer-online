// The places a file is attached to, as they are called now and with their
// address. One that is not here any more is said with the name it had.

import { spotsOf, type Spot } from '../../../lib/evidence/spots'
import { bare, numOf } from '../../../lib/workspace/share/number'
import type { Proof, SiteMap } from '../../../lib/evidence/types'
import type { Issue } from '../../../lib/workspace/issues/model'
import { loadWork } from '../../../lib/workspace/work/store'
import type { Delivery, Project } from '../../../lib/workspace/projects/model'
import { dayPath } from '../sections/day/path'
import { dateText } from '../sections/day/words'
import { roundPath } from '../sections/round/view'
import { sheetsPath, sitePath } from '../sections/site/path'
import type { Ft } from './strings'

/** The day that the name of a file says. Only the forms that are read the same everywhere: 2026-12-09, 20261209 and 09.12.2026; "03-04-2026" is two days, and none is said. */
export function dayInName(name: string): string {
  const a = /(?:^|\D)((?:19|20)\d\d)([-_.]?)(\d\d)\2(\d\d)(?!\d)/.exec(name), b = a ? null : /(?:^|\D)(\d{1,2})\.(\d{1,2})\.((?:19|20)\d\d)(?!\d)/.exec(name)
  const [y, m, d] = a ? [+a[1], +a[3], +a[4]] : b ? [+b[3], +b[2], +b[1]] : [0, 0, 0], t = new Date(Date.UTC(y, m - 1, d))
  return y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : ''
}

export interface Where { key: string; text: string; /** For openWorkspace. Null: it is not here any more. */ to: string | null; spot: Spot | null; /** Of an element: the version it can be looked at in. */ delivery?: Delivery }
export interface Known { project: Project; issues: readonly Issue[]; map: SiteMap | null; f: Ft; lang: string }

export function wheresOf(p: Proof, k: Known): Where[] {
  const { project, issues, map, f, lang } = k, out: Where[] = []; let tasks: ReturnType<typeof loadWork> = null
  for (const s of spotsOf(p)) {
    const key = `${s.to}|${s.id}`, name = s.name ?? '', add = (text: string, to: string | null, delivery?: Delivery): void => { out.push({ key, text, to, spot: s, ...(delivery ? { delivery } : {}) }) }
    if (s.to === 'version') { const d = project.deliveries.find((x) => x.id === s.id); if (d) add(f('Version {{name}}', { name: [d.stream, d.label].filter(Boolean).join(' · ') }), roundPath(project.id, d.id)); else add(f('Version {{name}}, deleted', { name }), null) }
    else if (s.to === 'issue') { const i = issues.find((x) => x.guid === s.id); if (i) add(bare(f('Issue {{n}}: {{title}}', { n: numOf(i), title: i.title })), `issues/${i.guid}`); else add(f('Issue “{{name}}”, deleted', { name }), null) }
    else if (s.to === 'task') { const w = (tasks ??= loadWork() ?? []).find((x) => x.created === s.id); if (w) add(bare(f('Task {{n}}: {{title}}', { n: numOf(w), title: w.title })), `work/${w.n}`); else add(f('Task “{{name}}”, deleted', { name }), null) }
    else if (s.to === 'day') add(dateText(s.id, lang), dayPath(project.id, s.id))
    else if (s.to === 'zone') { const z = map?.zones?.find((x) => x.id === s.id); add(f('Zone {{name}}', { name: z?.name ?? name }), `${sitePath(project.id)}?room=${encodeURIComponent(s.id)}${z ? `&floor=${encodeURIComponent(z.storey)}` : ''}`) }
    else { const d = project.deliveries.find((x) => x.id === s.d); add(name || f('A piece of the model'), d ? '' : null, d) }
  }
  for (const o of map?.over ?? []) if (o.proof === p.id) out.push({ key: `over|${o.id}`, text: f('On the plan of {{floor}}', { floor: o.storey }), to: sheetsPath(project.id, o.storey), spot: null })
  return out
}

/** Everything that would be left without it: also what was made from it. */
export function usesOf(p: Proof, k: Known): Where[] {
  const l = wheresOf(p, k), has = new Set(l.map((w) => w.key))
  return [...l, ...k.issues.filter((i) => i.projectId === k.project.id && i.site?.proof === p.id && !has.has(`issue|${i.guid}`)).map((i): Where => ({ key: `issue|${i.guid}`, text: bare(k.f('Issue {{n}}: {{title}}', { n: numOf(i), title: i.title })), to: `issues/${i.guid}`, spot: null }))]
}
