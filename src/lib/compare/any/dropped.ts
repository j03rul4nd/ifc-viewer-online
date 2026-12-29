// Is a dropped file another version of something on screen? Read from its bytes,
// before anything is loaded.
import { likeness } from './near'
import { lookOf } from './read'
import { ofFile, type Version } from './version'

const LIKE = 0.6
/** The one that it looks like the most, or null. A file that cannot be read is nobody's version: loading it will say why. */
export async function looksLike(file: File, on: readonly Version[]): Promise<Version | null> {
  const v = ofFile(file), its = await lookOf(v).catch(() => null)
  if (!its) return null
  let best: { v: Version; like: number } | null = null
  for (const x of on) {
    const l = await lookOf(x).catch(() => null)
    // The same file again is not a version: the upload dialog already says it is there.
    if (!l || (x.fileName === file.name && x.size === file.size)) continue
    const like = likeness(x, { ids: l.skim.ids, gid: l.gid }, v, { ids: its.skim.ids, gid: its.gid })
    if (like >= LIKE && (!best || like > best.like)) best = { v: x, like }
  }
  return best?.v ?? null
}
