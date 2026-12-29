// How the version that counts of each discipline is today: what its round says,
// what is left to decide, and whether clashes were looked for. Read one after
// another, because a round can be some megabytes, and only the figures stay.

import { useEffect, useRef, useState } from 'react'
import { useDecisionsChanged } from '../../../../lib/workspace/decide/log'
import { openReview, runOf } from '../../../../lib/workspace/decide/open'
import type { Checked, ReviewInput } from '../../../../lib/workspace/decide/review'
import { canOpen, isCleared, useRestored } from '../../../../lib/workspace/keep/state'
import { withFindings } from '../../../../lib/workspace/projects/store'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { upToDate } from '../../../../lib/workspace/round-clash/follow'
import type { ClashRun, ClashSide } from '../../../../lib/workspace/round-clash/types'
import { isOtherModel, isStale } from '../../../../lib/workspace/round/stale'
import type { RoundCounts } from '../../../../lib/workspace/round/types'
import { useAgainEnded } from './again'
import { leftToDecide, type Deepest, type Left, type Told } from './asks'
import type { Affected } from '../../../../lib/workspace/round-affected/types'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { ANY_PLACE, usePlacesTurn } from '../../../../lib/evidence/rows'
import { lostOnly } from './clash/affected'
import { useClashesFound } from './clash/session'
import { isOut, loosePairs, outWith } from '../../../../lib/workspace/round-clash/place'
import { useLines } from './session'
import { isFirst, newest } from './view'
import { newsOf, type NewsLine } from '../../../../lib/workspace/round-send/news'
import { marksOf, stepOf, type Marks3, type Step } from '../../../../lib/workspace/round/marks'
import { wsLocale } from '../../i18n'

export interface VersionRead {
  project: Project
  d: Delivery
  /**
   * - `first`: nothing before it. `ready`: compared with the one before.
   * - `stale`: compared with another one than the one it has before now.
   * - `other`: one of the two looks like another building.
   * - `none`: it was never compared in this browser, or it is the first one and has no review here.
   * - `lost`: it has no round, and its problems were here and are not any more.
   * - `unread`: this browser does not let us read it, so nothing is known.
   * Only in `first` and `ready` do its figures mean anything.
   */
  state: 'first' | 'ready' | 'stale' | 'other' | 'none' | 'lost' | 'unread'
  counts: RoundCounts | null
  /** Metres that the whole model has moved since the version before. */
  moved?: number
  /** What came, went or moved since the version before. */
  news?: NewsLine[]
  /** The same in three figures, each one the length of its list; and its problems against the ones of before. */
  marks?: Marks3; step?: Step
  left: Left[]
  /** The first of them, said and with their place: only for the page that asked. */
  told?: Told[]
  /** Of what is left, when it has clashes that were measured. */
  deepest?: Deepest
  /** Clashes of this version that were not in the one before. Absent: they were not compared, or of some nobody can tell. */
  fresh?: number
  /** What it took from the others without crossing them: nobody is asked about it, so it is said (./clash/affected). */
  lost?: { run: ClashRun; a: Affected }
  /** What was looked at to say so. Null when its figures mean nothing. */
  checked: Checked | null
  /** Issues a round speaks about: nobody else has to say them again. */
  said: string[]
  /** Of them, the ones that look fixed: not late, only to close. */
  fixed: string[]
}

export function readVersion(project: Project, d: Delivery, kept: ReviewInput | null | 'unread' | 'lost', say?: (i: ReviewInput) => Parameters<typeof leftToDecide>[1]): VersionRead {
  const base = { project, d, counts: null, left: [], checked: null, said: [], fixed: [] }
  if (kept === 'unread') return { ...base, state: 'unread' }
  if (kept === 'lost') return { ...base, state: 'lost' }
  // Also the first one: a copy without its review brings a version nobody has looked at in here, and that is not "nothing to decide".
  if (!kept) return { ...base, state: 'none' }
  const round = upToDate(kept.round, project, kept.elsewhere)
  if (isStale(project, round)) return { ...base, state: 'stale' }
  if (isOtherModel(round)) return { ...base, state: 'other' }
  const lost = isSiteOn() ? lostOnly(kept.clashes, d.id, project.id, kept.issues) : null
  const marks = isFirst(round) ? null : marksOf(round), step = isFirst(round) ? null : stepOf(round)
  return {
    ...(marks ? { marks } : {}), ...(step ? { step } : {}),
    ...(lost ? { lost: { run: kept.clashes!, a: lost } } : {}),
    ...base, state: isFirst(round) ? 'first' : 'ready', counts: round.counts, ...(!isFirst(round) && newsOf(round).length ? { news: newsOf(round) } : {}), ...(!isFirst(round) && round.model.originShift ? { moved: Math.hypot(...round.model.originShift) } : {}), ...leftToDecide(kept, say?.(kept)), ...(kept.trend?.fromId && !outWith(kept.clashes, kept.delivery.id) && kept.trend.now.every((x) => x.state !== 'unknown') ? { fresh: kept.trend.now.filter((x) => x.state === 'new').length } : {}),
    said: round.proposals.map((p) => p.guid), fixed: round.proposals.filter((p) => p.suggest === 'resolve' && !p.done).map((p) => p.guid),
  }
}

export interface ClashRead {
  /**
   * - `alone`: one discipline, nothing to cross. `never`: nobody has looked.
   * - `old`: looked for with versions that are not the last ones any more.
   * - `partial`: looked for, and something was not measured. `done`: all of it was.
   * - `unread`: this browser does not let us read it.
   */
  state: 'alone' | 'never' | 'old' | 'partial' | 'done' | 'unread'
  /** Between two models. */
  total: number
  /** Drawn twice inside one model: it is not between disciplines. Absent = none. */
  twins?: number
  /** Models that could not be measured, and why. */
  unseen?: ClashRun['notChecked']
  causes: number
  at: string
  /** It is not known if the models were in their place. */
  loose?: boolean
  /** One of them is known not to have been in its place: which ones, and what is wrong with each. It is said before any number, also when they are so far apart that they do not meet. */
  seats?: Pick<ClashRun, 'sides' | 'seats'>
  /** Not of their real size: they were not crossed with anything. */
  odd?: ClashSide[]
  /** And there are clashes with it, or none was found: neither is worth anything. */
  out?: boolean
  /** One of them has been put in another place since. */
  elsewhere?: boolean
  /** Whose page shows them: the version that has the most; the newest one when nobody has looked. */
  deliveryId: string
}

/** The last search among the versions that count today. A number only goes with the state that says what it is worth. */
export function readClashes(project: Project, runs: ReadonlyArray<ClashRun | null>): ClashRead {
  const now = newest(project), last = [...now].sort((a, b) => b.at.localeCompare(a.at))[0], none = { total: 0, causes: 0, at: '', deliveryId: last?.id ?? '' }
  if (now.length < 2) return { state: 'alone', ...none }
  // One with a version that was deleted counts clashes of something that is not there, and its button would lead nowhere.
  const here = new Set(project.deliveries.map((d) => d.id)), ran = runs.filter((r): r is ClashRun => !!r && r.sides.every((s) => here.has(s.deliveryId))).map((run) => ({ run, with: new Map([...run.sides, ...run.notChecked.map((x) => x.side)].map((s) => [s.stream, s.deliveryId])) })).filter((x) => x.with.size > 1)
    .map((x) => ({ ...x, now: !x.run.elsewhere && now.every((d) => x.with.get(streamOf(d)) === d.id) })).sort((a, b) => Number(b.now) - Number(a.now) || b.run.at.localeCompare(a.run.at))[0]
  if (!ran) return { state: 'never', ...none }
  const { run } = ran, loose = loosePairs(run).length > 0, seats = run.elsewhere ? run.today : run.seats, away = !!seats?.some(isOut), some = run.notChecked.length > 0 || !!run.apart?.length || !!run.cut || run.noShape > 0 || loose
  const twins = run.clashes.reduce((n, c) => n + Number(c.a.d === c.b.d), 0), unseen = run.notChecked.filter((x) => x.why !== 'units')
  const odd = run.notChecked.flatMap((x) => (x.why === 'units' ? [x.side] : []))
  return { ...(twins ? { twins } : {}), ...(unseen.length ? { unseen } : {}), ...(loose ? { loose } : {}), ...(odd.length ? { odd } : {}), ...(away ? { seats: { sides: run.sides, seats: seats! }, ...(!run.total || run.clashes.some((c) => c.a.d !== c.b.d && (isOut(seats![c.a.d]) || isOut(seats![c.b.d]))) ? { out: true } : {}) } : {}), ...(run.elsewhere ? { elsewhere: true } : {}), state: !ran.now ? 'old' : some ? 'partial' : 'done', total: run.total - twins, causes: run.causes.length, at: run.at, deliveryId: ran.now ? richest(run) : run.id }
}

/** Each page has the clashes of its own version: the one that asked for the search may have none of them. */
function richest(run: ClashRun): string {
  const n = run.sides.map((s, d) => ({ id: s.deliveryId, n: run.clashes.reduce((k, c) => k + Number(c.a.d === d || c.b.d === d), 0) })).sort((a, b) => b.n - a.n || Number(b.id === run.id) - Number(a.id === run.id))
  return n[0]?.id ?? run.id
}

export interface Reads { versions: VersionRead[]; clashes: ReadonlyMap<string, ClashRead>; /** Versions to read, of all the ones that count. */ left: number; total: number; /** When the last one was read. */ at?: Date; /** This browser was cleared: only the list of projects is left. */ cleared?: boolean }

/** Of the projects given, the newest first. `left` over 0: there is more to come, and it is said. */
export function useReads(projects: readonly Project[], /** Also what the first ones say, and where they are. */ told = false): Reads {
  const issues = useIssues(), decided = useDecisionsChanged(), ended = useLines().filter((l) => l.state === 'done').length + useAgainEnded() + useClashesFound(), back = useRestored()
  // A model put in another place changes what its clashes are worth, and no version has arrived.
  const placed = usePlacesTurn(isSiteOn() ? ANY_PLACE : '')
  const [reads, setReads] = useState<Reads>(() => ({ versions: [], clashes: new Map(), left: 1, total: 0 })), whole = useRef(false)
  useEffect(() => {
    if (!issues) return
    let live = true
    const all = [...projects].sort((a, b) => b.updated.localeCompare(a.updated)), total = all.reduce((n, p) => n + newest(p).length, 0)
    void (async () => {
      const versions: VersionRead[] = [], clashes = new Map<string, ClashRead>()
      const can = await canOpen('ifc-workspace-rounds'), lists = await withFindings(), cleared = await isCleared(all)
      const speak = told ? await import('./review/say').then((m) => (i: ReviewInput) => (x: Parameters<typeof m.sentenceOf>[0]) => m.sentenceOf(x, i, wsLocale())).catch(() => undefined) : undefined
      let shown = 0
      for (const p of all) {
        const mine = newest(p), runs: Array<ClashRun | null> = []
        for (const d of mine) {
          const o = can ? await openReview(p.id, d.id).catch(() => null) : null
          if (can && mine.length > 1) runs.push(await runOf(p, d.id).catch(() => null)) // The whole search: what a review has is only its own discipline.
          if (!live) return
          versions.push(readVersion(p, d, o?.ok ? o.input : o?.why === 'no-round' ? (lists && !lists.has(d.id) ? 'lost' : null) : 'unread', speak))
        }
        const found = readClashes(p, runs)
        clashes.set(p.id, can || found.state === 'alone' ? found : { ...found, state: 'unread' })
        // Not a jump for every project of thirty: what is there shows at once, and then every so often. Read again, what was there stays until all of it is.
        if (whole.current) continue
        if (shown === 0 || performance.now() - shown > 400) { shown = performance.now(); setReads({ versions: [...versions], clashes: new Map(clashes), left: total - versions.length, total }) }
      }
      if (live) { whole.current = true; setReads({ versions, clashes, left: 0, total, at: new Date(), cleared }) }
    })()
    return () => { live = false }
  }, [projects, issues, ended, decided, back, placed, told])
  return reads
}
