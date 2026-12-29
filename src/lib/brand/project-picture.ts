// The picture of a job for the cover of its papers: its model as it is seen in
// the app. A photo only in the report of a visit, and only one of those that go in
// it: somebody looked at them, because people can be recognised, and what was
// covered in it stays covered. Nothing is drawn for this: it is what there is.

import { coversNow, toGive } from '../evidence/covered'
import { whenOf } from '../evidence/facts'
import { isSiteOn } from '../evidence/flag'
import { evidenceOf } from '../evidence/store'
import { keptPicture } from '../covers/covers'
import { newest } from '../workspace/projects/lines'
import type { Project } from '../workspace/projects/model'

const LONG = 1600
async function inPaper(b: Blob | null | undefined): Promise<string> {
  if (!b) return ''
  try {
    const i = await createImageBitmap(b, { imageOrientation: 'from-image' }), k = Math.min(1, LONG / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k)
    const g = c.getContext('2d'); if (!g) return ''
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); i.close(); return c.toDataURL('image/jpeg', 0.86) // theme-allow-color: paper
  } catch { return '' }
}
async function model(p: Project): Promise<string> {
  const whole = await keptPicture({ kind: 'project', project: p }).catch(() => null); if (whole) return inPaper(whole.image)
  for (const delivery of [...newest(p)].sort((a, b) => b.size - a.size)) { const one = await keptPicture({ kind: 'version', project: p, delivery }).catch(() => null); if (one) return inPaper(one.image) }
  return ''
}
async function photo(p: Project, of: readonly string[]): Promise<string> {
  if (!isSiteOn() || !of.length) return ''
  try {
    const e = await evidenceOf(p.id), last = e.proofs.filter((x) => x.kind === 'photo' && of.includes(x.id)).map((x) => ({ id: x.id, at: whenOf(x)?.value ?? '' })).sort((a, b) => b.at.localeCompare(a.at))[0]
    return last ? await inPaper(await toGive(last.id, await coversNow(p.id))) : ''
  } catch { return '' }
}
/** `photos`: the ones of the report of the visit. */
export const projectPicture = async (p: Project, photos: readonly string[] = []): Promise<string> => (await photo(p, photos)) || model(p)
