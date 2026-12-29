// A photo or a document out of the project. The issues and the tasks that had it
// say so, signed and dated, with a comment like any other: every version of the
// app shows it, and it goes with them to whoever they are given.

import { deleteFile } from '../../../lib/evidence/deleted'
import { spotsOf } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import { addComment, type Issue } from '../../../lib/workspace/issues/model'
import { changeIssues, getPictures, storedIssues } from '../../../lib/workspace/issues/store'
import type { Project } from '../../../lib/workspace/projects/model'
import { comment } from '../../../lib/workspace/work/model'
import { loadWork, saveWork } from '../../../lib/workspace/work/store'
import { ME } from '../../../lib/workspace/work/work-all'
import type { Ft } from './strings'

/** Null: nothing was deleted. `back` puts it back, with what was said of it; `kept`: it is in the bin too. */
export async function removeFile(project: Pick<Project, 'id'>, p: Proof, me: string, f: Ft, issues: readonly Issue[]): Promise<{ back: () => Promise<boolean>; kept: boolean } | null> {
  const spots = spotsOf(p), of = new Set([...spots.flatMap((s) => (s.to === 'issue' ? [s.id] : [])), ...issues.flatMap((i) => (i.projectId === project.id && i.site?.proof === p.id ? [i.guid] : []))]), tasks = new Set(spots.flatMap((s) => (s.to === 'task' ? [s.id] : [])))
  // The picture that an issue made of it is a copy of it, and goes with it: a photo that was deleted could still reach the client inside its issue.
  const mine = (i: Issue): string | undefined => (i.projectId === project.id && i.site?.proof === p.id ? i.site.view : undefined), views = new Map((await storedIssues() ?? issues).flatMap((i) => { const v = mine(i); return v ? [[i.guid, { site: i.site!, at: i.viewpoints.findIndex((x) => x.guid === v), v: i.viewpoints.find((x) => x.guid === v) }] as const] : [] })), pictures = await getPictures([...views.values()].map((x) => x.site.view!))
  const gone = await deleteFile(project.id, me, p.id); if (!gone) return null
  const text = p.kind === 'photo' ? f('The photo “{{name}}”, that was here, was deleted from the project.', { name: p.name }) : f('The file “{{name}}”, that was here, was deleted from the project.', { name: p.name }), at = new Date().toISOString(), said = new Set<string>()
  if (of.size) await changeIssues((l) => ({ issues: l.map((i) => { if (!of.has(i.guid)) return i; const x = addComment(i, text, me, at); said.add(x.comments[x.comments.length - 1].guid); const v = mine(i); if (!v || !views.has(i.guid)) return x; const { view: _, ...site } = i.site!; return { ...x, site, viewpoints: x.viewpoints.filter((y) => y.guid !== v) } }) }))
  const its = tasks.size ? (loadWork() ?? []).filter((w) => tasks.has(w.created)).map((w) => w.n) : []
  if (its.length) saveWork(its.reduce((l, n) => comment(l, n, text, ME, at), loadWork() ?? []))
  return { kept: gone.kept, back: async () => {
    if (!(await gone.back())) return false
    if (said.size) await changeIssues((l) => ({ pictures, issues: l.map((i) => {
      if (!i.comments.some((c) => said.has(c.guid))) return i
      const x = { ...i, comments: i.comments.filter((c) => !said.has(c.guid)) }, w = views.get(i.guid); if (!w?.v || i.site?.view) return x
      return { ...x, site: w.site, viewpoints: [...x.viewpoints.slice(0, w.at), w.v, ...x.viewpoints.slice(w.at)] }
    }) }))
    if (its.length) saveWork((loadWork() ?? []).map((w) => (tasks.has(w.created) ? { ...w, events: w.events.filter((e) => !(e.what === 'comment' && e.at === at && e.body === text)) } : w)))
    return true
  } }
}
