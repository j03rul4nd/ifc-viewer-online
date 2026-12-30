// Of two decisions that came from two copies, the one that did not stand is made
// to stand: step by step, with the same functions as the buttons of the page
// to decide (../choosing), so the clashes, the questions and the history follow.

import { localCdeStore } from '../../../../../lib/workspace/cde/store'
import type { Moment } from '../../../../../lib/workspace/projects/lines'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { keptFile, loadProjects } from '../../../../../lib/workspace/projects/store'
import type { Back, NoChoice, Then } from '../../../../../lib/workspace/round/choose'
import { canGoAside, planToStand, type NoPlan } from '../../../../../lib/workspace/round/stand'
import { choose, keepCurrent, studyAgain, undo } from '../choosing'
import { loadPlainRule } from '../plain-rule'

export type Stood = { ok: true; label?: string } | { ok: false; plan: NoPlan } | { ok: false; held: Exclude<Back, { ok: true }>['why'] } | { ok: false; no: Exclude<NoChoice, 'stopped'> | 'failed'; /** The one that stood was taken back, and the options are studied again: it is decided in their page. */ half: boolean }
const project = (id: string): Project | undefined => loadProjects().find((p) => p.id === id)
export const fileHere = async (d: Pick<Delivery, 'fileId'> | undefined): Promise<boolean> => { const f = await keptFile(d?.fileId).catch(() => null); return !!f && !!(await localCdeStore.getBlob(f.id)) }

/** `told`: what the questions that were waiting are told. */
export async function standAgain(projectId: string, stream: string, which: Moment, by: string, told: string): Promise<Stood> {
  const p = project(projectId), plan = p ? planToStand(p, stream, which) : 'gone'
  if (typeof plan === 'string') return { ok: false, plan }
  // Known before anything is touched: without the file it cannot be checked with the rules of now.
  if (plan.reads && !(await fileHere(plan.reads))) return { ok: false, no: 'no-file', half: false }
  if (plan.out) { const back = await undo(projectId, plan.out.id, by); if (!back.ok) return { ok: false, held: back.why } }
  for (const s of plan.reopen) if (!(await studyAgain(projectId, s, by))) return { ok: false, no: 'no-room', half: true }
  const { one } = plan, now = project(projectId), aside = now ? canGoAside(now, stream, plan) : [], half = !!plan.out || plan.reopen.length > 0
  const then: Then = { figures: one.end.figures, opinions: one.end.opinions, told: one.end.told, of: { at: one.at, by: one.by } }, why = one.why || undefined
  if (!plan.option) return (aside.length > 0 && await keepCurrent(projectId, aside, { by, why, ...then }, told)) ? { ok: true } : { ok: false, no: aside.length ? 'no-room' : 'gone', half }
  const res = await loadPlainRule().then((ruleTitle) => choose(projectId, plan.option!, { by, why, putAway: aside, ruleTitle, ...then }, told)).catch(() => null)
  return res?.ok ? { ok: true, label: res.delivery.label } : { ok: false, no: !res || res.why === 'stopped' ? 'failed' : res.why, half }
}
