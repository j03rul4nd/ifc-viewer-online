// An issue is deleted, and can come back whole: with its number, its pictures
// and what its BCF had. It comes back at once,
// or in thirty days (../work/bin).

import { dropRows, putRows, rowsOf } from '../bcf/store'
import { issueBack, issueDeleted } from '../projects/gate'
import { loadProjects } from '../projects/store'
import type { Issue } from './model'
import { backAgain } from '../share/home'
import { changeIssues, getPictures } from './store'
import { dropGone, putGone } from '../work/bin'

/** Null: it was not deleted. */
export async function removeIssue(i: Issue, me: string): Promise<(() => Promise<boolean>) | null> {
  const pictures = await getPictures(i.viewpoints.map((v) => v.guid)), bcf = await rowsOf([i.guid]).catch(() => null)
  let was: Issue | undefined
  if (!(await changeIssues((l) => { was = l.find((x) => x.guid === i.guid); return { issues: l.filter((x) => x.guid !== i.guid) } }))) return null
  const project = i.projectId ? loadProjects().find((p) => p.id === i.projectId)?.name : undefined, id = `i-${i.guid}`
  issueDeleted(i, project, me)
  if (was) await putGone([{ id, at: new Date().toISOString(), by: me, title: was.title, projectId: was.projectId ?? '', project: project ?? '', issue: was, pictures, ...(bcf?.rows.size ? { bcf: { rows: [...bcf.rows.values()], wholes: bcf.wholes } } : {}) }])
  await dropRows([i.guid])
  return async () => {
    if (!(await changeIssues((l) => ({ issues: !was || l.some((x) => x.guid === i.guid) ? l : [...l, backAgain(was, me)], pictures })))) return false
    if (bcf?.rows.size) await putRows([...bcf.rows.values()], bcf.wholes)
    issueBack(i, project, me); await dropGone([id])
    return true
  }
}
