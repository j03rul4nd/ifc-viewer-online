// ─── The pictures of issues, as they may leave ───────────────────────────────
// A picture made from a photo of the site is a copy of it: a face covered in the
// photo afterwards was still bare in the paper and in the BCF of the issue. What is
// covered today is painted here, and one that cannot be painted does not go.

import { isSiteOn } from '../../evidence/flag'
import type { Cover } from '../../evidence/share'
import type { Issue } from './model'
import { getPictures } from './store'

type Paint = (picture: Blob, covers: readonly Cover[]) => Promise<Blob | null>
const asUrl = (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b) })
/** From its own text and not by asking for it: the rules of the page may not let it be fetched. */
function blobOf(url: string): Blob {
  const [head, body] = [url.slice(0, url.indexOf(',')), url.slice(url.indexOf(',') + 1)], raw = atob(body), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i)
  return new Blob([b], { type: /^data:([^;,]+)/.exec(head)?.[1] ?? 'image/jpeg' })
}

/** By viewpoint, for the screen: as they are, and with what is covered painted. `first`: only the first one of each issue. */
export async function picturesToSee(issues: readonly Issue[], first = false, paint?: Paint): Promise<Record<string, string>> {
  const out = await getPictures(issues.flatMap((i) => (first ? i.viewpoints.slice(0, 1) : i.viewpoints).map((v) => v.guid)))
  const its = issues.filter((i) => i.site?.view && out[i.site.view]); if (!its.length) return out
  const { coversNow } = await import('../../evidence/covered'), of = new Map<string, Awaited<ReturnType<typeof coversNow>> | null>()
  for (const i of its) {
    const view = i.site!.view!, p = i.projectId ?? ''; if (!p) continue
    // Not knowing what was covered is not the same as nothing covered.
    if (!of.has(p)) of.set(p, await coversNow(p).catch(() => null))
    const all = of.get(p), hide = all?.get(i.site!.proof) ?? []
    if (all && !hide.length) continue
    // Of a walk it is a view in some direction: what is covered in the whole panorama has no place in it.
    const copy = !all || i.site!.walk ? null : await (paint ?? (await import('../../evidence/share')).copyToGive)(blobOf(out[view]), hide).catch(() => null), url = copy && await asUrl(copy).catch(() => null)
    if (url) out[view] = url; else delete out[view]
  }
  return out
}

/** The same for something that leaves: without the place, the phone and the person that a camera writes in them. `dropped`: the views whose picture cannot be given like that. */
export async function givenPictures(issues: readonly Issue[], first = false, paint?: Paint): Promise<{ pictures: Record<string, string>; dropped: string[] }> {
  const pictures = await picturesToSee(issues, first, paint), had = isSiteOn() ? await getPictures(issues.flatMap((i) => (first ? i.viewpoints.slice(0, 1) : i.viewpoints).map((v) => v.guid))) : {}; if (!Object.keys(had).length) return { pictures, dropped: [] }
  const [{ leaver }, { bytesOfUrl, urlOf }] = await Promise.all([import('./leave'), import('./bare-picture')]), l = await leaver(issues)
  for (const [g, url] of Object.entries(pictures)) { const b = bytesOfUrl(url), x = await l.out(b); if (!x) delete pictures[g]; else if (x.b !== b) pictures[g] = urlOf(x.b, x.jpg ? 'image/jpeg' : /^data:([^;,]+)/.exec(url)?.[1] ?? 'image/png') }
  return { pictures, dropped: Object.keys(had).filter((g) => !pictures[g]) }
}
export const picturesToGive = async (...a: Parameters<typeof givenPictures>): Promise<Record<string, string>> => (await givenPictures(...a)).pictures
