// How a set that somebody saved is told: what of it is of today, what is not
// here any more, and what the project has that the set does not.

import { standing, type FrozenSet } from '../../../../lib/evidence/sets'
import { inStream, type Project } from '../../../../lib/workspace/projects/model'
import { listText } from '../round/clash/strings'
import type { Rt } from '../round/strings'
import { chainText } from '../round/words'
import type { useS } from './strings'

export interface Said extends ReturnType<typeof useS> { r: Rt; lang: string }

/** A discipline; when nobody knows which one it is, its file. It may have no version left. */
export const sideName = (r: Rt, p: Project, stream: string): string => chainText(r, p, { stream }) || inStream(p, stream).slice(-1)[0]?.fileName || p.name

/** Its versions are not in the project any more. Not "deleted": they may have gone to another project. */
export const goneVersions = ({ many, lang }: Said, names: readonly string[]): string => many('{{list}}: its version is not in the project any more/{{list}}: their versions are not in the project any more', names.length, { list: listText(lang, names) })

export function standText(s: Said, p: Project, set: FrozenSet): { text: string; /** Nothing to look at. */ fine: boolean } {
  const { sides, missing } = standing(p, set), name = (x: string): string => sideName(s.r, p, x), late = new Map<number, string[]>()
  for (const x of sides) if (x.is === 'behind') late.set(x.behind, [...(late.get(x.behind) ?? []), name(x.stream)])
  // One that had nothing that day only matters if the project still has it.
  const gone = sides.filter((x) => x.is === 'gone').map((x) => name(x.stream)), without = [...sides.filter((x) => x.is === 'none' && inStream(p, x.stream).length).map((x) => x.stream), ...missing].map(name)
  const says = [
    ...[...late].sort((a, b) => b[0] - a[0]).map(([n, l]) => s.many('{{n}} version behind: {{list}}/{{n}} versions behind: {{list}}', n, { list: listText(s.lang, l) })),
    ...(gone.length ? [goneVersions(s, gone)] : []), ...(without.length ? [s.t('Without {{list}}', { list: listText(s.lang, without) })] : []),
  ]
  return { text: says.join(' · ') || s.t('Everything up to date'), fine: !says.length }
}
