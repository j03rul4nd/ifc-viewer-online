// The open issues of an option that was put away. They count for nothing, and
// they are still on somebody's list: what to do with them is said once, and it
// can be taken back.

import { addComment, asideOf, isOpen, patchIssue, type Issue } from '../issues/model'
import { changeIssues } from '../issues/store'
import { lineOf } from '../projects/lines'
import type { Project } from '../projects/model'
import { changeProjects } from '../projects/store'

/** The ones nobody has said what to do with. None while the option is being studied, or when it was chosen. */
export function leftOpen(p: Project, stream: string, issues: readonly Issue[]): Issue[] {
  const end = lineOf(p, stream)?.end
  return end?.what === 'kept' && !end.left ? issues.filter((i) => i.projectId === p.id && isOpen(i) && asideOf(i, p) === stream) : []
}
/** How they were and how they were left, to take it back. */
export type Closed = ReadonlyArray<{ was: Issue; now: string }>
/** Closed, with the reason written in each one. Null: it could not be saved. */
export async function closeLeft(p: Project, stream: string, o: { by: string; why: string }): Promise<Closed | null> {
  const at = new Date().toISOString()
  let done: Array<{ was: Issue; now: string }> = []
  const ok = await changeIssues((l) => {
    const mine = new Set(leftOpen(p, stream, l).map((i) => i.guid)); done = l.filter((i) => mine.has(i.guid)).map((was) => ({ was, now: at }))
    return { issues: l.map((i) => (mine.has(i.guid) ? { ...addComment(patchIssue(i, { status: 'closed' }, o.by, at), o.why, o.by, at), updated: at } : i)) }
  })
  return ok ? done : null
}
/** As they were: one that somebody has touched since stays as it is now. */
export const openLeft = (done: Closed): Promise<boolean> => changeIssues((l) => ({ issues: l.map((i) => { const d = done.find((x) => x.was.guid === i.guid); return d && i.updated === d.now ? d.was : i }) }))
/** They stay open, and it is not asked again; or it is. */
export const leaveLeft = (projectId: string, stream: string, left: boolean): boolean => changeProjects((l) => l.map((p) => (p.id !== projectId || !lineOf(p, stream)?.end ? p : { ...p, lines: p.lines!.map((x) => { if (x.id !== stream || !x.end) return x; const { left: _, ...end } = x.end; return { ...x, end: left ? { ...end, left: true as const } : end } }) })))
