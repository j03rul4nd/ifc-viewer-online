// ─── What a job has, before anything is made ─────────────────────────────────
// Read once from the stores of this browser: the records whole, and of the files
// only if they are here and how big they are. Not being able to read is not the
// same as having nothing: then there is no folder.

import { coversNow, type CoversOf } from '../../evidence/covered'
import { floorUnder, heightSaid, saidOf, whenOf } from '../../evidence/facts'
import { usedTexts } from '../../evidence/level-refs'
import { levelsOf, type LevelFile } from '../../evidence/levels'
import { placeUnder, zoneOf } from '../../evidence/rooms'
import { placesOf } from '../../evidence/rows'
import { spotsOf } from '../../evidence/spots'
import { evidenceOf, fileOf, mapOf, siteModelKept } from '../../evidence/store'
import type { Proof, SiteMap } from '../../evidence/types'
import { rowsOf, type Row as BcfRow } from '../bcf/store'
import { countedIn, isOpen, type Issue } from '../issues/model'
import { storedIssues } from '../issues/store'
import { isOption, lineOf, newest, official } from '../projects/lines'
import { checkKey, latestIn, streamOf, type Delivery, type Project } from '../projects/model'
import { keptFile, loadProjects } from '../projects/store'
import { keptRules } from '../round/store'
import { spoken } from '../threads/model'
import { laterOf, type Later } from './versions'

export const KINDS = ['models', 'photos', 'documents', 'issues', 'rules', 'plans'] as const
export type Kind = (typeof KINDS)[number]

export interface Model { d: Delivery; /** Null: it is not in this browser. */ size: number | null; last: boolean }
/** `from`: the best one that is here. */
export interface Paper { p: Proof; from: 'work' | 'thumb' | 'original' | null; size: number; floor: string; zone: string }
export interface Rules { key: string; name: string; xml: string | null; version: string; date: string; of: Delivery[] }
export interface Job {
  /** Issues that this folder keeps quiet: not even a photo of theirs names them (`jobFor`). */ quiet?: ReadonlySet<string>
  project: Project
  /** Without the options: what was tried and is not built is not handed over. */
  models: Model[]; photos: Paper[]; /** Videos and scans too. */ documents: Paper[]; plans: Paper[]; issues: Issue[]; rules: Rules[]
  /** The options that were not chosen, or not yet, each one by its last version. */
  options: Delivery[]
  /** Of each issue, the comments that nobody outside has: the ones written here that answer nobody. */
  talk: Map<string, Set<string>>
  /** The papers that have a newer version. */
  later: Later
  map: SiteMap | null
  covers: CoversOf
  /** Records of a newer version of the app: nobody knows what they say. */
  unread: number
}

const wide = <T, R>(l: readonly T[], f: (x: T) => Promise<R>, n = 16): Promise<R[]> => { const out: R[] = []; let i = 0; return Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length) { const k = i++; out[k] = await f(l[k]) } })).then(() => out) }
const byDay = (p: Proof): string => whenOf(p)?.value ?? '9999'
const sorted = <T extends { p: Proof }>(l: T[], of: (p: Proof) => string): T[] => l.sort((a, b) => (of(a.p) < of(b.p) ? -1 : of(a.p) > of(b.p) ? 1 : a.p.name < b.p.name ? -1 : a.p.name > b.p.name ? 1 : a.p.id < b.p.id ? -1 : 1))
const inside = (xml: string, tag: string): string => (new RegExp(`<(?:\\w+:)?${tag}>([^<]{1,80})</`).exec(xml)?.[1] ?? '').trim()

/** Its words as they are now, without what only closes or corrects. */
export const talkOf = (i: Issue, job: Pick<Job, 'talk'>, talk: boolean): Issue['comments'] => spoken(i.comments).filter((c) => talk || !job.talk.get(i.guid)?.has(c.guid))
/** What went out from here and came back in a file is still of the team: whoever got that file is not the client of this folder. The first moment that has it says whose it is. */
function saidFirstHere(r: BcfRow | undefined): Set<string> {
  const seen = new Set<string>(), mine = new Set<string>()
  for (const k of r?.known ?? []) for (const c of k.t.comments) if (!seen.has(c.guid)) { seen.add(c.guid); if (k.gave) mine.add(c.guid) }
  return mine
}
/** Who had something goes with their name, and never with their mail address: "Luis <luis@obra.es>" and "luis@obra.es" are Luis. */
export const nameOf = (who: string): string => { const s = who.replace(/\s*[<(][^<>()\s]+@[^<>()\s]+[>)]/g, '').trim(); return /^[^\s@]+@[^\s@]+$/.test(s || who.trim()) ? (s || who.trim()).split('@')[0].replace(/^[<(]/, '') : s }
/** An issue as it may leave: for whoever does not read the talk, it is not there. */
export function issueToGive(i: Issue, job: Pick<Job, 'talk'>, talk: boolean): Issue {
  const off = job.talk.get(i.guid), by = <T extends { by: string }>(x: T): T => ({ ...x, by: nameOf(x.by) })
  return {
    ...i, assignee: nameOf(i.assignee), author: nameOf(i.author), comments: i.comments.filter((c) => talk || !off?.has(c.guid)).map(by),
    events: i.events.map((e) => ({ ...by(e), ...(e.what === 'assignee' && e.to ? { to: nameOf(e.to) } : {}) })), ...(i.said ? { said: i.said.map(by) } : {}),
  }
}
export const talkIn = (job: Job): number => job.issues.reduce((n, i) => n + spoken(i.comments).filter((c) => job.talk.get(i.guid)?.has(c.guid)).length, 0)
/** The ones that ended and whose comments stay here: how it was solved may only be written in them. */
export const endedQuiet = (job: Job): number => job.issues.filter((i) => !isOpen(i) && spoken(i.comments).some((c) => job.talk.get(i.guid)?.has(c.guid))).length
/** The ones of an option that does not count: in none of the numbers of the folder and, if they go, apart. */
export const issuesOf = (job: Pick<Job, 'issues' | 'project'>): { ours: Issue[]; aside: Issue[] } => countedIn(job.issues, [job.project])
/** What the client may read of it. Of an option that nobody chose, nothing, unless somebody said that the options are told: "solved" in one of them is not solved in the job. */
export function jobFor(job: Job, options: boolean | undefined): Job {
  if (options) return job
  const { ours, aside } = issuesOf(job); return aside.length ? { ...job, issues: ours, quiet: new Set(aside.map((i) => i.guid)) } : job
}
export const notesIn = (job: Job): number => official(job.project).filter((d) => d.note?.trim()).length
export const placed = (job: Job): Paper[] => job.photos.filter((x) => x.p.read.place)

/** Chosen, its file is in the folder as the version it became. */
export const studied = (p: Project): Delivery[] => [...new Set(p.deliveries.map(streamOf))].flatMap((s) => (isOption(s) && lineOf(p, s)?.end?.what !== 'chosen' ? latestIn(p, s) ?? [] : []))

/** The versions of the folder that were an option: which one, by its line. Its file has another name than the version, and nothing else says it. */
export const chosenIn = (job: Pick<Job, 'project' | 'models'>): Array<{ d: Delivery; option: string }> => job.models.flatMap(({ d }) => { const l = job.project.lines?.find((x) => x.end?.what === 'chosen' && x.end.as === d.id && isOption(x.id)); return l ? [{ d, option: l.id }] : [] })

/** It throws when some store could not be read. */
export async function readJob(projectId: string): Promise<Job> {
  const project = loadProjects().find((p) => p.id === projectId); if (!project) throw new Error('no project')
  const [ev, rows, map, all, covers] = await Promise.all([evidenceOf(projectId), placesOf(projectId), mapOf(projectId), storedIssues(), coversNow(projectId)])
  if (!ev.ok || !rows.ok || !all) throw new Error('unread')
  const issues = all.filter((i) => i.projectId === projectId).sort((a, b) => a.n - b.n), came = await rowsOf(issues.map((i) => i.guid)); if (!came) throw new Error('unread')

  const now = newest(project), storeys: LevelFile[] = (await wide(now, async (d) => { const m = await siteModelKept(d.id).catch(() => null); return m ? [{ stream: streamOf(d), storeys: m.storeys }] : [] })).flat()
  const used = usedTexts([...ev.proofs, ...ev.papers], map), levels = levelsOf(projectId, rows.rows, storeys, used.all, used.live), called = new Map(levels.floors.map((f) => [f.key, f.name]))
  const keyOf = (text: string, level?: string): string => { const k = levels.resolve({ text, level }); return k === 'two' ? text : k }, floorName = (text: string, level?: string): string => { const k = keyOf(text, level); return called.get(k) ?? text }
  const only = storeys.length > 0 && storeys.length === now.length && levels.floors.length === 1 ? levels.floors[0].name : ''
  const zones = map?.zones ?? []
  const whereIs = (p: Proof): Pick<Paper, 'floor' | 'zone'> => {
    const z = heightSaid(p), s = saidOf(p, 'storey'), said = spotsOf(p).find((x) => x.to === 'zone'), drawn = said && zones.find((x) => x.id === said.id), at = saidOf(p, 'where')
    const floor = (z !== null && floorUnder(z, levels.floors)?.name) || (s?.value ? floorName(s.value, s.level) : drawn ? floorName(drawn.storey, drawn.level) : only)
    // Its point is in the metres of one version: with a zone of another one they may not be the same.
    const under = !said && at && floor ? placeUnder(zones.filter((x) => x.d === at.d && floorName(x.storey, x.level) === floor).map(zoneOf), at.value) : null
    return { floor, zone: said ? drawn?.name ?? said.name ?? '' : under?.name ?? '' }
  }
  const paper = async (p: Proof, order: readonly ('work' | 'thumb' | 'original')[]): Promise<Paper> => { for (const from of order) { const b = await fileOf(p.id, from); if (b) return { p, from, size: b.size, ...whereIs(p) } } return { p, from: null, size: 0, ...whereIs(p) } }

  const over = new Map((map?.over ?? []).map((o) => [o.proof, floorName(o.storey, o.level)])), sheets = ev.papers.filter((p) => over.has(p.id)), papers = [...ev.papers.filter((p) => !over.has(p.id)), ...ev.proofs.filter((p) => p.kind === 'video')]
  const [models, photos, documents, plans] = await Promise.all([
    wide(official(project), async (d): Promise<Model> => ({ d, size: (await keptFile(d.fileId))?.size ?? null, last: now.includes(d) }), 4),
    wide(ev.proofs.filter((p) => p.kind !== 'video'), (p) => paper(p, ['work', 'original', 'thumb'])),
    wide(papers, (p) => paper(p, ['original'])),
    wide(sheets, async (p) => ({ ...await paper(p, ['original']), floor: over.get(p.id)! })),
  ])

  const sets = new Map<string, Rules>()
  for (const d of official(project)) for (const c of [...(d.was ?? []), d]) {
    if (!c.checkKey.startsWith('ids:')) continue
    const r = sets.get(c.checkKey) ?? { key: c.checkKey, name: c.rules ?? '', xml: null, version: '', date: '', of: [] }
    r.name ||= c.rules ?? ''; if (!r.of.includes(d)) r.of.push(d); sets.set(c.checkKey, r)
  }
  const own = project.check; if (own.kind === 'ids' && !sets.has(checkKey(own))) sets.set(checkKey(own), { key: checkKey(own), name: own.name, xml: null, version: '', date: '', of: [] })
  for (const r of sets.values()) {
    const kept = own.kind === 'ids' && checkKey(own) === r.key ? own : await keptRules(r.key); if (!kept) continue
    r.xml = kept.xml; r.name ||= kept.name || inside(kept.xml, 'title'); r.version = inside(kept.xml, 'version'); r.date = inside(kept.xml, 'date')
  }
  return {
    project, models, options: studied(project), map, covers, issues, rules: [...sets.values()], unread: ev.unread, later: laterOf(ev.papers),
    photos: sorted(photos, byDay), documents: sorted(documents, (p) => p.addedAt), plans: sorted(plans, (p) => p.addedAt),
    talk: new Map(issues.map((i) => {
      const row = came.rows.get(i.guid), ours = saidFirstHere(row), outside = new Set(row?.kept?.base.comments.flatMap((c) => (ours.has(c.guid) ? [] : [c.guid]))), off = new Set(i.comments.filter((c) => !c.re && !outside.has(c.guid)).map((c) => c.guid))
      // What corrects or takes back something that did go out goes with it.
      for (const c of i.comments) if ((c.does === 'edit' || c.does === 'withdraw') && c.in && !off.has(c.in)) off.delete(c.guid)
      return [i.guid, off]
    })),
  }
}
