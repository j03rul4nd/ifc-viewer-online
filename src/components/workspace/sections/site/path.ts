import { isSiteOn } from '../../../../lib/evidence/flag'

/** For openWorkspace. */
export const sitePath = (projectId: string): string => `projects/${projectId}/site`
/** The same page, with how the models sit together open and in view. */
export const fitsPath = (projectId: string): string => `${sitePath(projectId)}?fits=1`
export const isSitePath = (pathname: string): boolean => /\/workspace\/projects\/[^/]+\/site\/?$/.test(pathname) && isSiteOn()
