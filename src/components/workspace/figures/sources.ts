// What the graphs read besides the work and the versions: the clashes, the photos,
// the documents, what is built and the plan. Each one only when it is asked about,
// or when the page that offers it is open.

import { useEffect, useMemo, useState } from 'react'
import { evidenceOf, onEvidence } from '../../../lib/evidence/store'
import { ANY_PLACE, placesOf, usePlacesTurn } from '../../../lib/evidence/rows'
import type { Proof } from '../../../lib/evidence/types'
import { buildKept } from '../../../lib/workspace/build/run'
import { saidOf, shownOf } from '../../../lib/workspace/build/said'
import type { Runs } from '../../../lib/workspace/figures/from/models'
import { marksOf } from '../../../lib/workspace/figures/from/of'
import type { Planned } from '../../../lib/workspace/figures/from/site'
import type { Rounds } from '../../../lib/workspace/figures/from/versions'
import type { Ask } from '../../../lib/workspace/figures/types'
import { newest } from '../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../lib/workspace/projects/model'
import { builtLines, builtOf, type BuiltOne } from '../../../lib/workspace/round-built/said'
import { clashRows, loadClashRun } from '../../../lib/workspace/round-clash/store'
import { getRound } from '../../../lib/workspace/round/store'

/** What has to be read for a question; '' is what is always there. */
export type Need = '' | 'rounds' | 'runs' | 'site' | 'built'
export const needOf = (q: Pick<Ask, 'of' | 'what'>): Need => (q.of === 'versions' ? (q.what === 'problems' || q.what === 'pieces' ? 'rounds' : '') : q.of === 'clashes' ? 'runs' : q.of === 'photos' || q.of === 'papers' ? 'site' : q.of === 'pieces' ? (q.what === 'volume' ? 'rounds' : 'built') : '')
type FullRounds = ReadonlyMap<string, Awaited<ReturnType<typeof getRound>> | null>
export interface Sources {
  rounds: FullRounds & Rounds; runs: Runs & ReadonlyMap<string, Awaited<ReturnType<typeof loadClashRun>>>
  photos: readonly Proof[]; papers: readonly Proof[]
  built: ReadonlyArray<{ project: string; ones: BuiltOne[] }>; plans: readonly Planned[]
  /** Versions that were ever searched for clashes. */
  crossed: ReadonlySet<string>
  /** All that the question needs was read. */
  read: (q: Ask) => boolean
  failed: boolean
}
const NO_MAP: ReadonlyMap<string, never> = new Map<string, never>(), NO_LIST: readonly never[] = []

/** `key` says what has to be read, and '' that nothing. What there was goes on being there while it is read again. */
function useRead<T>(key: string, turn: number, read: (l: string[]) => Promise<T>): { key: string; v: T } | null {
  const [got, set] = useState<{ key: string; v: T } | null>(null)
  useEffect(() => { if (!key) return; let on = true; void read(key.split('|')).then((v) => { if (on) set({ key, v }) }, () => undefined); return () => { on = false } }, [key, turn]) // eslint-disable-line react-hooks/exhaustive-deps
  return got && got.key === key ? got : null
}
const each = async <T,>(l: readonly string[], f: (id: string) => Promise<T | null>): Promise<ReadonlyMap<string, T | null>> => new Map(await Promise.all(l.map(async (id) => [id, await f(id).catch(() => null)] as const)))

/** `offer`: the page where they are chosen, that has to know which ones there are. */
export function useSources(asks: readonly Ask[], projects: readonly Project[], project: string, offer: boolean): Sources {
  const of = (n: Need): readonly Ask[] => asks.filter((q) => needOf(q) === n), lines = (n: Need): string => [...new Set(of(n).flatMap((q) => q.where.stream ?? []))].sort().join('|')
  const versions = (l: string): string => (l ? marksOf(projects).filter((m) => l.split('|').includes(m.stream)).map((m) => m.id).join('|') : ''), lr = lines('rounds'), lc = lines('runs'), ids = useMemo(() => versions(lr), [lr, projects]), runIds = useMemo(() => versions(lc), [lc, projects]) // eslint-disable-line react-hooks/exhaustive-deps
  const all = projects.map((p) => p.id), whose = (n: Need): string => { const l = of(n); return (l.some((q) => !q.where.project) || (offer && !project) ? all : [...new Set([...l.flatMap((q) => q.where.project ?? []), ...(offer && project ? [project] : [])])].filter((id) => all.includes(id))).sort().join('|') }
  const siteKey = of('site').length || offer ? whose('site') : '', builtKey = of('built').length || offer ? whose('built') : '', [turn, setTurn] = useState(0), said = usePlacesTurn(builtKey ? ANY_PLACE : '')
  useEffect(() => { if (!siteKey) return; const off = siteKey.split('|').map((id) => onEvidence(id, () => setTurn((n) => n + 1))); return () => off.forEach((f) => f()) }, [siteKey])

  const rounds = useRead(ids, 0, (l) => each(l, getRound)), runs = useRead(runIds, 0, (l) => each(l, loadClashRun)), site = useRead(siteKey, turn, (l) => Promise.all(l.map(evidenceOf)))
  const built = useRead(builtKey, said, async (l) => { const out: { ones: Array<{ project: string; ones: BuiltOne[] }>; plans: Planned[]; ok: boolean } = { ones: [], plans: [], ok: true }
    for (const id of l) {
      const { rows, ok } = await placesOf(id), p = projects.find((x) => x.id === id); if (!ok) out.ok = false; if (!p) continue
      const ones = [...builtOf(builtLines(rows)).of.values()]; if (ones.length) out.ones.push({ project: id, ones })
      // Only of the files that were already read for their days: a graph does not open an IFC.
      for (const d of newest(p)) { const f = await buildKept(d.sha256).catch(() => null), shown = f && shownOf(f, saidOf(rows, streamOf(d))); if (f && shown && shown !== 'ask') out.plans.push({ project: id, stream: streamOf(d), f, shown }) }
    }
    return out
  })
  const seen = useRead(offer ? 'all' : '', 0, clashRows)
  return useMemo((): Sources => {
    const photos = site ? site.v.flatMap((e) => e.proofs) : NO_LIST, papers = site ? site.v.flatMap((e) => e.papers) : NO_LIST
    return {
      rounds: rounds?.v ?? NO_MAP, runs: runs?.v ?? NO_MAP, photos, papers, built: built?.v.ones ?? NO_LIST, plans: built?.v.plans ?? NO_LIST, crossed: new Set(seen?.v ?? []),
      read: (q) => { const n = needOf(q); return n === 'rounds' ? !ids || !!rounds : n === 'runs' ? !runIds || !!runs : n === 'site' ? !siteKey || !!site : n === 'built' ? !builtKey || !!built : true },
      failed: !!site?.v.some((e) => !e.ok) || built?.v.ok === false,
    } as Sources
  }, [rounds, runs, site, built, seen, ids, runIds, siteKey, builtKey])
}
