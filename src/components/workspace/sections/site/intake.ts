// Photos dropped on the page of a project, with models or without them.

import { isSiteOn } from '../../../../lib/evidence/flag'
import { startTaking } from '../../../../lib/evidence/taking'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { openWorkspace } from '../MyChecklist'
import { sitePath } from './path'

const PHOTO = /\.(jpe?g|heic|heif|png|webp)$/i
/** Takes the photos to the site of the project and gives back the rest. With nothing else, it opens it. */
export function photosOut(files: readonly File[], projectId: string): readonly File[] {
  const photos = isSiteOn() ? files.filter((f) => PHOTO.test(f.name) || /^image\/(jpe?g|heic|heif|png|webp)$/i.test(f.type)) : []
  if (!photos.length) return files
  void startTaking(projectId, photos, loadPerson())
  if (photos.length === files.length) openWorkspace(sitePath(projectId))
  return files.filter((f) => !photos.includes(f))
}
export const isPhotoName = (name: string): boolean => PHOTO.test(name)
