// ─── The versions that are here, with the rules of now ───────────────────────
// A project changes its rules and its versions keep the answer to the old ones.
// The same file is checked again with the new ones, and it is the same version:
// nothing arrived. What it said before stays behind it (../projects/model,
// `was`) and goes back in its place in one step, without reading the file.

import { checkFile } from '../projects/check'
import { checkKey, pastFindings, previous, withCheck, withoutCheck, withRulesOfNow, type Delivery, type Project } from '../projects/model'
import { changeProjects, dropFindings, getFindings, loadProjects, putIssues } from '../projects/store'
import { fileOf } from './prepare'

/** `no-file`: its file is not in this browser. `no-room`: the result did not fit, and nothing changed. */
export type Rechecked = 'done' | 'gone' | 'no-file' | 'no-room'
const here = (projectId: string, id: string): { p: Project; d: Delivery } | null => { const p = loadProjects().find((x) => x.id === projectId), d = p?.deliveries.find((x) => x.id === id); return p && d ? { p, d } : null }
const put = (projectId: string, was: Delivery, f: (p: Project, d: Delivery) => Delivery): boolean => {
  let done = false
  // Only over the check it was read with: another tab may have changed it meanwhile.
  const ok = changeProjects((l) => l.map((p) => (p.id !== projectId ? p : { ...p, deliveries: p.deliveries.map((d) => { if (d.id !== was.id || d.checkKey !== was.checkKey || d.was?.length !== was.was?.length) return d; done = true; return f(p, d) }) })))
  return ok && done
}

/** Its round is not made here (./prepare, makeRound). Throws the error of the engine when the file cannot be checked. */
export async function recheck(projectId: string, deliveryId: string, signal?: AbortSignal): Promise<Rechecked> {
  const at = here(projectId, deliveryId)
  if (!at) return 'gone'
  const { p, d } = at
  if (withRulesOfNow(p, d)) return 'done'
  const blob = await fileOf(d)
  if (!blob) return 'no-file'
  const r = await checkFile({ name: d.fileName, bytes: new Uint8Array(await blob.arrayBuffer()), sha256: d.sha256 }, p.check, { signal }), past = pastFindings(d.id, d.checkKey)
  const now = here(projectId, deliveryId)
  if (!now) return 'gone'
  // The rules changed again while it was being checked: these are not the ones of now.
  if (checkKey(now.p.check) !== r.file.checkKey) return recheck(projectId, deliveryId, signal)
  // What it said, first of all. One that is already there was left by a browser that closed halfway: it is the good one.
  const old = (await getFindings(past)) ?? (await getFindings(d.id))
  if (old && !(await putIssues(past, old))) return 'no-room'
  if (!(await putIssues(d.id, [...r.issues, ...(r.requirements ?? [])]))) return 'no-room'
  if (put(projectId, d, (x, y) => withCheck(y, r.file, new Date().toISOString(), !previous(x, y.id)))) return 'done'
  const other = here(projectId, deliveryId)
  // Another tab did the same: it is done.
  if (other && other.d.checkKey === r.file.checkKey) return 'done'
  if (old) await putIssues(d.id, old)
  return other ? 'no-room' : 'gone'
}

/** What it said before, back in its place. False: it is not in this browser any more, and nothing changed. */
export async function backToBefore(projectId: string, deliveryId: string): Promise<boolean> {
  const at = here(projectId, deliveryId), past = at?.d.was?.[at.d.was.length - 1]
  if (!at || !past) return false
  const key = pastFindings(deliveryId, past.checkKey), old = await getFindings(key), now = await getFindings(deliveryId)
  if (!old || !(await putIssues(deliveryId, old))) return false
  if (!put(projectId, at.d, (_, d) => withoutCheck(d))) { if (now) await putIssues(deliveryId, now); return false }
  if (!here(projectId, deliveryId)?.d.was?.some((w) => w.checkKey === past.checkKey)) await dropFindings(key)
  return true
}
