// ─── A checked file becomes a delivery ───────────────────────────────────────
// Used when an IFC is dropped on a project and when a folder check sends one of
// its files there. A result already worked out is reused only when it was
// checked against what this project asks.

import { addDelivery, checkKey, diffIssues, latest, sameFile, type Delivery, type IssueDiff } from './model'
import { changeProjects, getIssues, keepFile, loadProjects, putIssues } from './store'
import { checkFile, hashFile, type CheckResult, type Phase } from './check'

export type Delivered =
  | { ok: true; delivery: Delivery; kept: boolean }
  | { ok: false; why: 'twin'; label: string }
  | { ok: false; why: 'gone' | 'no-room' | 'stopped' }

/** A delivery's counts as anonymous issues: enough to tell how many are new or fixed per rule. */
const expand = (d: { byRule: Record<string, number> }) =>
  Object.entries(d.byRule).flatMap(([r, n]) => Array.from({ length: n }, () => ({ r, s: 'info' as const, g: null, c: '', n: '', m: '' })))

/** Throws NotIfcError, or the engine's error when the file cannot be checked. */
export async function deliver(
  projectId: string, file: File, by: string,
  opts: { signal?: AbortSignal; onPhase?: (p: Phase, pct: number) => void; result?: CheckResult } = {},
): Promise<Delivered> {
  const { signal, onPhase, result } = opts
  const find = () => loadProjects().find((p) => p.id === projectId)
  const { bytes, sha256 } = await hashFile(file)
  const now = find()
  if (!now) return { ok: false, why: 'gone' }
  if (signal?.aborted) return { ok: false, why: 'stopped' }
  const twin = sameFile(now, sha256)
  if (twin) return { ok: false, why: 'twin', label: twin.label }
  const same = result && result.file.sha256 === sha256 && result.file.checkKey === checkKey(now.check)
  const res = same ? result : await checkFile({ name: file.name, bytes, sha256 }, now.check, { signal, onPhase })
  if (signal?.aborted) return { ok: false, why: 'stopped' }
  const fileId = await keepFile(now, file, by)

  // Compared with whatever the last delivery is at this moment.
  const last = find()
  const prev = latest(last ?? now)
  const before = prev ? await getIssues(prev.id) : null
  // Counts per rule are the fallback when the elements are gone.
  const diff: IssueDiff | null = !prev ? null : before ? diffIssues(before, res.issues) : diffIssues(expand(prev), expand(res.file))

  let added: Delivery | null = null
  const ok = changeProjects((l) => { const [next, d] = addDelivery(l, projectId, { ...res.file, fileId }, diff); added = d; return next })
  const delivery = added as Delivery | null
  if (!ok || !delivery) return { ok: false, why: 'no-room' }
  await putIssues(delivery.id, res.issues)
  return { ok: true, delivery, kept: !!fileId }
}
