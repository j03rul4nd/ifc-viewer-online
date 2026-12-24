import { isSiteOn } from '../../../../lib/evidence/flag'

/** For openWorkspace. */
export const sitePath = (projectId: string): string => `projects/${projectId}/site`
export const isSitePath = (pathname: string): boolean => /\/workspace\/projects\/[^/]+\/site\/?$/.test(pathname) && isSiteOn()
