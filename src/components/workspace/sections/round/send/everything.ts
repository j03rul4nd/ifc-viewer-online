// The problems one person has, project by project, with the link of each list:
// what the page of a version writes for them, to go in one message with their
// tasks. Its reading of the models takes a moment, so it is made when it is asked.

import { lastWord, type Issue } from '../../../../../lib/workspace/issues/model'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { roundNow } from '../../../../../lib/workspace/decide/open'
import { took, takenBy } from '../../../../../lib/workspace/round-send/copied'
import { gather } from '../../../../../lib/workspace/round-send/gather'
import { sheetOf } from '../../../../../lib/workspace/round-send/link'
import { canPack } from '../../../../../lib/workspace/round-send/link-open'
import { messageBody, messageParts, withLink } from '../../../../../lib/workspace/round-send/message'
import { personKey } from '../../../../../lib/workspace/round-send/person'
import { ruleText } from '../../../../../lib/workspace/round-send/rule-text'
import { parcels } from '../../../../../lib/workspace/round-send/send'
import type { Tr } from '../../../../../lib/workspace/round-send/strings'
import { newest } from '../view'
import { countsOf, issueThing, outsideOf } from '../../../../../lib/workspace/round-send/files'
import { linkOf } from './out'

export interface Part { project: Project; text: string; /** Without it, the list has no link. */ link: boolean; /** Remembers that it was taken to them. */ taken: () => void }

export async function partsFor(who: string, o: { issues: readonly Issue[]; projects: readonly Project[]; me: string; tr: Tr; lang: string }): Promise<Part[]> {
  const mine = o.issues.filter((i) => personKey(i.assignee) === personKey(who)), out: Part[] = []
  // One project after the other: each one may read big models.
  for (const project of o.projects) {
    const first = mine.find((i) => i.projectId === project.id), d = first && (lastWord(first, project) ?? [...newest(project)].sort((a, b) => b.at.localeCompare(a.at))[0])
    if (!d) continue
    const round = await roundNow(project, d.id).catch(() => null)
    if (!round) continue
    const ids = project.deliveries.map((x) => x.id), p = parcels({ project, round, issues: o.issues, taken: (w) => takenBy(ids, w) }).find((x) => x.who && personKey(x.who) === personKey(who))
    if (!p) continue
    const known = await gather(project, p.issues, round).catch(() => null)
    const body = messageBody(messageParts(p, { project, delivery: d, ...(known ? { known } : {}) }), o.tr, o.lang, true)
    const files = countsOf(await outsideOf(p.issues.map(issueThing)).catch(() => []))
    const url = known && canPack() ? await linkOf(sheetOf(p, { files, project, delivery: d, by: o.me, round, known, title: (rule) => ruleText(o.tr, rule, o.lang), lang: o.lang, tr: o.tr })).then((l) => l.url, () => '') : ''
    out.push({ project, text: url ? withLink(body, url, o.tr, true) : body, link: !!url, taken: () => took(d.id, p.who, 'message', undefined, p.waits ? p.taken?.at : p.taken?.before) })
  }
  return out
}
