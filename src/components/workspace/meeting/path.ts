import { isRoundOn } from '../../../lib/workspace/round/flag'

/** The meeting of everything, or of one project. For openWorkspace. */
export const meetingPath = (projectId = '', points = false): string => (projectId ? `meeting?${new URLSearchParams({ project: projectId, ...(points ? { by: 'points' } : {}) })}` : 'meeting')
export const isMeetingPath = (pathname: string): boolean => /\/workspace\/meeting\/?$/.test(pathname) && isRoundOn()
