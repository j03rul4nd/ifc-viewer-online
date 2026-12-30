// The versions that there are of the plan of this job, with their names, and the
// job as each one of them says it. Only the ones that are chosen are worked out.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { joined, type Job } from '../../../../lib/workspace/build/join'
import { AS_FILES, countsIn, jobOf, plansIn, type Counts, type PlanOf } from '../../../../lib/workspace/build/plans'
import { buildOf, type Got } from '../../../../lib/workspace/build/run'
import { shownOf } from '../../../../lib/workspace/build/said'
import { fileOf } from '../../../../lib/workspace/round/prepare'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { shortDay } from './say'
import { isoDay } from '../../../../lib/workspace/build/days'
import { useB } from './strings'
import type { UseJob } from './useJob'
import { wayText } from './ways-text'

/** `now`: what is on the page. `sub`: who brought it, and when. */
export interface PlanLine { key: string; name: string; sub: string }
/** `none`: it says no days of these models. */
export type PlanJob = Job | 'reading' | 'none' | 'gone'
export const NOW = 'now'
export interface UsePlans { lines: PlanLine[]; jobFor: (key: string) => PlanJob; counts: Counts | null; /** What is on the page, by the name it will have when something else is. */ nowKey: string }

export function usePlans(project: Project, j: UseJob, job: Job, want: readonly string[]): UsePlans {
  const w = useB(), { t, lang } = w, { ones, rows, said } = j, several = rows.length > 1
  const streams = useMemo(() => ones.map((x) => x.stream), [ones]), kept = useMemo(() => (said ? plansIn(said, streams) : []), [said, streams])
  // An older version of a model of here, that may have come with other days.
  const older = useMemo(() => project.deliveries.filter((d) => d.fileId && streams.includes(streamOf(d)) && !ones.some((x) => x.delivery === d.id)).slice(-12).reverse(), [project.deliveries, streams, ones]), [got, setGot] = useState<ReadonlyMap<string, Got>>(new Map())
  const asked = want.filter((k) => k.startsWith('v:') && !got.has(k.slice(2))).join()
  useEffect(() => { let on = true; void (async () => { for (const k of asked.split(',').filter(Boolean)) { const d = older.find((x) => `v:${x.id}` === k); if (!d) continue; const g = await buildOf(d.sha256, () => fileOf(d)); if (!on) return; setGot((m) => new Map(m).set(d.id, g)) } })(); return () => { on = false } }, [asked]) // eslint-disable-line react-hooks/exhaustive-deps

  const lines = useMemo((): PlanLine[] => {
    const day = (at: string): string => { const d = isoDay(at); return d === null ? '' : shortDay(d, lang) }, model = (s: string): string => rows.find((r) => r.stream === s)?.name ?? '', name = (p: PlanOf): string => p.label || t('As the files say')
    // The last thing that was said is what is on the page, unless a schedule of a file is being looked through.
    const own = kept.slice(0, -1).map((p): PlanLine => ({ key: p.key, name: p.key === AS_FILES ? t('As the files say') : name(p), sub: p.key === AS_FILES ? '' : [p.by, day(p.at)].filter(Boolean).join(', ') })), last = kept[kept.length - 1]
    const ways = rows.flatMap((r) => { const s = r.shown; return s && s !== 'ask' && s.from === 'file' && r.ways.length > 1 ? r.ways.filter((x) => x.key !== s.way).map((x): PlanLine => ({ key: `w:${r.stream}|${x.key}`, name: wayText(w, x, r.ways), sub: several ? r.name : '' })) : [] })
    return [{ key: NOW, name: last?.key && last.key !== AS_FILES ? name(last) : t('As it is now'), sub: last && last.key !== AS_FILES ? [last.by, day(last.at)].filter(Boolean).join(', ') : '' }, ...own.reverse(), ...ways, ...older.map((d): PlanLine => ({ key: `v:${d.id}`, name: several ? `${model(streamOf(d))} ${d.label}` : d.label, sub: t('A version of before, brought on {{day}}', { day: day(d.at) }) }))]
  }, [kept, rows, older, several, t, lang, w])

  const jobFor = useCallback((key: string): PlanJob => {
    if (key === NOW) return job
    const swap = (stream: string, f: (x: (typeof ones)[number]) => (typeof ones)[number]): Job => joined(ones.map((x) => (x.stream === stream ? f(x) : x))), good = (k: Job): PlanJob => (k.shown ? k : 'none')
    if (key.startsWith('w:')) { const [stream, way] = key.slice(2).split('|'); return good(swap(stream, (x) => { const s = shownOf(x.f, { from: 'file', way }); return { ...x, shown: s === 'ask' ? null : s } })) }
    if (key.startsWith('v:')) {
      const d = older.find((x): x is Delivery => `v:${x.id}` === key), g = d && got.get(d.id); if (!d) return 'gone'; if (!g) return 'reading'; if (!g.ok) return 'gone'
      // With the days of its own file; a table that somebody brought holds for it too.
      return good(swap(streamOf(d), (x) => { const its = said ? kept[kept.length - 1]?.said.get(x.stream) ?? null : null, s = shownOf(g.f, its?.from === 'table' ? its : { from: 'file', way: x.shown?.way }); return { ...x, delivery: d.id, f: g.f, shown: s === 'ask' ? null : s } }))
    }
    const p = kept.find((x) => x.key === key); return p ? good(jobOf(p, ones)) : 'gone'
  }, [job, ones, older, got, kept, said])
  return { lines, jobFor, nowKey: kept[kept.length - 1]?.key ?? AS_FILES, counts: useMemo(() => (said ? countsIn(said) : null), [said]) }
}
