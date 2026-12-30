import { isSiteOn } from '../../../../lib/evidence/flag'

/** For openWorkspace. */
export const sitePath = (projectId: string): string => `projects/${projectId}/site`
/** The same page, with how the models sit together open and in view. */
export const fitsPath = (projectId: string): string => `${sitePath(projectId)}?fits=1`
/** The same place, with what is built. */
/** With the list of its plans and scans open, on the floor of one of them. */
export const sheetsPath = (projectId: string, floor: string): string => `${sitePath(projectId)}?sheets=1&floor=${encodeURIComponent(floor)}`
export const donePath = (projectId: string): string => `${sitePath(projectId)}?view=built`
export const isDoneView = (): boolean => new URLSearchParams(location.search).get('view') === 'built'
/** How it gets built, day by day (../build). `d`: the version that is asked for; `on`: the key of something to open on it. */
export const daysPath = (projectId: string, d = '', day = '', on = ''): string => `${sitePath(projectId)}?view=days${d ? `&d=${encodeURIComponent(d)}` : ''}${day ? `&day=${day}` : ''}${on ? `&on=${encodeURIComponent(on)}` : ''}`
export const isDaysView = (): boolean => new URLSearchParams(location.search).get('view') === 'days'
/** What somebody brings: maps, data and drawings (../own). */
export const ownPath = (projectId: string, day = ''): string => `${sitePath(projectId)}?view=own${day ? `&day=${day}` : ''}`
export const isOwnView = (): boolean => new URLSearchParams(location.search).get('view') === 'own'
export const isSitePath = (pathname: string): boolean => /\/workspace\/projects\/[^/]+\/site\/?$/.test(pathname) && isSiteOn()
