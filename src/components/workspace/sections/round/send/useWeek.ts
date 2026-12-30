// What there is to say of some days, read from what is kept: no model is opened.

import { useEffect, useMemo, useState } from 'react'
import { farPhotos } from '../../../../../lib/evidence/far'
import { roundNow } from '../../../../../lib/workspace/decide/open'
import { between, type Between } from '../../../../../lib/workspace/memory/between'
import { shotsOf } from '../../../../../lib/workspace/memory/shots'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { lastWord } from '../../../../../lib/workspace/issues/model'
import { builtThen, halfFloors } from '../../../../../lib/workspace/round-built/check'
import type { Round } from '../../../../../lib/workspace/round/types'
import { pairsOf, stillThere } from '../../../../../lib/workspace/round-send/left'
import { builtInWeek, lateNames, struckIn, wholeOf, type BuiltWeek, type Struck, type WeekIn } from '../../../../../lib/workspace/round-send/week'
import { localDayOf } from '../../../../../lib/site/local-date'
import { silentIn } from '../../../../../lib/workspace/work/silent'
import { counts, isOpen } from '../../../../../lib/workspace/work/work-all'
import { useAll } from '../../all-work/data'
import { useMemory } from '../../day/useMemory'
import { readNow } from './ProjectMinutes'

interface Kept { of: Between; built: BuiltWeek[]; struck: Struck[]; whole: number; late: string[] | null; half: ReadonlySet<string>; far: ReadonlySet<string>; rounds: ReadonlyMap<string, Round | null>; there: ReadonlySet<string> }
export interface WeekRead { w: WeekIn; /** Photos of those days that are not in it. */ rest: number; /** And the ones taken somewhere else. */ far: number; today: string; /** Something of the project could not be read. */ strange: number }

export function useWeek(project: Project, from: string, to: string): WeekRead | 'loading' | 'failed' {
  const { entries, name } = useAll({ project: project.id }), tasks = useMemo(() => entries.filter((e) => e.projectId === project.id && (e.kind === 'task' || e.kind === 'question') && e.ended && !('work' in e.of && silentIn(e.of.work).length) && localDayOf(e.ended) >= from && localDayOf(e.ended) <= to).sort((x, y) => (x.ended < y.ended ? 1 : -1)).map((e) => ({ key: e.key, title: e.title, who: e.who.map(name).filter(Boolean) })), [entries, name, project.id, from, to]), left = useMemo(() => entries.filter((e) => e.projectId === project.id && (e.kind === 'task' || e.kind === 'question') && isOpen(e) && counts(e)).length, [entries, project.id])
  const read = useMemory(project), m = read === 'loading' ? null : read.m, b = useMemo(() => m && between(m, from, to), [m, from, to]), [got, setGot] = useState<Kept | null>(null), [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!b || !m) return
    let live = true
    setFailed(false)
    void (async () => {
      const then = b.after.built?.lines.length ? await builtThen(project, b.after.built.lines, new Map(b.after.models.flatMap((x) => (x.d ? [[x.stream, x.d.id] as const] : [])))) : []
      const rounds = new Map<string, Round | null>(); for (const v of b.versions) rounds.set(v.d.id, await roundNow(project, v.d.id).catch(() => null))
      // What is still in the model is known only of today: of a week of before nobody says it.
      const now = to >= m.today ? await readNow(project, m.issues).catch(() => null) : null, crossed = pairsOf(now?.run)
      const there = new Set((now ? b.issues?.closed ?? [] : []).filter((i) => stillThere(i, project, crossed, now!.now.get(lastWord(i, project)?.id ?? ''))).map((i) => i.guid))
      const far = await farPhotos(project, m.proofs ?? [], m.map, m.rows ?? []).catch(() => new Set<string>())
      if (live) setGot({ of: b, far, built: builtInWeek(b.built, then, b.to), struck: struckIn(b.built, then, new Set(b.versions.map((v) => v.d.id))), whole: wholeOf(then.filter((x) => b.versions.some((v) => v.d.id === x.d?.id))), late: lateNames(b, then), half: halfFloors(then, m.floorOf), rounds, there })
    })().catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [project, b, m, to])
  return useMemo(() => {
    if (failed) return 'failed'
    if (read === 'loading' || !b || got?.of !== b) return 'loading'
    const whole = got.half.size ? { ...b, gaps: between({ ...read.m, half: got.half }, from, to).gaps } : b, { shots, rest, far } = shotsOf(read.m, b, got.far)
    return { w: { project, b: whole, rounds: got.rounds, built: got.built, struck: got.struck, whole: got.whole, late: got.late, shots, there: got.there, tasks, left }, rest, far, today: read.m.today, strange: read.strange }
  }, [project, read, b, got, from, to, failed, tasks, left])
}
