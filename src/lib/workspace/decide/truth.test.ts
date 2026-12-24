// @vitest-environment node
// Decisions against models whose truth is known. The cases (./truth/cases.ts)
// were drawn by somebody who had not read how decisions are worked out, and this
// test only uses what the contract promises (docs/VERSION_ROUND.md, batch 2).
// When it fails, one of the two is wrong: find out which before touching either.
import { beforeAll, describe, expect, it } from 'vitest'
import type { ClashRun } from '../round-clash/types'
import { compareRuns } from '../round-clash/versions'
import { decide, decisionsOf, undoDecision } from './log'
import { familyOf, printOf, printOfClash, standing } from './print'
import { reviewOf } from './review'
import { caseOf, type After, type Because, type Decision as Told, type StepClash, type StepProblem } from './truth/cases'
import { indexesOf, install, isThere, play, wasThere, type Arrived } from './truth/kit'
import { idOf } from './truth/ifc'
import type { ClashTrend, Decision, Print, PrintDiff, ReviewItem, Standing } from './types'

beforeAll(install, 60_000)

const TODAY = '2026-12-24', NEAR = 0.0015
const near = (a: number | undefined, b: number): boolean => a !== undefined && Math.abs(a - b) <= NEAR

// ── What the functions need, given in one place ───────────────────────────────

/** The id an element has now: what the rounds followed, or the same one while it is in the file. */
const renames = (now: Arrived) => (g: string, stream: string): string | null => {
  const chain = now.project.deliveries.filter((d) => d.stream === stream), last = roundsOf.get(chain[chain.length - 1]?.id ?? '')
  const next = last?.renamed?.[g] ?? g
  return idsIn(now, stream).has(next) ? next : null
}
const roundsOf = new Map<string, Arrived['rounds'][number]['round']>(), filesNow = new Map<string, ReadonlySet<string>>()
const idsIn = (now: Arrived, stream: string): ReadonlySet<string> => { const chain = now.project.deliveries.filter((d) => d.stream === stream); return filesNow.get(chain[chain.length - 1]?.id ?? '') ?? new Set() }
const standCtx = (now: Arrived, stream: string): Parameters<typeof standing>[2] => ({
  rename: renames(now), today: TODAY, deliveryId: now.last.id, stream,
  after: (id) => now.project.deliveries.findIndex((d) => d.id === id) < now.project.deliveries.findIndex((d) => d.id === now.last.id),
})
/** The contract does not say what else `compareRuns` gets: all that a search leaves behind is here. */
const trendCtx = (now: Arrived, before: Arrived | null): Parameters<typeof compareRuns>[2] => ({ ...standCtx(now, now.last.stream ?? ''), project: now.project, seen: now.seen, seenBefore: before?.seen ?? null }) as unknown as Parameters<typeof compareRuns>[2]
const trendOf = (now: Arrived, before: Arrived | null): ClashTrend => compareRuns(before?.run ?? null, now.run!, trendCtx(now, before))

/** One thing the truth speaks of, as it is in this version. */
interface Thing { id: string; print: Print; truth: StepClash | StepProblem }
const aboutOf = (x: Thing): Told['about'] => ('rule' in x.truth ? 'problem' : 'clash')
function thingsOf(now: Arrived): Thing[] {
  const run = now.run, there = now.step.clashes.filter(isThere), at = run ? indexesOf(run, there, 'now') : new Map<StepClash, number>()
  return [
    ...there.map((truth): Thing => ({ id: truth.id, truth, print: printOfClash(run!, at.get(truth)!) })),
    ...now.step.problems.filter((p) => p.state === 'new' || p.state === 'same').map((truth): Thing => {
      const item = now.rounds.flatMap((r) => r.round.items).find((i) => i.rule === truth.rule && (i.state === 'new' || i.state === 'same') && (truth.g === null ? !i.el : i.el?.g === truth.g))
      if (!item) throw new Error(`the round does not have ${truth.id}`)
      return { id: truth.id, truth, print: printOf(item) }
    }),
  ]
}
const accept = (now: Arrived, id: string, prints: Print[], stream: string): Parameters<typeof decide>[0] => [{ projectId: now.project.id, stream, deliveryId: now.last.id, label: now.last.label, at: new Date().toISOString(), by: 'Ana', what: 'accept', why: `Acordado en obra: ${id}`, prints }] as unknown as Parameters<typeof decide>[0]

/** Plays the case, takes each decision in its version, and hands over what holds in every version after it. */
async function follow(name: string, look: (now: Arrived, before: Arrived | null, lines: ReadonlyMap<string, Decision[]>) => Promise<void> | void): Promise<void> {
  const c = caseOf(name), lines = new Map<string, Decision[]>()
  roundsOf.clear(); filesNow.clear()
  await play(c, async (now, before) => {
    for (const r of now.rounds) { roundsOf.set(r.delivery.id, r.round); filesNow.set(r.delivery.id, new Set(r.model.els.map((e) => idOf(r.model, e)))) }
    await look(now, before, lines)
    const things = thingsOf(now)
    for (const d of c.expected.decisions.filter((x) => x.at === now.version)) {
      const prints = things.filter((x) => d.on.includes(x.id) && aboutOf(x) === d.about).map((x) => x.print)
      expect([d.id, prints.length > 0]).toEqual([d.id, true])
      const saved = await decide(accept(now, d.id, prints, now.last.stream ?? ''))
      expect(saved, `${d.id} was not saved`).not.toBeNull()
      lines.set(d.id, saved!)
    }
  })
}

const says = (d: PrintDiff | undefined, b: Because): boolean => {
  if (!d || d.what !== b.what) return false
  if (b.what === 'moved') return near((d as { by: number }).by, b.by)
  const { from, to } = d as { from: number | string; to: number | string }
  // The sentence can be longer, but both values have to be in it.
  if (b.what === 'value') return String(from).includes(b.from.replace(/0$/, '')) && String(to).includes(b.to.replace(/0$/, '')) && from !== to
  return b.what === 'more' ? from === b.from && to === b.to : near(from as number, b.from) && near(to as number, b.to)
}

const CLASHES = ['cadena', 'identificadores-nuevos', 'edificio-girado', 'milimetros-y-metros', 'identificadores-repetidos', 'poco-a-poco', 'nada-y-todo']
const DECISIONS = ['cadena', 'identificadores-nuevos', 'edificio-girado', 'milimetros-y-metros', 'datos', 'identificadores-repetidos', 'poco-a-poco']

describe('clashes between versions', () => {
  it.each(CLASHES)('%s: each crossing turned into what it really is', async (name) => {
    const wrong: string[] = []
    await follow(name, (now, before) => {
      if (!now.run) return
      const trend = trendOf(now, before), truth = now.step.clashes, old = before?.run ? indexesOf(before.run, truth.filter(wasThere), 'before') : null, here = indexesOf(now.run, truth.filter(isThere), 'now')
      expect(trend.now).toHaveLength(now.run.clashes.length)
      if (!before) { expect(trend.fromId).toBeNull(); expect([trend.counts.new, trend.counts.resolved]).toEqual([0, 0]); return }
      expect(trend.fromId).toBe(before.run!.id)
      for (const t of truth) {
        const i = here.get(t), j = old?.get(t), is = i !== undefined ? trend.now[i] : trend.before.find((x) => x.i === j), who = `v${before.version}→v${now.version} ${t.id} ${t.a.n} × ${t.b.n}`
        if (!is) { wrong.push(`${who}: it is ${t.state} and nothing is said`); continue }
        if (is.state !== t.state && !(t.orUnknown && is.state === 'unknown')) wrong.push(`${who}: it is ${t.state} and it says ${is.state}`)
        // Of one that is still there, the search before cannot say that it went.
        const left = i !== undefined ? trend.before.find((x) => x.i === j) : undefined
        if (left && left.state !== 'unknown') wrong.push(`${who}: it is still there and it also says ${left.state}`)
        if (is.state === 'unknown' && !is.why) wrong.push(`${who}: unknown without a reason`)
        if (t.why && is.state === 'unknown' && is.why !== t.why) wrong.push(`${who}: the reason is ${t.why} and it says ${is.why}`)
        if (is.state === 'same' && 'deeper' in is && is.deeper !== undefined && t.now !== null && t.before !== null && !near(is.deeper, t.now - t.before)) wrong.push(`${who}: ${t.now - t.before} m deeper and it says ${is.deeper}`)
        if (is.state === 'same' && 'was' in is && is.was !== j) wrong.push(`${who}: put next to another crossing`)
      }
      // Every crossing of both searches has one answer, and the counts are of all of them.
      const all = [...trend.now, ...trend.before], count = (s: string): number => all.filter((x) => x.state === s).length
      for (const s of ['new', 'same', 'resolved', 'gone', 'unknown'] as const) if (trend.counts[s] !== count(s)) wrong.push(`v${now.version}: counts ${trend.counts[s]} ${s} and lists ${count(s)}`)
      // One that is not recognised is two answers: the one before and the one now.
      const twice = truth.filter((t) => t.orUnknown && isThere(t) && wasThere(t)).length
      if (all.length < truth.length || all.length > truth.length + twice) wrong.push(`v${now.version}: ${truth.length} crossings to speak of, and it speaks of ${all.length}`)
    })
    expect(wrong).toEqual([])
  }, 240_000)

  it('while only one of the two has arrived, a building that moved whole has not resolved anything', async () => {
    const c = caseOf('edificio-girado'), alone = { ...c, expected: { ...c.expected, steps: c.expected.steps.slice(0, 2) }, models: c.models.filter((m) => m.version === 1 || (m.version === 2 && m.d === 'S')) }
    let checked = false
    await play(alone, (now, before) => {
      for (const r of now.rounds) { roundsOf.set(r.delivery.id, r.round); filesNow.set(r.delivery.id, new Set(r.model.els.map((e) => idOf(r.model, e)))) }
      if (before) { expect(trendOf(now, before).counts.resolved).toBe(0); checked = true }
    })
    expect(checked).toBe(true)
  }, 120_000)
})

describe('what was accepted', () => {
  it.each(DECISIONS)('%s: holds, comes back with its figures, or says that it does not recognise it', async (name) => {
    const told = new Map(caseOf(name).expected.decisions.map((d) => [d.id, d])), wrong: string[] = []
    await follow(name, (now, _before, lines) => {
      const things = thingsOf(now)
      for (const [id, log] of lines) {
        const d = told.get(id) as Told, after = d.after.find((a) => a.version === now.version) as After, mine = things.filter((x) => d.on.includes(x.id) && aboutOf(x) === d.about)
        const stand = (x: Thing): Standing => standing(x.print, log, standCtx(now, x.print.k === 'clash' ? x.print.a.s : now.last.stream ?? '')), who = `${id}, taken in v${d.at}, in v${now.version}`
        const is = mine.map(stand), many = (s: Standing['state']): number => is.filter((x) => x.state === s).length
        if (after.is === 'absent') { if (mine.length) wrong.push(`${who}: the truth has it and should not`) }
        else if (after.is === 'holds') {
          const n = after.n ?? mine.length, lost = is.filter((x) => x.state !== 'accepted')
          if (many('accepted') > n) wrong.push(`${who}: ${n} were accepted and ${many('accepted')} are taken as accepted`)
          if (many('accepted') < n && !(after.orUnknown && lost.every((x) => x.state !== 'later'))) wrong.push(`${who}: ${n - many('accepted')} of ${n} no longer hold, and nothing changed: ${JSON.stringify(lost[0]?.diff ?? lost[0]?.state)}`)
          if (after.added !== undefined && mine.length - n !== after.added) wrong.push(`${who}: ${mine.length - n} added`)
        } else {
          for (const x of is) {
            if (x.state === 'accepted') wrong.push(`${who}: still accepted, and it is not the same: ${JSON.stringify(after.because)}`)
            else if (!(x.state === 'changed' && says(x.diff, after.because!)) && !(after.orUnknown && x.state === 'open')) wrong.push(`${who}: it comes back as ${x.state} ${JSON.stringify(x.diff)} and it is ${JSON.stringify(after.because)}`)
          }
        }
        // Accepting one thing never accepts another.
        for (const x of things) if (!mine.includes(x)) { const s = stand(x).state; if (s === 'accepted') wrong.push(`${who}: it also accepts ${x.id}, that nobody accepted`) }
      }
    })
    expect(wrong).toEqual([])
  }, 240_000)

  it('is kept, and can be taken back', async () => {
    await follow('milimetros-y-metros', async (now, _b, lines) => {
      if (now.version !== 2) return
      const [line] = lines.get('beam')!, kept = await decisionsOf(now.project.id), beam = thingsOf(now).find((x) => x.id === 'beam')!, ctx = standCtx(now, 'M')
      expect(kept.map((d) => d.id).sort()).toEqual([...lines.values()].flat().map((d) => d.id).sort())
      expect(standing(beam.print, kept, ctx)).toMatchObject({ state: 'accepted', by: { id: line.id, by: 'Ana', why: 'Acordado en obra: beam' } })
      expect(await undoDecision(line.id, 'Ana')).not.toBeNull()
      const after = await decisionsOf(now.project.id)
      expect(after).toHaveLength(kept.length + 1); expect(standing(beam.print, after, ctx).state).toBe('open')
    })
  }, 120_000)

  it('the 3 new ones are of the family of the 50', async () => {
    const families: string[][] = []
    const of = (run: ClashRun): string[] => run.causes.filter((c) => c.classes.includes('IFCMEMBER')).map((c) => familyOf(c, run))
    await follow('cadena', (now) => { families.push(of(now.run!)) })
    expect(families.map((f) => f.length)).toEqual([1, 1, 1, 1]); expect(new Set(families.flat()).size).toBe(1)
  }, 120_000)
})

describe('what is left to decide', () => {
  const review = async (now: Arrived, before: Arrived | null): Promise<ReviewItem[]> => {
    const r = now.rounds[now.rounds.length - 1]
    return reviewOf({ project: now.project, delivery: r.delivery, round: r.round, clashes: now.run, trend: now.run ? trendOf(now, before) : null, issues: [], decisions: await decisionsOf(now.project.id), today: TODAY })
  }
  const keyOf = (p: Print): string => (p.k === 'clash' ? [p.a.g, p.b.g].sort().join('~') : `${p.rule}|${p.g ?? ''}`)

  it('cadena, with everything of v1 accepted: in v2 only what changed and what is new', async () => {
    let checked = false
    await follow('cadena', async (now, before) => {
      if (now.version !== 2) return
      checked = true
      const items = await review(now, before), open = items.filter((i) => !i.done && (i.group === 'back' || i.group === 'changed' || i.group === 'new'))
      const scenes = new Map(thingsOf(now).map((x) => [keyOf(x.print), x.id])), shown = open.flatMap((i) => i.prints.map((p) => scenes.get(keyOf(p)) ?? '?'))
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length)
      expect([...shown].sort()).toEqual(['group', 'group', 'group', 'slides', 'worse'])
      expect(open.filter((i) => i.group === 'changed').flatMap((i) => i.prints.map((p) => scenes.get(keyOf(p)))).filter((s) => s !== 'group').sort()).toEqual(['slides', 'worse'])
      // The pipe that lost its shape is asked about, or said, but never as solved.
      expect(items.filter((i) => i.group === 'close').flatMap((i) => i.prints)).toEqual([])
    })
    expect(checked).toBe(true)
  }, 120_000)
  it('nada-y-todo: nothing in v2; in v3, 900 problems in three decisions', async () => {
    const seen: number[][] = []
    await follow('nada-y-todo', async (now, before) => { seen.push((await review(now, before)).filter((i) => !i.done).map((i) => i.size).sort((a, b) => b - a)) })
    expect(seen).toEqual([[], [], [500, 250, 150]])
  }, 240_000)
})
