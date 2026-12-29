// ─── The issues of each person as a BCF ──────────────────────────────────────

import type { Ver } from '../bcf/kept'
import { writeBcf } from '../issues/bcf-file'
import type { Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import type { Round } from '../round/types'
import { mustBeCurrent } from '../round/stale'
import { modelText, refOf, type ModelRef } from './name'
import { modelsOf } from './about'
import { asSent } from './send'
import type { Tr } from './strings'
import type { Parcel } from './types'

/** Without accents, slashes or anything a disk or a mail program refuses. Other scripts stay as they are. */
const safe = (s: string, max: number): string => [...s.normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')].slice(0, max).join('').replace(/-+$/, '')

/** "Casa-Ivo_Arquitectura-FAC-v2_Marta.bcfzip", one for each and never two the same: two models of a project are often in their v2. `nobody`: what to call the ones without a person. */
export function partNames(parcels: readonly Parcel[], o: { project: Project; delivery: Delivery; nobody: string; tr: Tr }): string[] {
  const used = new Set<string>(), named = (r: ModelRef): string => [safe(modelText(o.tr, r), 50), safe(r.v, 20) || 'version'].filter(Boolean).join('-')
  // Of somebody's list, the model its issues are of; of several, the project alone.
  const base = (p: Parcel): string => { const refs = p.issues.length ? modelsOf(o.project, p.issues) : [refOf(o.project, o.delivery)]; return [safe(o.project.name, 40) || 'project', refs.length === 1 && named(refs[0])].filter(Boolean).join('_') }
  return parcels.map((p) => {
    const name = `${base(p)}_${safe(p.who || o.nobody, 40) || 'person'}`
    let n = 1, out = name
    while (used.has(out.toLowerCase())) out = `${name}-${++n}`
    used.add(out.toLowerCase())
    return `${out}.bcfzip`
  })
}

/** One file per person, with the elements by the identifier they have in this version. */
export async function partsBcf(parcels: readonly Parcel[], o: { project: Project; delivery: Delivery; nobody: string; tr: Tr; round?: Round | null; version?: Ver; /** How each one is told: how many are left, in words. */ tell?: (i: Issue) => Issue }): Promise<Array<{ who: string; name: string; blob: Blob; /** What could not go in it, by its name. */ missing: string[] }>> {
  mustBeCurrent(o.project, o.round)
  const names = partNames(parcels, o)
  return Promise.all(parcels.map(async (p, n) => ({ who: p.who, name: names[n], ...(await writeBcf(p.issues.map((i) => asSent(o.tell ? o.tell(i) : i, o.round)), o.version).then(async (m) => { await m.given(); return { blob: m.blob, missing: m.missing } })) })))
}
