// Photos dropped on the page of a project, with models or without them.

import { looksDrawn } from '../../../../lib/evidence/drawn-picture'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { isScanFile } from '../../../../lib/evidence/scan'
import { isVideo } from '../../../../lib/evidence/video'
import { startTaking } from '../../../../lib/evidence/taking'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { openWorkspace } from '../MyChecklist'
import { isSitePath, sitePath } from './path'

const PHOTO = /\.(jpe?g|heic|heif|png|webp)$/i
/** Drawings. A picture is a photo, and one that looks drawn waits for the page to ask which of the two it is. */
const PLAN = { test: (name: string): boolean => /\.(pdf|svg|dxf|dwg)$/i.test(name) || isScanFile({ name }) }
export const isPlanName = (name: string): boolean => PLAN.test(name)
/** Plans and videos dropped anywhere in a project wait here for its page, that asks what it needs of them. */
const waiting = new Map<string, File[]>(), hear = new Set<() => void>()
export const plansFor = (projectId: string): File[] => { const l = waiting.get(projectId) ?? []; waiting.delete(projectId); return l }
export const onPlans = (f: () => void): (() => void) => { hear.add(f); return () => { hear.delete(f) } }

/** What is of the site, among what was dropped where there is no project open. */
export const siteFiles = (files: readonly File[]): File[] => (isSiteOn() ? files.filter((f) => PHOTO.test(f.name) || PLAN.test(f.name) || isVideo(f) || /^image\/(jpe?g|heic|heif|png|webp)$/i.test(f.type)) : [])

/** Photos chosen where there is no project open: they are asked for like the ones that are dropped. */
const strays = new Set<(files: File[]) => void>()
export const onStrays = (f: (files: File[]) => void): (() => void) => { strays.add(f); return () => { strays.delete(f) } }
export const giveStrays = (files: readonly File[]): void => { const its = siteFiles(files); if (its.length) strays.forEach((f) => f(its)) }

/** Files that are of the project already, and somebody says that they are plans: its page lays them one after another. */
export function layPlans(projectId: string, files: readonly File[]): void {
  waiting.set(projectId, [...(waiting.get(projectId) ?? []), ...files]); hear.forEach((f) => f())
  if (!isSitePath(location.pathname)) openWorkspace(sitePath(projectId))
}

/** Takes the photos and the plans to the site of the project and gives back the rest. With nothing else, it opens it. */
export function photosOut(files: readonly File[], projectId: string): readonly File[] {
  const photos = isSiteOn() ? files.filter((f) => PHOTO.test(f.name) || /^image\/(jpe?g|heic|heif|png|webp)$/i.test(f.type)) : []
  const plans = isSiteOn() ? files.filter((f) => PLAN.test(f.name) || isVideo(f)) : []
  if (!photos.length && !plans.length) return files
  const wait = (l: readonly File[]): void => { waiting.set(projectId, [...(waiting.get(projectId) ?? []), ...l]); hear.forEach((f) => f()) }
  if (photos.length) void Promise.all(photos.map(looksDrawn)).then((is) => {
    const drawn = photos.filter((_, i) => is[i]), rest = photos.filter((_, i) => !is[i])
    if (drawn.length) wait(drawn)
    if (rest.length) void startTaking(projectId, rest, loadPerson())
  })
  if (plans.length) wait(plans)
  if (photos.length + plans.length === files.length && !isSitePath(location.pathname)) openWorkspace(sitePath(projectId))
  return files.filter((f) => !photos.includes(f) && !plans.includes(f))
}
export const isPhotoName = (name: string): boolean => PHOTO.test(name)
