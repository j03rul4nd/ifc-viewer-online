// Choosing an option, going back, and "it was another option", with all that
// happens after a version arrives or goes: the rules are in lib/workspace/round,
// and what follows is the same code as for a dropped file (./clash/alone) and
// for a version that is deleted (./again).

import { latestIn, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { lineOf, openOptions } from '../../../../lib/workspace/projects/lines'
import type { Back, ChooseInput, ChooseResult, Then } from '../../../../lib/workspace/round/choose'
import { answered, changeWork, settled, unsettled } from '../../../../lib/workspace/round/questions'
import { ME } from '../../../../lib/workspace/work/work-all'
import { personOf } from '../../work/roster'
import { inTurn, versionGone } from './again'
import { searchArrived } from './clash/alone'
import { clashes } from './clash/session'
import { loadPerson } from '../../../../lib/workspace/projects/gate'

const rules = (): Promise<typeof import('../../../../lib/workspace/round/choose')> => import('../../../../lib/workspace/round/choose')

const idOf = (by: string): string => (by === loadPerson() ? ME : by)
/** What was asked about the options has its answer. `text`: the decision, in words. */
const over = (projectId: string, stream: string, moment: string, by: string, text: string): void => { const { p } = at(projectId, ''); if (p) changeWork((l) => settled(l, p, stream, { by: idOf(by), text, at: moment })) }
const goesOn = (p: Project, stream: string, moment: string): void => changeWork((l) => unsettled(l, p, stream, { by: ME, at: moment }))
/** Somebody said what they think: nobody waits for them any more. */
export const spoke = (projectId: string, stream: string, who: string, text: string): void => { const { p } = at(projectId, ''); if (p) changeWork((l) => answered(l, p, stream, { who, text, name: (id) => personOf(id).name })) }

/** The option becomes the current version. Its clashes with the other disciplines are looked for by themselves, as with any version. */
export async function choose(projectId: string, stream: string, o: ChooseInput, told = ''): Promise<ChooseResult> {
  const r = await inTurn(async () => (await rules()).chooseOption(projectId, stream, o))
  if (r.ok) { over(projectId, stream, r.delivery.at, o.by, told); searchArrived([{ projectId, deliveryId: r.delivery.id, kept: !!r.delivery.fileId }]) }
  return r
}

const at = (projectId: string, deliveryId: string): { p?: Project; d?: Delivery } => { const p = loadProjects().find((x) => x.id === projectId); return { p, d: p?.deliveries.find((x) => x.id === deliveryId) } }
/** The version is taken out, and the one before is the current one again: its clashes are looked for again. */
export async function undo(projectId: string, deliveryId: string, by = loadPerson()): Promise<Back> {
  const { p, d } = at(projectId, deliveryId), r = await inTurn(async () => (await rules()).undoChoice(projectId, deliveryId, by))
  if (r.ok && p && d) { goesOn(p, streamOf(d), d.at); await versionGone(p, d) }
  return r
}
/** "It was another option": the version before is the current one again. What was read of its file stays: it is still here. */
export async function wasOption(projectId: string, deliveryId: string): Promise<Back> {
  const { p, d } = at(projectId, deliveryId), r = await inTurn(async () => (await rules()).toOption(projectId, deliveryId)), now = at(projectId, deliveryId).p, current = r.ok && p && d && now ? latestIn(now, streamOf(d)) : undefined
  if (r.ok && p) clashes.again(p.deliveries.map((x) => x.id))
  if (current) searchArrived([{ projectId, deliveryId: current.id, kept: true }])
  return r
}

/** False: it could not be saved, and nothing changed. */
export async function studyAgain(projectId: string, stream: string, by = loadPerson()): Promise<boolean> {
  const { p } = at(projectId, ''), when = p && lineOf(p, stream)?.end?.at, ok = (await rules()).studyAgain(projectId, stream, by)
  if (ok && p && when) goesOn(p, stream, when)
  return ok
}
export async function keepCurrent(projectId: string, streams: readonly string[], o: { by: string; why?: string } & Then, told = ''): Promise<boolean> {
  const ok = (await rules()).keepCurrent(projectId, streams, o), { p } = at(projectId, ''), when = p && streams[0] !== undefined ? lineOf(p, streams[0])?.end?.at : undefined
  // While another one is being studied, which one to keep is still a question.
  if (ok && p && when && !openOptions(p, streams[0]).length) over(projectId, streams[0], when, o.by, told)
  return ok
}
export const describeOption = async (projectId: string, stream: string, o: { name: string; who: string; by?: string }): Promise<boolean> => (await rules()).describeOption(projectId, stream, o)
/** What the current version changed that the option does not have. In the same queue as what is heavy: three models are read. */
export const lacking = (projectId: string, stream: string, signal: AbortSignal): Promise<Awaited<ReturnType<typeof import('../../../../lib/workspace/round/lacks')['lacksIn']>>> => inTurn(async () => (signal.aborted ? null : (await import('../../../../lib/workspace/round/lacks')).lacksIn(projectId, stream, signal)))
/** One version against another, to look at: it is not kept. */
export const against = (projectId: string, deliveryId: string, withId: string, o: { signal: AbortSignal; onStep?: (s: import('../../../../lib/workspace/round/prepare').Step, pct: number) => void }): Promise<import('../../../../lib/workspace/round/types').Round | null> => inTurn(async () => (o.signal.aborted ? null : (await rules()).compareWith(projectId, deliveryId, withId, o)))
