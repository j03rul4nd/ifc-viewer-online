// ─── What a message cannot carry ─────────────────────────────────────────────
// Nothing of a list goes to a server and a link holds 6,000 characters: the
// photos and the files of an issue or of a task stay here. So they are counted
// before a message goes, and made ready to go by the road that every photo takes
// when it leaves: covered where somebody covered it, and without its place.

import { isSiteOn } from '../../evidence/flag'
import { attachedTo, type SpotKind } from '../../evidence/spots'
import { evidenceOf, fileOf } from '../../evidence/store'
import type { Proof } from '../../evidence/types'
import type { Issue } from '../issues/model'
import { getPictures } from '../issues/store'
import type { WorkItem } from '../work/model'

export interface Thing { projectId: string; to: Extract<SpotKind, 'issue' | 'task'>; id: string; issue?: Issue }
export const issueThing = (i: Issue): Thing => ({ projectId: i.projectId ?? '', to: 'issue', id: i.guid, issue: i })
export const taskThing = (w: Pick<WorkItem, 'created'>, projectId: string): Thing => ({ projectId, to: 'task', id: w.created })

export interface Outside {
  key: string; name: string; photo: boolean; projectId: string
  /** The things of the message that have it. */
  of: string[]
  /** The photo to cover, when what is covered in it is covered here. */
  proof?: string
  /** The picture of an issue: what somebody pointed at is drawn in it. */
  issue?: Issue
  p?: Proof
}

/** A film, a track or a scan goes as it is, and it can say where it was made. */
const WHOLE = /\.(mp4|mov|m4v|avi|mkv|webm|insv|360|3gp|srt|gpx|kml|kmz|las|laz|e57)$/i
export const saysWhere = (o: Outside): boolean => !o.photo && WHOLE.test(o.name)

/** The number and the title, as a name that any system takes. */
const called = (i: Issue): string => `${i.n} ${i.title.replace(/[\\/:*?"<>|#%\s]+/g, ' ').trim().slice(0, 60)}`.trim() + '.jpg'

/** Each one once, in the order of the things. */
export async function outsideOf(things: readonly Thing[]): Promise<Outside[]> {
  if (!isSiteOn()) return []
  const out = new Map<string, Outside>(), read = new Map(await Promise.all([...new Set(things.map((t) => t.projectId).filter(Boolean))].map(async (id) => { const e = await evidenceOf(id); return [id, [...e.proofs, ...e.papers]] as const })))
  const views = await getPictures(things.flatMap((t) => t.issue?.site?.view ?? [])).catch((): Record<string, string> => ({}))
  const add = (o: Omit<Outside, 'of'>, id: string): void => { const had = out.get(o.key); if (had) { if (!had.of.includes(id)) had.of.push(id) } else out.set(o.key, { ...o, of: [id] }) }
  for (const t of things) {
    if (!t.id) continue
    const all = read.get(t.projectId) ?? [], site = t.issue?.site, drawn = !!site?.view && !!views[site.view]
    if (site && drawn) add({ key: `v:${site.view}`, name: called(t.issue!), photo: true, projectId: t.projectId, issue: t.issue, ...(site.walk ? {} : { proof: site.proof }) }, t.id)
    const its = attachedTo(all, t.to, t.id), from = site && !drawn ? all.find((p) => p.id === site.proof) : undefined
    // The photo it was made from is already there, with what was pointed at in it.
    for (const p of new Set([...(from ? [from] : []), ...its])) if (!(drawn && !site!.walk && p.id === site!.proof)) add({ key: `p:${p.id}`, name: p.name, photo: p.kind === 'photo', projectId: t.projectId, p, ...(p.kind === 'photo' ? { proof: p.id } : {}) }, t.id)
  }
  return [...out.values()]
}

/** By thing: photos and files. The ones with none are not there. */
export function countsOf(l: readonly Outside[]): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>()
  for (const o of l) for (const id of o.of) { const n = out.get(id) ?? [0, 0]; n[o.photo ? 0 : 1]++; out.set(id, n) }
  return out
}

const jpg = (n: string): string => (/\.jpe?g$/i.test(n) ? n : `${n.replace(/\.[a-z0-9]{1,5}$/i, '')}.jpg`)
/** As they may leave. `missing`: the names of the ones that are not in this browser, or that cannot be covered or cleaned: those do not go. */
export async function readyOf(l: readonly Outside[]): Promise<{ files: File[]; missing: string[] }> {
  const files: File[] = [], missing: string[] = [], used = new Set<string>(); if (!l.length) return { files, missing }
  const [{ leaver }, { kindOf, bytesOfUrl }, { picturesToGive }] = await Promise.all([import('../issues/leave'), import('../issues/bare-picture'), import('../issues/given')])
  const issues = l.flatMap((o) => o.issue ?? []), pictures = issues.length ? await picturesToGive(issues).catch((): Record<string, string> => ({})) : {}
  const by = new Map(await Promise.all([...new Set(l.flatMap((o) => (o.p ? [o.projectId] : [])))].map(async (projectId) => [projectId, await leaver([{ guid: '', projectId }])] as const)))
  const put = (b: BlobPart, name: string, type: string): void => {
    const cut = name.lastIndexOf('.') > 0 ? name.lastIndexOf('.') : name.length; let n = 1, as = name
    while (used.has(as.toLowerCase())) as = `${name.slice(0, cut)} (${++n})${name.slice(cut)}`
    used.add(as.toLowerCase()); files.push(new File([b], as, { type }))
  }
  for (const o of l) {
    try {
      if (o.issue) { const url = pictures[o.issue.site!.view!]; if (url) put(bytesOfUrl(url) as BlobPart, o.name, 'image/jpeg'); else missing.push(o.name); continue }
      const raw = o.photo ? null : await fileOf(o.p!.id, 'original')
      // What is not a picture goes as it is, and is not read whole to know it.
      if (raw && !kindOf(new Uint8Array(await raw.slice(0, 4096).arrayBuffer()))) { put(raw, o.name, o.p!.type || raw.type || 'application/octet-stream'); continue }
      const x = o.photo || raw ? await by.get(o.projectId)!.attached(o.p!) : null
      if (x) put(x.b as BlobPart, x.jpg ? jpg(o.name) : o.name, x.jpg ? 'image/jpeg' : o.p!.type || 'application/octet-stream'); else missing.push(o.name)
    } catch { missing.push(o.name) }
  }
  return { files, missing }
}
