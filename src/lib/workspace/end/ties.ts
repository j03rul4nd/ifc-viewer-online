// ─── What a photo or a document is linked to ─────────────────────────────────
// In the pages of the folder, and in the list of whoever chooses what goes.

import { olderSaid, spotsOf } from '../../evidence/spots'
import { bare, numOf } from '../share/number'
import type { Proof } from '../../evidence/types'
import type { Issue } from '../issues/model'
import { isOption } from '../projects/lines'
import { streamOf } from '../projects/model'
import { versionName } from '../round-send/name'
import { day as dayText, trFor } from '../round-send/strings'
import { joinOf } from './choose'
import type { Job } from './job'
import type { Choice } from './left'
import { endT, type Tr } from './words'

/** `issue`, `day`, `paper`: its page or its file is in the folder too, if it did go. */
export interface Tie { text: string; issue?: string; day?: string; paper?: string }

/** Of a kind or a document that was not chosen, not even its name shows in the others. */
export function tiesOf(p: Proof, job: Job, c: Pick<Choice, 'lang' | 'kinds' | 'docs'>): Tie[] {
  const { project, issues } = job, t: Tr = (x, v) => endT(c.lang, x, v), tr = trFor(c.lang), out: Tie[] = [], issue = (i: Issue): Tie => ({ text: bare(t('Issue {{n}}: {{title}}', { n: numOf(i), title: i.title })), issue: i.guid })
  // What is not in the project any more was deleted by somebody: the client does not read its name.
  for (const s of spotsOf(p)) {
    // The tasks of whoever keeps the project are not of the folder: here nothing is told of them.
    if (s.to === 'task' || (s.to === 'issue' && !c.kinds.has('issues')) || (s.to === 'version' && !c.kinds.has('models'))) continue
    if (s.to === 'issue') { if (job.quiet?.has(s.id)) continue; const i = issues.find((x) => x.guid === s.id); if (i) out.push(issue(i)) }
    else if (s.to === 'version') { const d = project.deliveries.find((x) => x.id === s.id); if (d && isOption(streamOf(d))) continue; if (d) out.push({ text: versionName(tr, project, d) }) }
    else if (s.to === 'day') out.push({ text: dayText(s.id, c.lang), day: s.id }); else if (s.to === 'element') out.push({ text: s.name || t('A piece of the model') })
  }
  // To how many pieces is not said: it is known only by opening the table and the model.
  const by = joinOf(p)?.by; if (by) out.push({ text: by === 'storey' ? t('Floors of the model, by its rows') : by === 'zone' ? t('Rooms and zones, by its rows') : t('Pieces of the model, by its rows') })
  if (c.kinds.has('issues')) for (const i of issues) if (i.site?.proof === p.id && !out.some((x) => x.issue === i.guid)) out.push(issue(i))
  const old = olderSaid(p), was = old && [...(c.kinds.has('documents') ? job.documents.filter((x) => c.docs.has(x.p.id)) : []), ...(c.kinds.has('plans') ? job.plans : [])].find((x) => x.p.id === old && x.from)?.p.name; if (was) out.push({ text: t('Newer version of {{name}}', { name: was }), paper: old })
  return out
}
