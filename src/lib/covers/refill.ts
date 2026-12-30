// A heavy file is drawn without its smallest pieces: at the size of a picture they
// are less than a dot. Except when the picture is of one of them. Then that piece
// is read again, alone, and put in its place among the others. Pure.

import type { Source } from './client'
import type { Job } from './shoot'
import { short } from './keys'

/** What was asked for and was left out of its model, by model. */
export interface Missing { model: number; guids: string[] }

/** The same picture with those pieces: one more small model for each one that lacked some. */
export function refill(job: Omit<Job, 'id'>, sources: readonly Source[], missing: readonly Missing[]): { job: Omit<Job, 'id'>; sources: Source[] } | null {
  const models = [...job.models], more: Source[] = [], at = new Map<number, { to: number; has: Set<string> }>()
  for (const x of missing) {
    const from = models[x.model], s = from && sources.find((y) => y.key === from.key)
    if (!s || !x.guids.length || at.has(x.model)) continue
    const key = `${s.key}~${x.guids.length}~${short(x.guids.join())}`
    more.push({ key, blob: s.blob, only: x.guids }); at.set(x.model, { to: models.length, has: new Set(x.guids) }); models.push({ ...from, key })
  }
  if (!more.length) return null
  const painted = (job.painted ?? []).flatMap((p) => {
    const mine = at.get(p.model), base = p.unlike === undefined ? undefined : at.get(p.unlike), left = [...p.guids, ...(p.or ?? []).flat()].filter((g) => mine?.has.has(g))
    // Where it was before is looked for in the piece that was read again, when it was left out there.
    const was = base && p.guids.some((g) => base.has.has(g)) ? { ...p, unlike: base.to } : p
    return left.length ? [was, { ...was, model: mine!.to, guids: left, or: undefined }] : [was]
  })
  return { job: { ...job, models, painted, filled: true }, sources: [...sources, ...more] }
}
