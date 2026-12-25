// Photos dropped on the page of a project, with models or without them.

import { isSiteOn } from '../../../../lib/evidence/flag'
import { isScanFile } from '../../../../lib/evidence/scan'
import { isVideo } from '../../../../lib/evidence/video'
import { startTaking } from '../../../../lib/evidence/taking'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { openWorkspace } from '../MyChecklist'
import { isSitePath, sitePath } from './path'

const PHOTO = /\.(jpe?g|heic|heif|png|webp)$/i
/** Drawings: a picture is a photo, unless somebody lays it as a plan. */
const PLAN = { test: (name: string): boolean => /\.(pdf|svg|dxf|dwg)$/i.test(name) || isScanFile({ name }) }
export const isPlanName = (name: string): boolean => PLAN.test(name)
/** Plans and videos dropped anywhere in a project wait here for its page, that asks what it needs of them. */
const waiting = new Map<string, File[]>(), hear = new Set<() => void>()
export const plansFor = (projectId: string): File[] => { const l = waiting.get(projectId) ?? []; waiting.delete(projectId); return l }
export const onPlans = (f: () => void): (() => void) => { hear.add(f); return () => { hear.delete(f) } }

/** What is of the site, among what was dropped where there is no project open. */
export const siteFiles = (files: readonly File[]): File[] => (isSiteOn() ? files.filter((f) => PHOTO.test(f.name) || PLAN.test(f.name) || isVideo(f) || /^image\/(jpe?g|heic|heif|png|webp)$/i.test(f.type)) : [])

/** Takes the photos and the plans to the site of the project and gives back the rest. With nothing else, it opens it. */
export function photosOut(files: readonly File[], projectId: string): readonly File[] {
  const photos = isSiteOn() ? files.filter((f) => PHOTO.test(f.name) || /^image\/(jpe?g|heic|heif|png|webp)$/i.test(f.type)) : []
  const plans = isSiteOn() ? files.filter((f) => PLAN.test(f.name) || isVideo(f)) : []
  if (!photos.length && !plans.length) return files
  if (photos.length) void startTaking(projectId, photos, loadPerson())
  if (plans.length) { waiting.set(projectId, [...(waiting.get(projectId) ?? []), ...plans]); hear.forEach((f) => f()) }
  if (photos.length + plans.length === files.length && !isSitePath(location.pathname)) openWorkspace(sitePath(projectId))
  return files.filter((f) => !photos.includes(f) && !plans.includes(f))
}
export const isPhotoName = (name: string): boolean => PHOTO.test(name)
