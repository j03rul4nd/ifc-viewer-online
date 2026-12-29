// ─── What the last versions say of the elements of these issues ──────────────
// Reads what is kept on this device and works nothing out: the elements of each
// model, the start of its file (which program made it) and its problems. What
// is not here is simply not in the sheet.

import { readStepStart } from '../../ifc-authoring-tool'
import { localCdeStore } from '../cde/store'
import { askedAll } from '../issues/asked'
import { originStream, wordsOf, type Issue } from '../issues/model'
import { officialStreams } from '../projects/lines'
import { latestIn, type Project } from '../projects/model'
import { getFindings } from '../projects/store'
import { roundNow, runOf } from '../decide/open'
import { isOut, loosePairs } from '../round-clash/place'
import { endsOf, idsIn, joined, pairOf, streamsOf } from '../round-clash/pairs'
import { getRound, getSnapshot } from '../round/store'
import type { Round } from '../round/types'
import { asksOf } from './requirements'
import { elementsOf, namesLost, programOf, type Known, type KnownModel } from './known'

export { asksOf }

const START = 64 * 1024

export async function gather(p: Project, issues: readonly Issue[], round: Round | null): Promise<Known> {
  const mine = issues.filter((i) => i.projectId === p.id), models = new Map<string, KnownModel>(), all = officialStreams(p), want = new Map<string, Set<string>>()
  const add = (stream: string, ids: readonly string[]): void => { const s = want.get(stream) ?? new Set<string>(); want.set(stream, s); for (const g of ids) s.add(g) }
  for (const i of mine) {
    if (i.origin) add(originStream(i.origin, p), i.elements.map((e) => e.g))
    else if (i.clash) for (const s of streamsOf(i.clash.pairs)) add(s, idsIn(i.clash.pairs, s))
    // Written by hand: its elements can be of any model.
    else if (i.elements.length) for (const s of all) add(s, i.elements.map((e) => e.g))
  }
  for (const [stream, ids] of want) {
    const d = latestIn(p, stream)
    if (!d) continue
    const r = await roundNow(p, d.id, round?.id === d.id ? round : null), blob = d.fileId ? await localCdeStore.getBlob(d.fileId).catch(() => null) : null, start = blob ? await blob.slice(0, START).arrayBuffer().catch(() => null) : null
    for (const g of [...ids]) { const now = r?.renamed?.[g]; if (now) ids.add(now) }
    const snapshot = ids.size ? await getSnapshot(d.id) : null
    // The name was lost in the version the issue is from, that may not be this one.
    const from = [...new Set(mine.flatMap((i) => (i.origin?.rule === 'RULE_EMPTY_NAME' && originStream(i.origin, p) === stream ? [i.origin.deliveryId] : [])))].filter((id) => id !== d.id), rounds = (await Promise.all(from.map((id) => getRound(id).catch(() => null)))).concat(r).filter((x): x is Round => !!x)
    models.set(stream, { delivery: d, app: start ? programOf(readStepStart(start)) : null, els: snapshot ? elementsOf(snapshot, ids) : new Map(), round: r, findings: await getFindings(d.id).catch(() => null), names: namesLost(rounds, r?.renamed) })
  }
  return { models, asks: asksOf(p), asked: await askedAll(mine, new Map([[p.id, p]])), ...(await clashesNow(p, mine, models)) }
}

/** The title and the text of an issue keep the measure of the day it was made: this is the one of now. Nothing when the search of now is not here, or it no longer finds them. */
export async function clashesNow(p: Project, issues: readonly Issue[], models: ReadonlyMap<string, KnownModel> = new Map()): Promise<Required<Pick<Known, 'depths' | 'loose'>>> {
  interface Now { m: number; loose?: 'unsure' | 'out' }
  const depths = new Map<string, { m: number; label: string }>(), loose = new Map<string, 'unsure' | 'out'>(), runs = new Map<string, Promise<Map<string, Now>>>()
  // Only the search that crossed the versions of today says how deep they are today.
  const deep = async (id: string): Promise<Map<string, Now>> => {
    const run = await runOf(p, id).catch(() => null), by = new Map<string, Now>(), apart = new Set(run ? loosePairs(run).map((x) => x.join()) : [])
    if (run && !run.elsewhere && run.sides.every((s) => latestIn(p, s.stream)?.id === s.deliveryId)) for (const c of run.clashes) {
      const k = pairOf(run, c), [a, b] = [Math.min(c.a.d, c.b.d), Math.max(c.a.d, c.b.d)]
      by.set(k, { m: Math.max(by.get(k)?.m ?? 0, c.depth ?? 0), ...(apart.has(`${a},${b}`) ? { loose: isOut(run.seats?.[a]) || isOut(run.seats?.[b]) ? 'out' as const : 'unsure' as const } : {}) })
    }
    return by
  }
  for (const i of issues) {
    if (!i.clash || i.origin) continue
    const now = wordsOf(i, p), last = now.reduce<(typeof now)[number] | null>((a, d) => (a && a.at >= d.at ? a : d), null)
    if (!last) continue
    if (!runs.has(last.id)) runs.set(last.id, deep(last.id))
    const by = await runs.get(last.id)!, id = (e: { stream: string; g: string }): string => `${e.stream}|${models.get(e.stream)?.round?.renamed?.[e.g] ?? e.g}`
    const found = i.clash.pairs.flatMap((pair) => { const two = endsOf(pair); return by.get(pair) ?? (two && by.get(joined(id(two[0]), id(two[1])))) ?? [] }), m = Math.max(0, ...found.map((x) => x.m))
    if (m) depths.set(i.guid, { m, label: last.label })
    const how = found.find((x) => x.loose === 'out') ?? found.find((x) => x.loose); if (how) loose.set(i.guid, how.loose!)
  }
  return { depths, loose }
}
