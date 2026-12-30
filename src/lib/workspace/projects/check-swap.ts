// The problems of a version whose check is now the one of the other copy (./check-join).

import { otherCheck, versions } from './check-join'
import { pastFindings, type Project, type StoredIssue } from './model'
import { dropFindings, getFindings, loadProjects, putIssues } from './store'

/**
 * Their problems in the place of ours, before the project says it: if this browser closes in the middle, the version
 * still says what it said and all of it is done again. Null: there was no room, and nothing has changed.
 */
export async function swapFindings(before: readonly Project[], after: readonly Project[], theirs: Readonly<Record<string, StoredIssue[]>>): Promise<{ back: () => Promise<void>; end: () => Promise<void> } | null> {
  const put: Array<[string, StoredIssue[] | null]> = [], l = otherCheck(before, after)
  const back = async (): Promise<void> => { for (const [k, v] of put.reverse()) if (v) await putIssues(k, v); else await dropFindings(k) }
  for (const { was, now } of l) {
    const old = await getFindings(was.id), past = pastFindings(was.id, was.checkKey)
    if (old && now.was?.some((w) => w.checkKey === was.checkKey) && !(await getFindings(past))) { put.push([past, null]); if (!(await putIssues(past, old))) { await back(); return null } }
    put.push([was.id, old])
    // Without theirs, the page says that they are not here: never the ones of another check.
    if (theirs[was.id]) { if (!(await putIssues(was.id, theirs[was.id]))) { await back(); return null } } else await dropFindings(was.id)
  }
  return {
    back,
    end: async () => {
      const here = versions(loadProjects())
      for (const { was, now } of l) for (const w of was.was ?? []) if (here.get(now.id)?.checkKey === now.checkKey && now.checkKey !== w.checkKey && !now.was?.some((x) => x.checkKey === w.checkKey)) await dropFindings(pastFindings(was.id, w.checkKey))
      for (const { now } of l) if (here.get(now.id)?.checkKey === now.checkKey && !now.was?.some((x) => x.checkKey === now.checkKey)) await dropFindings(pastFindings(now.id, now.checkKey))
    },
  }
}
