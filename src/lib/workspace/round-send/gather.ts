// ─── What the last versions say of the elements of these issues ──────────────
// Reads what is kept on this device and works nothing out: the elements of each
// model, the start of its file (which program made it) and its problems. What
// is not here is simply not in the sheet.

import { parseIds } from '../../ids/ids-parser'
import type { IdsFacet, IdsValue } from '../../ids/ids-types'
import { readStepStart } from '../../ifc-authoring-tool'
import { localCdeStore } from '../cde/store'
import { originStream, wordsOf, type Issue } from '../issues/model'
import { officialStreams } from '../projects/lines'
import { latestIn, type Project } from '../projects/model'
import { getFindings } from '../projects/store'
import { runOf } from '../decide/open'
import { endsOf, idsIn, joined, pairOf, streamsOf } from '../round-clash/pairs'
import { getRound, getSnapshot } from '../round/store'
import type { Round } from '../round/types'
import { elementsOf, namesLost, programOf, type Asked, type Known, type KnownModel } from './known'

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
    const r = round?.id === d.id ? round : await getRound(d.id), blob = d.fileId ? await localCdeStore.getBlob(d.fileId).catch(() => null) : null, start = blob ? await blob.slice(0, START).arrayBuffer().catch(() => null) : null
    for (const g of [...ids]) { const now = r?.renamed?.[g]; if (now) ids.add(now) }
    const snapshot = ids.size ? await getSnapshot(d.id) : null
    // The name was lost in the version the issue is from, that may not be this one.
    const from = [...new Set(mine.flatMap((i) => (i.origin?.rule === 'RULE_EMPTY_NAME' && originStream(i.origin, p) === stream ? [i.origin.deliveryId] : [])))].filter((id) => id !== d.id), rounds = (await Promise.all(from.map((id) => getRound(id).catch(() => null)))).concat(r).filter((x): x is Round => !!x)
    models.set(stream, { delivery: d, app: start ? programOf(readStepStart(start)) : null, els: snapshot ? elementsOf(snapshot, ids) : new Map(), round: r, findings: await getFindings(d.id).catch(() => null), names: namesLost(rounds, r?.renamed) })
  }
  return { models, asks: asksOf(p), depths: await depthsOf(p, mine, models) }
}

/** The title and the text of an issue keep the measure of the day it was made: this is the one of now. Nothing when the search of now is not here, or it no longer finds them. */
async function depthsOf(p: Project, issues: readonly Issue[], models: ReadonlyMap<string, KnownModel>): Promise<Map<string, { m: number; label: string }>> {
  const out = new Map<string, { m: number; label: string }>(), runs = new Map<string, Promise<Map<string, number>>>()
  // Only the search that crossed the versions of today says how deep they are today.
  const deep = async (id: string): Promise<Map<string, number>> => {
    const run = await runOf(p, id).catch(() => null), by = new Map<string, number>()
    if (run?.sides.every((s) => latestIn(p, s.stream)?.id === s.deliveryId)) for (const c of run.clashes) if (c.depth !== undefined) { const k = pairOf(run, c); by.set(k, Math.max(by.get(k) ?? 0, c.depth)) }
    return by
  }
  for (const i of issues) {
    if (!i.clash || i.origin) continue
    const now = wordsOf(i, p), last = now.reduce<(typeof now)[number] | null>((a, d) => (a && a.at >= d.at ? a : d), null)
    if (!last) continue
    if (!runs.has(last.id)) runs.set(last.id, deep(last.id))
    const by = await runs.get(last.id)!, id = (e: { stream: string; g: string }): string => `${e.stream}|${models.get(e.stream)?.round?.renamed?.[e.g] ?? e.g}`
    const m = i.clash.pairs.reduce((x, pair) => { const two = endsOf(pair); return Math.max(x, by.get(pair) ?? (two && by.get(joined(id(two[0]), id(two[1])))) ?? 0) }, 0)
    if (m) out.set(i.guid, { m, label: last.label })
  }
  return out
}

const exact = (v: IdsValue | undefined): string => (v && 'simpleValue' in v ? v.simpleValue : '')
function fieldOf(f: IdsFacet): string {
  if (f.kind === 'property') return [exact(f.propertySet), exact(f.baseName)].filter(Boolean).join('.')
  return f.kind === 'attribute' ? exact(f.name) : f.kind === 'classification' ? exact(f.system) : ''
}
/** The requirements of the project, by the name their problems carry. */
export function asksOf(p: Pick<Project, 'check'>): Map<string, Asked> {
  const out = new Map<string, Asked>()
  if (p.check.kind !== 'ids') return out
  try {
    for (const s of parseIds(p.check.xml).specifications) {
      const had = out.get(`ids:${s.name}`), need = s.requirements.filter((r) => r.cardinality === 'required').map((r) => fieldOf(r.facet)).filter(Boolean)
      // Two with one name cannot be told apart in the list of problems.
      out.set(`ids:${s.name}`, had ? { need: [...new Set([...had.need, ...need])], want: '' } : { need, want: (s.instructions || s.description || '').trim() })
    }
  } catch { /* the list goes without them */ }
  return out
}
