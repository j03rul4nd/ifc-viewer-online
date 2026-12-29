// The picture that an issue has on the screen without anybody having kept a view
// of it: drawn from its elements (lib/covers). It is a real one of the model and
// goes in the BCF as the picture of the view that chooses them. Only what is
// already drawn: none is made for this.

import type { Issue } from './model'

/** `way`: from where it looks, when it is written with it. */
export interface Drawn { url: string; way?: { azimuth: number; up: number } }
export const hasElements = (i: Pick<Issue, 'elements' | 'clash'>): boolean => i.elements.length > 0 || !!i.clash
/** The same cases as the screen: with no view kept, and not made from a photo. */
const seen = (i: Issue): boolean => !i.viewpoints.length && !i.site && i.elements.length > 0 && !!i.projectId

const asJpeg = async (b: Blob): Promise<string | null> => {
  const jpg = /png|jpe?g/.test(b.type) ? b : await (await import('../../evidence/share')).copyToGive(b, []); if (!jpg) return null
  return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => ok(null); r.readAsDataURL(jpg) })
}
export async function drawnOf(issues: readonly Issue[], only = false): Promise<Map<string, Drawn>> {
  const out = new Map<string, Drawn>(), { isRoundOn } = await import('../round/flag'), l = isRoundOn() ? issues.filter(seen) : []; if (!l.length) return out
  const [{ keptPicture }, { loadProjects }] = await Promise.all([import('../../covers/covers'), import('../projects/store')]), all = loadProjects()
  for (const i of l) {
    const project = all.find((p) => p.id === i.projectId), p = project ? await keptPicture({ kind: 'issue', project, issue: i }).catch(() => null) : null; if (!p) continue
    // To count them they are not made again.
    const url = only ? 'data:' : await asJpeg(p.image).catch(() => null); if (url) out.set(i.guid, { url, ...(p.chosen ? { way: p.chosen.way } : {}) })
  }
  return out
}
