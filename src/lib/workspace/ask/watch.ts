// A file dropped on the button of a request answers that request, whatever its
// name or its discipline. Kept only while the page is open: without it, the
// version answers by itself when it is of the discipline that was asked.
import { loadPerson } from '../projects/gate'
import { answered, type Ask } from './ask'

const waiting = new Map<string, Ask>()
const key = (projectId: string, name: string): string => `${projectId}|${name}`
export const comesFor = (a: Ask, files: readonly File[]): void => { for (const f of files) waiting.set(key(a.projectId, f.name), a) }
/** Called when a dropped file is a version of its project. */
export function arrivedFor(name: string, projectId: string, deliveryId: string): void {
  const a = waiting.get(key(projectId, name))
  if (!a) return
  waiting.delete(key(projectId, name))
  void answered(a, loadPerson().trim(), deliveryId)
}
