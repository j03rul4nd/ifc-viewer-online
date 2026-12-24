import { tradeOf } from '../projects/lines'
import { streamOf, type Delivery, type Project } from '../projects/model'
import { chainDiscipline, disciplineOf } from '../round/intake'

/**
 * The discipline of a version, a code of lib/federation; '' when it is not
 * known. A chain without a letter can have a part of another discipline (INT
 * beside STR), so its file is asked before the rest of the chain.
 */
export function tradeIn(p: Project, d: Pick<Delivery, 'fileName' | 'stream' | 'trade'>): string {
  const its = tradeOf(streamOf(d)) || disciplineOf({ fileName: d.fileName, discipline: d.trade }), t = its && its !== 'X' ? its : chainDiscipline(p)
  return t === 'X' ? '' : t
}
