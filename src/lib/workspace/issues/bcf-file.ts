// Reading and writing .bcfzip without touching the list that the BCF panel of the
// viewer keeps (opening a file there replaces that list). Each topic is kept as it
// came, and goes out like that with what changed here on top (../bcf).

import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { tagOf } from '../share/number'
import type { BcfTopic } from '../../../types'
import type { Came } from '../bcf/bring'
import type { Losses } from '../bcf/convert'
import type { Kept, Ver, Whole } from '../bcf/kept'
import { namedByNobody, namedIn } from '../bcf/named'
import { printsOf } from '../bcf/pictures'
import { rowsOf, saySent } from '../bcf/store'
import { saySentTogether } from '../bcf/last-sent'
import { isSiteOn } from '../../evidence/flag'
import { aroundNow, type Around } from './around'
import { givenPictures } from './given'
import { drawnOf, hasElements, type Drawn } from './on-screen'
import { toTopic, type Issue } from './model'
import { getPictures } from './store'

type Answer = { id: string } & ({ type: 'done'; topics: BcfTopic[]; version: string; kept: { kept: Kept[]; whole: Whole | null } | null; broken: string[] } | { type: 'error'; message: string })

export async function readBcf(file: File, timeoutMs = 60_000): Promise<Came> {
  const buffer = await file.arrayBuffer(), id = crypto.randomUUID()
  const worker = new Worker(new URL('../../../workers/bcf-kept.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), timeoutMs)
      worker.onerror = (e) => { clearTimeout(t); rej(new Error(e.message)) }
      worker.onmessage = (e: MessageEvent<Answer>) => {
        const m = e.data; if (m?.id !== id) return
        clearTimeout(t)
        if (m.type === 'error') { rej(new Error(m.message)); return }
        const kept = m.kept?.kept ?? [], whole = m.kept?.whole ?? null
        res({ name: file.name, version: kept[0]?.v ?? m.version, topics: m.topics, kept, whole, broken: m.broken, left: [...kept.flatMap((k) => k.left), ...(whole?.left ?? [])], nobody: whole ? namedByNobody(whole, namedIn(kept.map((k) => [{ p: 'markup.bcf', b: strToU8(k.markup) }, ...k.files]))) : [] })
      }
      worker.postMessage({ id, buffer }, [buffer])
    })
  } finally { worker.terminate() }
}

export interface Made { blob: Blob; /** What the version has no place for, and how many times. */ lost: Losses; version: Ver; /** Attached files that could not go. */ missing: string[]; /** Once it is given: what comes back is looked at against it. */ given: () => Promise<boolean> }
export interface Going { /** The version they all came in, or the one that more programs read. */ best: Ver; /** All of them came in 2.0, so they can go out in it. */ two: boolean; /** How many go out as they came. */ kept: number; lostIn: (v: Ver) => Promise<Losses>; /** How many issues go with a view that says where to look from, and how many that have elements go with no picture. */ views: (v: Ver) => Promise<{ cameras: number; bare: number }> }
/** With no view kept there is one that only chooses its elements: the picture is of it. */
const withDrawn = (t: BcfTopic, d: Drawn | undefined): BcfTopic => (d && t.viewpoints.length === 1 ? { ...t, viewpoints: [{ ...t.viewpoints[0], snapshotBase64: d.url }] } : t)
/** What is known before writing: nobody finds out afterwards what stayed out. */
export async function beforeWriting(issues: readonly Issue[]): Promise<Going> {
  const got = await rowsOf(issues.map((i) => i.guid)); let near: Promise<Map<string, Around>> | null = null; const around = (): Promise<Map<string, Around>> => (near ??= aroundNow(issues).catch(() => new Map<string, Around>()))
  const its = issues.flatMap((issue) => { const kept = got?.rows.get(issue.guid)?.kept; return kept ? [{ issue, kept }] : [] }), came = new Set(its.map((x) => x.kept.v)), only = its.length === issues.length && came.size === 1 ? [...came][0] : undefined
  return {
    best: only ?? '2.1', two: only === '2.0', kept: its.length,
    // Of the ones that came in this version nothing is left out, unless they are of several files, that are one now; of ours, only what 3.0 asks for and nobody knows.
    lostIn: async (v) => { const kept = new Map(its.map((x) => [x.issue.guid, x.kept])), many = new Set(its.map((x) => x.kept.whole)).size > 1, other = issues.filter((i) => (many || (kept.has(i.guid) ? kept.get(i.guid)!.v !== v : v === '3.0' && i.elements.length))); if (!other.length) return {}; const at = await around(); return (await import('../bcf/zip')).makeZip(other.map((issue) => { const k = kept.get(issue.guid); return { issue, topic: toTopic(issue), ...(k ? { kept: k, known: got?.rows.get(issue.guid)?.known } : {}), ...at.get(issue.guid) } }), got?.wholes ?? [], v).lost },
    views: async (v) => {
      const [at, drawn, pictures] = await Promise.all([around(), drawnOf(issues, true).catch(() => new Map<string, Drawn>()), getPictures(issues.flatMap((i) => i.viewpoints.map((w) => w.guid)))]), kept = new Map(its.map((x) => [x.issue.guid, x.kept])), only = (k: Kept): Kept => ({ ...k, files: k.files.filter((f) => /\.bcfv$/i.test(f.p)) }), { makeZip } = await import('../bcf/zip')
      // Written as it would be, without its pictures, and counted there.
      const z = unzipSync(makeZip(issues.map((issue) => { const k = kept.get(issue.guid); return { issue, topic: toTopic(issue), ...(k ? { kept: only(k), known: got?.rows.get(issue.guid)?.known } : {}), ...at.get(issue.guid) } }), [], v).zip, { filter: (f) => /\.bcfv$/i.test(f.name) })
      const cameras = new Set(Object.entries(z).flatMap(([p, b]) => (strFromU8(b).includes('CameraViewPoint') ? [p.slice(0, p.indexOf('/'))] : []))).size
      return { cameras, bare: issues.filter((i) => hasElements(i) && !i.viewpoints.some((w) => pictures[w.guid]) && !(drawn.has(i.guid) && !kept.has(i.guid))).length }
    },
  }
}
/** `papers`: with the files attached to them, or with none, also of the ones that came inside. Not said: what came goes as it came, and nothing of here is added. */
async function filesFor(issues: readonly Issue[], version?: Ver, papers?: boolean) {
  const [around, drawn, { pictures, dropped }, { makeFiles }, got, v] = await Promise.all([aroundNow(issues).catch(() => new Map<string, Around>()), drawnOf(issues).catch(() => new Map<string, Drawn>()), givenPictures(issues), import('../bcf/zip'), rowsOf(issues.map((i) => i.guid)), version ?? beforeWriting(issues).then((x) => x.best)])
  // A picture that is here and cannot be given has something covered in it: the one in the file it came with does not go either.
  const site = isSiteOn(), files = site ? await (await import('./papers')).papersToGive(issues, got?.rows ?? new Map(), got?.wholes ?? [], papers) : null, missing = files?.missing ?? []
  const going = issues.map((issue) => { const kept = files?.kept.get(issue.guid) ?? got?.rows.get(issue.guid)?.kept, its = files?.papers.get(issue.guid), near = around.get(issue.guid), view = issue.site?.view; const d = kept ? undefined : drawn.get(issue.guid), look = near?.look; return { issue, topic: withDrawn(toTopic(issue, pictures), d), ...(kept ? { kept, known: got?.rows.get(issue.guid)?.known } : {}), ...(its ? { papers: its } : {}), ...near, ...(d?.way && look ? { look: (ids: readonly string[]) => look(ids, d.way) } : {}), hidden: new Set([...(view && !pictures[view] ? [view] : []), ...dropped]) } })
  // A picture made here that cannot go has no name of its own: it is said by its issue.
  for (const { issue, kept } of going) if (issue.viewpoints.some((w) => dropped.includes(w.guid) && !kept?.base.viewpoints.some((x) => x.guid === w.guid))) missing.push(`${tagOf(issue)}${issue.title}`)
  return { going, sent: files, missing, v, ...makeFiles(going, files?.wholes ?? got?.wholes ?? [], v) }
}
export async function writeBcf(issues: readonly Issue[], version?: Ver, papers?: boolean): Promise<Made> {
  const { going, sent, missing, v, files, lost, at } = await filesFor(issues, version, papers), zip = zipSync(files, { level: 6 })
  return { blob: new Blob([zip as BlobPart], { type: 'application/octet-stream' }), lost, version: v, missing, given: async () => { saySentTogether(issues.map((i) => i.guid)); return saySent(going.map((g) => g.topic), at, sent?.sent, sent?.copies, await printsOf(going.map((g) => g.topic))) } }
}
/** How many files would go attached in it and what they weigh: it is made as it would go, and they are counted there. Any other way of counting says another number than the file. */
export async function papersInIt(issues: readonly Issue[], version: Ver): Promise<{ n: number; bytes: number }> {
  const { files } = await filesFor(issues, version, true); return (await import('../bcf/papers')).countPapers(files, version)
}
