// Opening a file that is kept, or giving it back as it was brought.

import { fileOf } from '../../../lib/evidence/store'
import { opensAs } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import { saveBlob } from '../sections/issues/shared'

export type Opened = 'tab' | 'saved' | 'gone'
/** The original, or the copy to look at when the original was let go. */
export const fileKept = async (p: Proof): Promise<Blob | null> => (await fileOf(p.id, 'original')) ?? fileOf(p.id, 'work')

export async function downloadFile(p: Proof): Promise<Opened> { const b = await fileKept(p); if (!b) return 'gone'; saveBlob(p.name, b); return 'saved' }

/** As it leaves the project everywhere else: what is covered goes painted over, without its place and its camera. It throws when that cannot be done or known, and nothing is downloaded. */
export async function downloadCovered(p: Proof): Promise<Opened> {
  if (p.kind !== 'photo' && p.kind !== 'panorama') return downloadFile(p)
  const { coversNow, toGive } = await import('../../../lib/evidence/covered'), covers = await coversNow(p.projectId); if (!covers.get(p.id)?.length) return downloadFile(p)
  const b = await toGive(p.id, covers); if (!b) return 'gone'
  saveBlob(/\.jpe?g$/i.test(p.name) ? p.name : `${p.name.replace(/\.[a-z0-9]{1,5}$/i, '')}.jpg`, b); return 'saved'
}

/** From a tab it can be saved: with what is covered, painted over. It throws when that cannot be done or known. */
async function seen(p: Proof): Promise<Blob | null> {
  if (p.kind !== 'photo' && p.kind !== 'panorama') return fileOf(p.id, 'work')
  const { coversNow, toGive } = await import('../../../lib/evidence/covered')
  return toGive(p.id, await coversNow(p.projectId), ['work'])
}
/** In a tab when it can be seen without running anything; if not, it is downloaded. The tab is opened with the press: later the browser stops it. */
export async function openFile(p: Proof): Promise<Opened> {
  const photo = p.kind !== 'document' && p.kept.work, as = photo ? 'image/jpeg' : opensAs(p.name), tab = as ? window.open('', '_blank') : null
  const b = await (photo ? seen(p) : fileKept(p)).catch((e: unknown) => { tab?.close(); throw e })
  if (!b) { tab?.close(); return 'gone' }
  if (!tab || !as) { saveBlob(p.name, b); return 'saved' }
  // Said again by its name: what a file says that it is, is not asked.
  const url = URL.createObjectURL(new Blob([b], { type: as })); tab.opener = null; tab.location.replace(url)
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000)
  return 'tab'
}
