// @vitest-environment node
// Decisions against models whose truth is known. The cases (./truth/cases.ts)
// were drawn by somebody who had not read how decisions are worked out, and this
// test only uses what the contract promises (docs/VERSION_ROUND.md, batch 2).
// When it fails, one of the two is wrong: find out which before touching either.
import { beforeAll, describe, expect, it } from 'vitest'
import type { ClashRun } from '../round-clash/types'
import { trailOf } from '../round-clash/follow'
import { compareRuns } from '../round-clash/versions'
import { decide, decisionsOf, undoDecision } from './log'
import { contextFor, openReview, trendOf } from './open'
import { familyOf, printOfClash, printsOf, standings } from './print'
import { reviewOf } from './review'
import { caseOf, type After, type Because, type Decision as Told, type StepClash, type StepProblem } from './truth/cases'
import { indexesOf, install, isThere, play, wasThere, type Arrived } from './truth/kit'
import type { ClashTrend, Decision, Print, PrintDiff, ReviewItem, Standing } from './types'

beforeAll(install, 60_000)

const TODAY = '2026-12-24', NEAR = 0.0015
const near = (a: number | undefined, b: number): boolean => a !== undefined && Math.abs(a - b) <= NEAR

// ── As the screens call them ──────────────────────────────────────────────────

const trendAt = (now: Arrived): Promise<ClashTrend> => trendOf(now.project, now.run!)
/** What holds about some things of one version, all together as a list asks for it. */
async function stand(now: Arrived, things: readonly Thing[], log: readonly Decision[]): Promise<Standing[]> {
  const out = new Map<Thing, Standing>()
  for (const r of now.rounds) {
    const mine = things.filter((x) => x.at === r.delivery)
    if (!mine.length) continue
    const ctx = await contextFor(now.project, r.delivery, r.round, r.delivery === now.last ? now.run : null, [], TODAY)
    standings(mine.map((x) => x.print), log, ctx).forEach((s, i) => out.set(mine[i], s))
  }
  return things.map((x) => out.get(x)!)
}

/** One thing the truth speaks of, as it is in this version. */
interface Thing { id: string; print: Print; truth: StepClash | StepProblem; /** The version it is seen in. */ at: Arrived['last'] }
const aboutOf = (x: Thing): Told['about'] => ('rule' in x.truth ? 'problem' : 'clash')
function thingsOf(now: Arrived): Thing[] {
  const run = now.run, there = now.step.clashes.filter(isThere), at = run ? indexesOf(run, there, 'now') : new Map<StepClash, number>()
  return [
    ...there.map((truth): Thing => ({ id: truth.id, truth, at: now.last, print: printOfClash(run!, at.get(truth)!) })),
    ...now.step.problems.filter((p) => p.state === 'new' || p.state === 'same').map((truth): Thing => {
      for (const r of now.rounds) {
        const i = r.round.items.findIndex((x) => x.rule === truth.rule && x.state === truth.state && (truth.g === null ? !x.el : x.el?.g === truth.g))
        if (i >= 0) return { id: truth.id, truth, at: r.delivery, print: printsOf(r.round.items)[i] }
      }
      throw new Error(`the round does not have ${truth.id}`)
    }),
  ]
}
const accept = (now: Arrived, id: string, things: readonly Thing[]): Parameters<typeof decide>[0] => [{ projectId: now.project.id, stream: things[0].at.stream ?? '', deliveryId: things[0].at.id, label: things[0].at.label, by: 'Ana', what: 'accept', why: `Acordado en obra: ${id}`, prints: things.map((x) => x.print) }]

/** Plays the case, takes each decision in its version, and hands over what holds in every version after it. */
async function follow(name: string, look: (now: Arrived, before: Arrived | null, lines: ReadonlyMap<string, Decision[]>) => Promise<void> | void): Promise<void> {
  const c = caseOf(name), lines = new Map<string, Decision[]>()
  await play(c, async (now, before) => {
    await look(now, before, lines)
    const things = thingsOf(now)
    for (const d of c.expected.decisions.filter((x) => x.at === now.version)) {
      const mine = things.filter((x) => d.on.includes(x.id) && aboutOf(x) === d.about)
      expect([d.id, mine.length > 0]).toEqual([d.id, true])
      const saved = await decide(accept(now, d.id, mine))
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

/** One answer that is not the truth, and the scene it is about ('' = the whole version). */
interface Wrong { id: string; v: number; say: string }

async function wrongClashes(name: string): Promise<Wrong[]> {
  const wrong: Wrong[] = []
  await follow(name, async (now, before) => {
    const trend = await trendAt(now), truth = now.step.clashes, old = before?.run ? indexesOf(before.run, truth.filter(wasThere), 'before') : null, here = indexesOf(now.run!, truth.filter(isThere), 'now')
    expect(trend.now).toHaveLength(now.run!.clashes.length)
    if (!before) { expect(trend.fromId).toBeNull(); expect([trend.counts.new, trend.counts.resolved]).toEqual([0, 0]); return }
    expect(trend.fromId).toBe(before.run!.id)
    for (const t of truth) {
      const i = here.get(t), j = old?.get(t), is = i !== undefined ? trend.now[i] : trend.before.find((x) => x.i === j), no = (say: string): void => { wrong.push({ id: t.id, v: now.version, say: `${t.a.n} × ${t.b.n}: ${say}` }) }
      if (!is) { no(`it is ${t.state} and nothing is said`); continue }
      if (is.state !== t.state && !(t.orUnknown && is.state === 'unknown')) no(`it is ${t.state} and it says ${is.state}`)
      // Of one that is still there, the search before cannot say that it went.
      const left = i !== undefined ? trend.before.find((x) => x.i === j) : undefined
      if (left && left.state !== 'unknown') no(`it is still there and it also says ${left.state}`)
      if (is.state === 'unknown' && !is.why) no('unknown without a reason')
      if (t.why && !t.orUnknown && is.state === 'unknown' && is.why !== t.why) no(`the reason is ${t.why} and it says ${is.why}`)
      if (is.state === 'same' && 'deeper' in is && is.deeper !== undefined && t.now !== null && t.before !== null && !near(is.deeper, t.now - t.before)) no(`${(t.now - t.before).toFixed(3)} m deeper and it says ${is.deeper}`)
      if (is.state === 'same' && 'was' in is && is.was !== j) no('put next to another crossing')
    }
    // Every crossing of both searches has one answer, and the counts are of all of them.
    const all = [...trend.now, ...trend.before], count = (s: string): number => all.filter((x) => x.state === s).length
    for (const s of ['new', 'same', 'resolved', 'gone', 'unknown'] as const) if (trend.counts[s] !== count(s)) wrong.push({ id: '', v: now.version, say: `counts ${trend.counts[s]} ${s} and lists ${count(s)}` })
    // One that is not recognised is two answers: the one before and the one now.
    const twice = truth.filter((t) => t.orUnknown && isThere(t) && wasThere(t)).length
    if (all.length < truth.length || all.length > truth.length + twice) wrong.push({ id: '', v: now.version, say: `${truth.length} crossings to speak of, and it speaks of ${all.length}` })
  })
  return wrong
}

async function wrongDecisions(name: string): Promise<Wrong[]> {
  const told = new Map(caseOf(name).expected.decisions.map((d) => [d.id, d])), wrong: Wrong[] = []
  await follow(name, async (now, _before, lines) => {
    const things = thingsOf(now)
    for (const [id, log] of lines) {
      const d = told.get(id) as Told, after = d.after.find((a) => a.version === now.version) as After, mine = things.filter((x) => d.on.includes(x.id) && aboutOf(x) === d.about)
      const all = await stand(now, things, log), of = new Map(things.map((x, i) => [x, all[i]])), no = (say: string): void => { wrong.push({ id, v: now.version, say: `taken in v${d.at}: ${say}` }) }
      const is = mine.map((x) => of.get(x)!), many = (s: Standing['state']): number => is.filter((x) => x.state === s).length
      if (after.is === 'absent') { if (mine.length) no('the truth has it and should not') }
      else if (after.is === 'holds') {
        const n = after.n ?? mine.length, lost = is.filter((x) => x.state !== 'accepted')
        if (many('accepted') > n) no(`${n} were accepted and ${many('accepted')} are taken as accepted`)
        if (many('accepted') < n && !after.orUnknown) no(`${n - many('accepted')} of ${n} no longer hold, and nothing got worse: ${JSON.stringify(lost[0]?.diff ?? lost[0]?.state)}`)
        if (after.added !== undefined && mine.length - n !== after.added) no(`${mine.length - n} added`)
      } else for (const x of is) {
        if (x.state === 'accepted') no(`still accepted, and it is not the same: ${JSON.stringify(after.because)}`)
        else if (!(x.state === 'changed' && says(x.diff, after.because!)) && !(after.orUnknown && x.state === 'open')) no(`it comes back as ${x.state} ${JSON.stringify(x.diff)} and it is ${JSON.stringify(after.because)}`)
      }
      // Accepting one thing never accepts another.
      for (const x of things) if (!mine.includes(x) && of.get(x)!.state === 'accepted') no(`it also accepts ${x.id}, that nobody accepted`)
    }
  })
  return wrong
}
/** What a case still gets wrong, one by one, in tests of their own: so that they do not hide anything else. */
type Apart = Record<string, (w: Wrong) => boolean>
const APART: { clashes: Apart; decisions: Apart } = {
  clashes: { 'edificio-girado': (w) => w.v === 4, 'identificadores-repetidos': (w) => w.id === 'one' },
  decisions: { cadena: (w) => w.id === 'muchBetter', 'edificio-girado': (w) => w.v > 2, datos: (w) => ['wallChanged', 'doorLower', 'twins'].includes(w.id) },
}

describe('clashes between versions', () => {
  it.each(['cadena', 'identificadores-nuevos', 'edificio-girado', 'milimetros-y-metros', 'identificadores-repetidos', 'poco-a-poco'])('%s: each crossing turned into what it really is', async (name) => {
    expect((await wrongClashes(name)).filter((w) => !APART.clashes[name]?.(w))).toEqual([])
  }, 240_000)
  it('a column that crossed is deleted and another one has its GlobalId: nobody resolved it', async () => {
    expect((await wrongClashes('identificadores-repetidos')).filter(APART.clashes['identificadores-repetidos'])).toEqual([])
  }, 120_000)
  it('cadena: what was in v1, was corrected in v2 and crosses again in v4 is back, and not new; one of v3 had never been there', async () => {
    const said: Record<string, unknown[]> = {}
    await follow('cadena', async (now) => {
      const t = await trendAt(now), at = indexesOf(now.run!, now.step.clashes.filter(isThere), 'now')
      for (const [x, i] of at) if (['returns', 'returnsWorse', 'late'].includes(x.id)) (said[x.id] ??= []).push([now.version, t.now[i].state, t.now[i].back, t.against])
    })
    const v = (n: number): string => expect.stringMatching(new RegExp(`${n}$`)) as unknown as string
    for (const id of ['returns', 'returnsWorse']) expect(said[id]).toEqual([[1, 'unknown', undefined, undefined], [4, 'new', v(1), { label: v(3), all: true }]])
    expect(said.late[0]).toEqual([3, 'new', undefined, { label: v(2), all: true }])
  }, 240_000)
  it('the whole building turns 30 degrees: no crossing gets deeper, and none is new', async () => {
    expect((await wrongClashes('edificio-girado')).filter(APART.clashes['edificio-girado'])).toEqual([])
  }, 120_000)

  /** The two disciplines, and then a new version of the structure alone. */
  const structureAlone = async (name: string, look: (now: Arrived, before: Arrived, trails: Map<string, ReturnType<typeof trailOf>>) => Promise<void>): Promise<void> => {
    const c = caseOf(name), rounds = new Map<string, Arrived['rounds'][number]['round'][]>()
    let looked = false
    await play({ ...c, expected: { ...c.expected, steps: c.expected.steps.slice(0, 2) }, models: c.models.filter((m) => m.version === 1 || (m.version === 2 && m.d === 'S')) }, async (now, before) => {
      for (const r of now.rounds) rounds.set(r.model.d, [...(rounds.get(r.model.d) ?? []), r.round])
      if (before) { looked = true; await look(now, before, new Map([...rounds].map(([d, l]) => [d, trailOf(l, l[l.length - 1].id)]))) }
    })
    expect(looked).toBe(true)
  }
  it('the search before was asked from the other discipline: it is still the search before', async () => {
    await structureAlone('milimetros-y-metros', async (now, before) => {
      const t = await trendAt(now)
      expect([t.fromId, t.counts]).toEqual([before.run!.id, { new: 0, same: 5, resolved: 0, gone: 0, unknown: 0 }])
    })
  }, 120_000)
  it('while only one of the two has arrived, a building that moved whole has not resolved anything', async () => {
    await structureAlone('edificio-girado', async (now, before, trails) => {
      expect(compareRuns(before.run, now.run!, { seen: now.seen, seenBefore: before.seen, trails }).counts.resolved).toBe(0)
    })
  }, 120_000)
})

describe('what was accepted', () => {
  it.each(['cadena', 'identificadores-nuevos', 'edificio-girado', 'milimetros-y-metros', 'datos', 'identificadores-repetidos', 'poco-a-poco'])('%s: holds, comes back with its figures, or says that it does not recognise it', async (name) => {
    expect((await wrongDecisions(name)).filter((w) => !APART.decisions[name]?.(w))).toEqual([])
  }, 240_000)
  it('less deep is still accepted, also when it got better by more than 5 cm', async () => {
    expect((await wrongDecisions('cadena')).filter(APART.decisions.cadena)).toEqual([])
  }, 120_000)
  it('a wrong value that changes to another wrong value comes back: a name, and 2.10 to 1.95', async () => {
    expect((await wrongDecisions('datos')).filter((w) => w.id === 'wallChanged' || w.id === 'doorLower')).toEqual([])
  }, 120_000)
  it('and it says the two values whole', async () => {
    expect((await wrongDecisions('datos')).filter((w) => w.id === 'twins')).toEqual([])
  }, 120_000)
  it('the whole building turns: what was accepted holds', async () => {
    expect((await wrongDecisions('edificio-girado')).filter(APART.decisions['edificio-girado'])).toEqual([])
  }, 120_000)
  it('is kept, and can be taken back', async () => {
    await follow('milimetros-y-metros', async (now, _b, lines) => {
      if (now.version !== 2) return
      const [line] = lines.get('beam')!, kept = await decisionsOf(now.project.id), beam = thingsOf(now).filter((x) => x.id === 'beam')
      expect(kept.map((d) => d.id).sort()).toEqual([...lines.values()].flat().map((d) => d.id).sort())
      expect((await stand(now, beam, kept))[0]).toMatchObject({ state: 'accepted', by: { id: line.id, by: 'Ana', why: 'Acordado en obra: beam' } })
      expect(await undoDecision(line.id, 'Ana')).not.toBeNull()
      const after = await decisionsOf(now.project.id)
      expect(after).toHaveLength(kept.length + 1); expect((await stand(now, beam, after))[0].state).toBe('open')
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
  const review = async (now: Arrived): Promise<ReviewItem[]> => {
    const o = await openReview(now.project.id, now.last.id, TODAY)
    if (!o.ok) throw new Error(o.why)
    return reviewOf(o.input)
  }
  const keyOf = (p: Print): string => (p.k === 'clash' ? [p.a.g, p.b.g].sort().join('~') : `${p.rule}|${p.g ?? ''}`)

  it('cadena, with everything of v1 accepted: in v2 only what changed and what is new', async () => {
    let checked = false
    await follow('cadena', async (now) => {
      if (now.version !== 2) return
      checked = true
      const items = await review(now), open = items.filter((i) => !i.done && (i.group === 'back' || i.group === 'changed' || i.group === 'new'))
      const scenes = new Map(thingsOf(now).map((x) => [keyOf(x.print), x.id])), shown = open.flatMap((i) => i.prints.map((p) => scenes.get(keyOf(p)) ?? '?'))
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length)
      // muchBetter has a test of its own.
      expect(shown.filter((x) => x !== 'muchBetter').sort()).toEqual(['group', 'group', 'group', 'shapeless', 'slides', 'worse'])
      expect(open.filter((i) => i.group === 'changed').flatMap((i) => i.prints.map((p) => scenes.get(keyOf(p)))).filter((s) => s !== 'group' && s !== 'muchBetter').sort()).toEqual(['slides', 'worse'])
      // The pipe that lost its shape is asked about, or said, but never as solved.
      expect(items.filter((i) => i.group === 'close').flatMap((i) => i.prints)).toEqual([])
    })
    expect(checked).toBe(true)
  }, 120_000)
  it('nada-y-todo: nothing in v2; in v3, 900 problems in three decisions', async () => {
    const seen: number[][] = []
    await follow('nada-y-todo', async (now) => { seen.push((await review(now)).filter((i) => !i.done).map((i) => i.size).sort((a, b) => b - a)) })
    expect(seen).toEqual([[], [], [500, 250, 150]])
  }, 240_000)
})
