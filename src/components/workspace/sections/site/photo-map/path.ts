import { isSiteOn } from '../../../../../lib/evidence/flag'

/** The map of the photos: of all the projects, or of one. For openWorkspace. */
export const photoMapPath = (projectId?: string, photo?: string): string => { const q = new URLSearchParams({ ...(projectId ? { project: projectId } : {}), ...(photo ? { photo } : {}) }).toString(); return `projects/photos${q ? `?${q}` : ''}` }
export const isPhotoMapPath = (pathname: string): boolean => /\/workspace\/projects\/photos\/?$/.test(pathname) && isSiteOn()
