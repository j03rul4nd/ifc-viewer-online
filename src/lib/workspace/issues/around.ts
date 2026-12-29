// Of which IFC an issue is, and where its elements are: from the reading that
// each version keeps in this browser. The camera of an issue that was made from
// a list comes from here (../bcf/eye). What is not kept is not made up.

import { currentSceneDatum, shiftViewpoint } from '../../bcf-viewpoint'
import type { Box } from '../../covers/camera'
import type { SnapElement } from '../../compare/types'
import type { About } from '../bcf/born'
import { eyeOn, type Look } from '../bcf/eye'
import { officialStreams } from '../projects/lines'
import { streamOf, type Delivery, type Project } from '../projects/model'
import type { Element, Issue } from './model'

export interface Around { look: Look; about: About[] }
export interface Reading { project: Project | undefined; elements: (deliveryId: string) => Promise<readonly SnapElement[] | null> }

/** Metres, scene axes. Without its two corners nobody knows how big it is. */
const boxOf = (e: SnapElement): Box | null => { const g = e.geo; return g?.m && g.s ? { min: [...g.m], max: [g.m[0] + g.s[0], g.m[1] + g.s[1], g.m[2] + g.s[2]] } : null }
/** Versions of each discipline that are opened, at the most: the newest first. */
const BACK = 3

export async function aroundOf(issues: readonly Issue[], { project: p, elements }: Reading): Promise<Map<string, Around>> {
  const out = new Map<string, Around>(); if (!p) return out
  const chains = officialStreams(p).map((s) => p.deliveries.filter((d) => streamOf(d) === s).reverse()), by = new Map(p.deliveries.map((d) => [d.id, d]))
  const from = (i: Issue): Delivery[] => [i.origin?.deliveryId, ...Object.values(i.clash?.versions ?? {})].flatMap((id) => { const d = id ? by.get(id) : undefined; return d ? [d] : [] })
  // The newest of each one, the ones they were made from, and the ones before.
  const order = [...new Set([...chains.flatMap((c) => c.slice(0, 1)), ...issues.flatMap(from), ...chains.flatMap((c) => c.slice(1, BACK))])], keyOf = (e: Element): string => (e.m === undefined ? e.g : `${e.g}|${e.m}`), its1 = issues.flatMap((i) => i.elements), left = new Set(its1.map(keyOf)), told = [...new Set(its1.flatMap((e) => e.m ?? []))], at = new Map<string, { d: Delivery; box: Box | null }>(), spare = new Map<string, { d: Delivery; box: Box | null }>()
  for (const d of order) {
    if (!left.size) break
    // One that is said to be of a model is looked for there; elsewhere, only when that one does not have it any more.
    for (const e of await elements(d.id).catch(() => null) ?? []) if (e.globalId) { if (left.delete(e.globalId)) at.set(e.globalId, { d, box: boxOf(e) }); for (const m of told) { const k = `${e.globalId}|${m}`; if (!left.has(k)) continue; if (streamOf(d) === m) { left.delete(k); at.set(k, { d, box: boxOf(e) }) } else if (!spare.has(k)) spare.set(k, { d, box: boxOf(e) }) } }
  }
  for (const k of left) { const x = spare.get(k); if (x) at.set(k, x) }
  for (const i of issues) {
    const its = i.elements.flatMap((e) => { const x = at.get(keyOf(e)); return x ? [x] : [] }), keys = new Map(i.elements.map((e) => [e.g, keyOf(e)])), named = i.models ? chains.flatMap((c) => (c[0] && i.models!.includes(streamOf(c[0])) ? [c[0]] : [])) : [], files = [...new Set([...(its.length ? its.map((x) => x.d) : []), ...(its.length ? [] : named.length ? named : from(i))])]
    // Models that somebody moved here to put them together are far apart in their files: one of them alone is looked at.
    const moved = Object.keys(i.clash?.placed ?? {}).length > 0
    out.set(i.guid, {
      about: files.map((d) => ({ name: d.fileName, ...(d.gid ? { gid: d.gid } : {}) })),
      look: (ids, way) => { const l = ids.flatMap((g) => { const x = at.get(keys.get(g) ?? g); return x?.box ? [x] : [] }); const eye = eyeOn((moved ? l.filter((x) => x.d === l[0].d) : l).map((x) => x.box!), way)
        // The writer takes off what the viewer moved the scene by: these are the coordinates of the file.
        if (!eye) return null
        const { guid: _, ...at0 } = shiftViewpoint({ guid: '', ...eye }, currentSceneDatum()); return at0
      },
    })
  }
  return out
}

/** With what this browser keeps. */
export async function aroundNow(issues: readonly Issue[]): Promise<Map<string, Around>> {
  const out = new Map<string, Around>(), ids = new Set(issues.flatMap((i) => i.projectId ?? [])); if (!ids.size) return out
  const [{ loadProjects }, { getSnapshot }] = await Promise.all([import('../projects/store'), import('../round/store')]), all = loadProjects()
  for (const id of ids) for (const [g, x] of await aroundOf(issues.filter((i) => i.projectId === id), { project: all.find((p) => p.id === id), elements: async (d) => (await getSnapshot(d))?.elements ?? null })) out.set(g, x)
  return out
}
