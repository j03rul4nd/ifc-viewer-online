// Before a version is deleted: the saved sets that have it. They keep what they
// say of the day, and the model is not there any more to be opened. And what was
// said of its pieces, on it or on one deleted before that is looked for in it.

import { goneIn } from '../../../../lib/workspace/round-built/gone'
import { builtLines, builtOf } from '../../../../lib/workspace/round-built/said'
import { readSets } from '../../../../lib/evidence/sets'
import { usePlaces } from '../../../../lib/evidence/rows'
import { previous, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { wsLocale } from '../../i18n'
import { fmtInt } from '../../ui'
import { listText } from '../round/clash/strings'
import { useS } from './strings'

export default function InSets({ project, d }: { project: Project; d: Delivery }) {
  const { many } = useS(), places = usePlaces(project.id)
  if (places === 'loading') return null
  const built = [...builtOf(builtLines(places.rows)).of.values()].filter((o) => o.d === d.id || goneIn(places.rows).get(o.d)?.to === d.id).length, to = project.deliveries.find((x) => streamOf(x) === streamOf(d) && previous(project, x.id)?.id === d.id) ?? previous(project, d.id)
  const its = readSets(places.rows).filter((s) => s.sides.some((x) => x.delivery === d.id)); if (!its.length && !built) return null
  return <>{built > 0 && <p role="status" data-testid="version-built" className="basis-full text-[13px] font-medium">{to ? many('It was said how {{n}} piece is on the site. That is kept, and from now on it is looked for in {{label}}./It was said how {{n}} pieces are on the site. That is kept, and from now on they are looked for in {{label}}.', built, { n: fmtInt(built), label: to.label })
    : many('It was said how {{n}} piece is on the site. That is kept, but this model has no other version: in the next one it will only be found if it keeps its identifier./It was said how {{n}} pieces are on the site. That is kept, but this model has no other version: in the next one only those that keep their identifier will be found.', built, { n: fmtInt(built) })}</p>}
    {its.length > 0 && <p role="status" data-testid="version-in-sets" className="basis-full text-[13px]">{many('This version is in {{n}} set that you saved: {{names}}. That set will be left without it./This version is in {{n}} sets that you saved: {{names}}. Those sets will be left without it.', its.length, { names: listText(wsLocale(), its.map((s) => s.name)) })}</p>}</>
}
