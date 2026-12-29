// What was put on the bar of the job, by the other names that people call it:
// a stage is an epic for some, and what has to be found out is a spike.

import { placesOf } from '../../../lib/evidence/rows'
import { extrasOf, NO_PROJECT } from '../../../lib/workspace/work/extra'
import type { WorkItem } from '../../../lib/workspace/work/model'
import { workKeys } from '../../../lib/workspace/work/work-all'
import { peopleT } from '../sections/build/people/strings'

export async function wordsOnBar(work: readonly WorkItem[], projects: readonly string[], lang: string): Promise<ReadonlyMap<number, readonly string[]>> {
  const said = extrasOf((await Promise.all([NO_PROJECT, ...projects].map((id) => placesOf(id)))).flatMap((p) => p.rows)).work, keys = workKeys(work)
  return new Map(work.flatMap((w): Array<[number, string[]]> => {
    const as = said.get(keys.get(w.n) ?? '')?.as
    return as === 'stage' ? [[w.n, ['epic', peopleT(lang, 'Stage')]]] : as === 'note' ? [[w.n, [peopleT(lang, 'Note')]]] : w.ask ? [[w.n, ['spike', peopleT(lang, 'To find out')]]] : w.kind === 'review' ? [[w.n, [peopleT(lang, 'A review')]]] : []
  }))
}
