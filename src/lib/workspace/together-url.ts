// The address that opens all the models of a project in the viewer. Small: the page of the viewer asks this on every start.
import { isSiteOn } from '../evidence/flag'
import { isOwnWorkspace, isWorkspaceOpen, isTrusted } from '../pricing/door'
import { isRoundOn } from './round/flag'

/** The workspace, the round and the site, all three on: only then does the viewer know about projects. With the door on, only for who has been let in: the free viewer stays as it is for the rest. */
export const hasProjects = (): boolean => isWorkspaceOpen() && (!isOwnWorkspace() || isTrusted()) && isRoundOn() && isSiteOn()
export function togetherIn(search: string): { projectId: string; only: string[] | null; /** A set that somebody saved. Whatever it says is looked for: one that is not there never opens the last versions instead. */ set?: string } | null {
  const q = new URLSearchParams(search), projectId = q.get('together')
  return projectId && /^[\w-]{1,64}$/.test(projectId) && hasProjects() ? { projectId, only: q.has('only') ? q.get('only')!.split(',') : null, ...(q.has('set') ? { set: q.get('set')! } : {}) } : null
}
/** `lang`: the viewer is in English at its own address, and whoever comes from the workspace goes on in the language they had. */
export const togetherUrl = (projectId: string, only: readonly string[] | null, set?: string, lang?: string): string => `${import.meta.env.BASE_URL ?? '/'}?${new URLSearchParams({ together: projectId, ...(isOwnWorkspace() ? {} : { preview: 'pricing' }), round: '1', site: '1', autoframe: '1', ...(only ? { only: only.join() } : {}), ...(set ? { set } : {}), ...(lang ? { lang } : {}) })}`
