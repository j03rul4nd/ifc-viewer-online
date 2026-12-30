// An option as the screens speak of it: its versions, where it comes from and
// how it is. Pure: what is not known is not there, and the words say so (./words).

import { olderThan, revisionOf } from '../../../../../lib/workspace/round/plan'
import { isOption, lineOf, lineParts, officialOf, optionsOf, type Line } from '../../../../../lib/workspace/projects/lines'
import { inStream, streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'

export interface Lane {
  stream: string
  tag: string
  line?: Line
  versions: Delivery[]
  last?: Delivery
  /** The version it was made from, while it is here. */
  from?: Delivery
  /** Its file name says an older version than that one: it is the nearest of the ones that are here, and nobody can say that it was made from it. */
  doubt?: true
  /** It was written down where it comes from, and that version is not here any more. */
  gone?: true
  state: 'open' | 'chosen' | 'kept'
  /** The version it became, while it is here. */
  as?: Delivery
}

export function laneOf(p: Project, stream: string): Lane {
  const line = lineOf(p, stream), versions = inStream(p, stream), of = (id?: string): Delivery | undefined => (id ? p.deliveries.find((d) => d.id === id) : undefined), from = of(line?.from)
  const file = versions[0]?.fileName, doubt = !!from && !!file && !!olderThan(p, officialOf(stream), file) && String(revisionOf(file)) !== String(revisionOf(from.fileName))
  return {
    stream, tag: lineParts(stream)?.tag ?? '', versions, state: line?.end?.what ?? 'open',
    ...(line ? { line } : {}), ...(versions.length ? { last: versions[versions.length - 1] } : {}), ...(from ? { from, ...(doubt ? { doubt: true as const } : {}) } : line?.from ? { gone: true as const } : {}), ...(line?.end?.as && of(line.end.as) ? { as: of(line.end.as) } : {}),
  }
}
/** The options of a chain that have a version, the first one first. One that lost all of them has nothing to show. */
export const lanesOf = (p: Project, stream: string): Lane[] => optionsOf(p, stream).map((s) => laneOf(p, s)).filter((l) => l.versions.length > 0)
/** The option that a version was, by its chain; '' when it never was one. What says it is the option, and if that was lost, the version itself. */
export function wasOption(p: Project, d: Delivery): string {
  const line = p.lines?.find((l) => l.end?.as === d.id), from = d.from ? p.deliveries.find((x) => x.id === d.from) : undefined
  return line?.id ?? (from && isOption(streamOf(from)) ? streamOf(from) : '')
}
