// ─── A checked file becomes a delivery ───────────────────────────────────────
// Used when an IFC is dropped on a project and when a folder check sends one of
// its files there. A result already worked out is reused only when it was
// checked against what this project asks.

import { mayChange } from '../live/together'
import { versionBrought } from '../live/brought'
import { addDelivery, checkKey, diffIssues, isRequirement, latestIn, newId, sameFile, type Delivery, type IssueDiff, type Project } from './model'
import { kept } from '../keep/keep'
import { changeProjects, dropIssues, getIssues, keepFile, loadProjects, putIssues } from './store'
import { changeIssues } from '../issues/store'
import { followUp, nothingDone, type Done } from '../issues/follow-up'
import { loadPerson } from './gate'
import { readProjectGid } from '../round/facts'
import { checkFile, hashFile, type CheckResult, type Phase } from './check'

export type Delivered =
  | { ok: true; delivery: Delivery; kept: boolean; issues?: Done }
  | { ok: false; why: 'twin'; label: string }
  | { ok: false; why: 'gone' | 'no-room' | 'stopped' | 'looks' }

/** A delivery's counts as anonymous issues: enough to tell how many are new or fixed per rule. */
const expand = (d: { byRule: Record<string, number> }) =>
  Object.entries(d.byRule).flatMap(([r, n]) => Array.from({ length: n }, () => ({ r, s: 'info' as const, g: null, c: '', n: '', m: '' })))

/** Throws NotIfcError, or the engine's error when the file cannot be checked. */
export async function deliver(
  projectId: string, file: File, by: string,
  opts: { signal?: AbortSignal; onPhase?: (p: Phase, pct: number) => void; result?: CheckResult; ruleTitle?: (rule: string) => string } = {},
): Promise<Delivered> {
  const { signal, onPhase, result } = opts
  const find = () => loadProjects().find((p) => p.id === projectId)
  const { bytes, sha256 } = await hashFile(file)
  const now = find()
  if (!now) return { ok: false, why: 'gone' }
  if (!mayChange(projectId)) return { ok: false, why: 'looks' }
  if (signal?.aborted) return { ok: false, why: 'stopped' }
  const twin = sameFile(now, sha256)
  if (twin) return { ok: false, why: 'twin', label: twin.label }
  const same = result && result.file.sha256 === sha256 && result.file.checkKey === checkKey(now.check)
  const res = same ? result : await checkFile({ name: file.name, bytes, sha256 }, now.check, { signal, onPhase })
  if (signal?.aborted) return { ok: false, why: 'stopped' }
  // Its problems first: a version without them would be a line with nothing behind it.
  const id = newId('d'), all = [...res.issues, ...(res.requirements ?? [])]
  if (!(await putIssues(id, all))) return { ok: false, why: 'no-room' }
  const fileId = await keepFile(now, file, by)

  // Compared with whatever the last delivery of the project's own chain is at this moment.
  const last = find()
  const prev = latestIn(last ?? now, '')
  const before = prev ? await getIssues(prev.id) : null
  // Of the rules, as its total: what the requirements ask for is counted apart.
  // Counts per rule are the fallback when the elements are gone.
  const diff: IssueDiff | null = !prev ? null : before ? diffIssues(before.filter((i) => !isRequirement(i.r)), res.issues, prev, res.file) : diffIssues(expand(prev), expand(res.file), prev, res.file)

  // How the next version of this model will be recognised (../round/intake).
  const gid = readProjectGid(bytes)
  let added: Delivery | null = null
  const ok = changeProjects((l) => { const [next, d] = addDelivery(l, projectId, { ...res.file, id, fileId, ...(gid ? { gid } : {}) }, diff); added = d; return next })
  const delivery = added as Delivery | null
  if (!ok || !delivery) { await dropIssues([id]); return { ok: false, why: 'no-room' } }
  versionBrought(projectId, delivery)
  const after = find()
  await kept()
  return { ok: true, delivery, kept: !!fileId, ...(after?.onDelivery ? { issues: await follow(after, delivery, all, opts.ruleTitle ?? ((r) => r)) } : {}) }
}

/** The issues the project opens or moves on its own. Undefined when there was nothing to do or nowhere to save it. */
async function follow(p: Project, d: Delivery, found: CheckResult['issues'], title: (rule: string) => string): Promise<Done | undefined> {
  let done: Done | undefined
  const ok = await changeIssues((l, next) => { const r = followUp(l, p, d, found, { next, title, author: loadPerson() || d.label }); done = r.done; return { issues: r.issues } })
  return ok && done && !nothingDone(done) ? done : undefined
}
