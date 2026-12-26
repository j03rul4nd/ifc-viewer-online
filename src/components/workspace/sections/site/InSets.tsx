// Before a version is deleted: the saved sets that have it. They keep what they
// say of the day, and the model is not there any more to be opened.

import { readSets } from '../../../../lib/evidence/sets'
import { usePlaces } from '../../../../lib/evidence/rows'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { wsLocale } from '../../i18n'
import { listText } from '../round/clash/strings'
import { useS } from './strings'

export default function InSets({ project, d }: { project: Project; d: Delivery }) {
  const { many } = useS(), places = usePlaces(project.id)
  if (places === 'loading') return null
  const its = readSets(places.rows).filter((s) => s.sides.some((x) => x.delivery === d.id)); if (!its.length) return null
  return <p role="status" data-testid="version-in-sets" className="basis-full text-[13px]">{many('This version is in {{n}} set that you saved: {{names}}. That set will be left without it./This version is in {{n}} sets that you saved: {{names}}. Those sets will be left without it.', its.length, { names: listText(wsLocale(), its.map((s) => s.name)) })}</p>
}
