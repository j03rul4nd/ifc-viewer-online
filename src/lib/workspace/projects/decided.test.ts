import { describe, expect, it } from 'vitest'
import { mergeProjects } from './backup'
import { decidedApart, replacedBy, takenOf } from './decided'
import { backWith, endLine, isOption, lineOf, newest, openOptions, optionsOf, putLine, renamed, type Figures } from './lines'
import { addDelivery, createProject, latestIn, readProjects, removeDelivery, streamOf, type Delivery, type Project } from './model'

const T = (n: number): string => new Date(Date.UTC(2026, 11, 1, 10, n)).toISOString()
const add = (p: Project, stream: string, id: string, n: number, more: Partial<Delivery> = {}): Project => addDelivery([p], p.id, { id, fileName: `${id}.ifc`, size: 1, sha256: id, score: 90, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: 'k', stream, ...more }, null, T(n))[0][0]
const option = (p: Project, stream: string, id: string, n: number, name = ''): Project => add(putLine([p], p.id, { id: stream, at: T(n), from: 'v1', ...(name ? { name } : {}) })[0], stream, id, n)
/** As the window does it: the option becomes the next version, and the others go aside with it. */
const choose = (p: Project, stream: string, n: number, by: string, why = '', aside: readonly string[] = openOptions(p, 'S').filter((s) => s !== stream), figures?: Figures[]): Project => {
  const id = `${stream.slice(-1).toLowerCase()}@${n}${by}`, end = { at: T(n), by, ...(why ? { why } : {}) }
  return aside.reduce((l, s) => endLine(l, p.id, s, { what: 'kept', ...end }), endLine([add(p, 'S', id, n, { from: latestIn(p, stream)!.id, sha256: latestIn(p, stream)!.sha256 })], p.id, stream, { what: 'chosen', ...end, as: id, ...(figures ? { figures } : {}) }))[0]
}
const keep = (p: Project, streams: readonly string[], n: number, by: string, why = ''): Project => streams.reduce((l, s) => endLine(l, p.id, s, { what: 'kept', at: T(n), by, ...(why ? { why } : {}) }), [p])[0]
const undo = (p: Project, n: number, by: string): Project => { const d = latestIn(p, 'S')!; return removeDelivery(backWith([p], p.id, d.id, T(n), by), p.id, d.id)[0] }
const HOUSE = option(option(add({ ...createProject([], { name: 'Nave', client: '', discipline: '', check: { kind: 'profile', id: 'quality' }, minScore: null }, T(0))[1]!, id: 'nave' }, 'S', 'v1', 1), 'S~oB', 'b1', 2, 'muro grueso'), 'S~oC', 'c1', 3, 'cocina abierta')
const join = (...l: Project[]): Project => l.slice(1).reduce((m, p) => mergeProjects([m], [p])[0], l[0])
const chain = (p: Project): string[] => p.deliveries.filter((d) => streamOf(d) === 'S').map((d) => d.id)
/** What a person sees: the version that counts, and how each option is. */
const seen = (p: Project): { counts?: string; ends: Array<[string, string]> } => ({ counts: newest(p)[0]?.id, ends: optionsOf(p, 'S').map((s) => { const e = lineOf(p, s)?.end; return [s.slice(-1), e ? `${e.what} ${e.by}` : 'open'] }) })
/** Everything says the same thing. */
function sound(p: Project): void {
  const gone = new Set<string>()
  for (const l of p.lines ?? []) {
    for (const w of l.was ?? []) if (w.as) gone.add(w.as)
    expect((l.was ?? []).some((w) => w.at === l.end?.at && w.by === l.end?.by), 'stands and does not').toBe(false)
  }
  for (const l of p.lines ?? []) if (l.end?.as) gone.delete(l.end.as)
  for (const d of p.deliveries) if (!isOption(streamOf(d))) {
    expect(gone.has(d.id), `${d.label} counts, and its choice was taken back`).toBe(false)
    const of = d.from && p.deliveries.find((x) => x.id === d.from)
    if (of) expect(lineOf(p, streamOf(of))?.end, `${d.id} is a version whose option says something else`).toMatchObject({ what: 'chosen', as: d.id })
  }
}
const both = (a: Project, b: Project): Project => { const m = join(a, b); expect(join(b, a)).toEqual(m); sound(m); for (const x of [a, b, m]) { expect(join(m, x)).toEqual(m); expect(join(x, m)).toEqual(m) } return m }

describe('two copies that decided about one discipline', () => {
  const figures: Figures[] = [{ of: 'v1', label: 'v1', problems: 30, clashes: 4 }, { of: 'b1', label: 'B1', option: 'S~oB', only: 0, both: 30 }]
  const carla = choose(HOUSE, 'S~oB', 10, 'Carla', 'es la buena', ['S~oC'], figures), bruno = keep(HOUSE, ['S~oB'], 30, 'Bruno', 'aqui DESPUES: v1')
  it('chosen by one and put away later by the other: v1 counts, and the choice stays in the history, whole', () => {
    const m = both(carla, bruno)
    // By hand: Bruno's was the last. In his copy C was still being studied.
    expect(seen(m)).toEqual({ counts: 'v1', ends: [['B', 'kept Bruno'], ['C', 'open']] }); expect(chain(m)).toEqual(['v1'])
    expect(lineOf(m, 'S~oB')!.was).toMatchObject([{ what: 'chosen', at: T(10), by: 'Carla', why: 'es la buena', label: 'v2', figures, undone: T(30), over: { at: T(30), by: 'Bruno' } }])
    expect(lineOf(m, 'S~oC')!.was).toMatchObject([{ what: 'kept', by: 'Carla', over: { by: 'Bruno' } }])
  })
  it('the other order: put away first and chosen later. The version counts, and the one before keeps its reason', () => {
    const m = both(choose(HOUSE, 'S~oB', 40, 'Carla', 'es la buena'), bruno)
    expect(seen(m)).toEqual({ counts: 'b@40Carla', ends: [['B', 'chosen Carla'], ['C', 'kept Carla']] })
    expect(lineOf(m, 'S~oB')!.was).toMatchObject([{ what: 'kept', by: 'Bruno', why: 'aqui DESPUES: v1', over: { at: T(40), by: 'Carla' } }])
  })
  it('each chose another one: only the last is a version', () => {
    const m = both(carla, choose(HOUSE, 'S~oC', 20, 'Bruno', 'más luz'))
    expect(seen(m)).toEqual({ counts: 'c@20Bruno', ends: [['B', 'kept Bruno'], ['C', 'chosen Bruno']] }); expect(chain(m)).toEqual(['v1', 'c@20Bruno']); expect(latestIn(m, 'S')!.label).toBe('v2')
  })
  it('says both, once, to whoever joined them, from either side', () => {
    const m = both(carla, bruno)
    for (const here of [carla, bruno]) {
      const [x, ...rest] = decidedApart([here], [m]); expect(rest).toEqual([])
      expect(x).toMatchObject({ projectId: 'nave', stream: 'S', last: { at: T(30), by: 'Bruno' }, stands: { by: 'Bruno', aside: ['S~oB'], why: 'aqui DESPUES: v1' }, other: { by: 'Carla', option: 'S~oB', label: 'v2', aside: ['S~oC'], why: 'es la buena' } })
      expect(x.other.end.figures).toEqual(figures)
    }
    expect(decidedApart([m], [join(m, carla)])).toEqual([])
    expect(replacedBy(m, 'S', { at: T(30), by: 'Bruno' }).map((t) => t.by)).toEqual(['Carla'])
  })
  it('one after another is not two copies: nothing is replaced', () => {
    const then = choose(option(carla, 'S~oD', 'd1', 50), 'S~oD', 60, 'Ana'), m = both(carla, then)
    expect(m).toEqual(then); expect(decidedApart([carla], [m])).toEqual([])
  })
  it('chosen and undone: a copy of before does not bring the version again', () => {
    const back = undo(carla, 50, 'Marta'), m = both(carla, back)
    expect(seen(m)).toEqual({ counts: 'v1', ends: [['B', 'open'], ['C', 'open']] }); expect(lineOf(m, 'S~oB')!.was).toMatchObject([{ by: 'Carla', undoneBy: 'Marta' }]); expect(lineOf(m, 'S~oB')!.was![0].over).toBeUndefined()
  })
  it('one goes back and the other builds on it: the last one says', () => {
    const more = option(carla, 'S~oD', 'd1', 15), on = choose(more, 'S~oD', 40, 'Ana'), stays = both(undo(carla, 30, 'Marta'), on)
    expect(chain(stays)).toEqual(['v1', 'b@10Carla', 'd@40Ana']); expect(lineOf(stays, 'S~oB')!.end!.stood).toEqual([{ at: T(30), by: 'Marta' }])
    const goes = both(undo(carla, 50, 'Marta'), on); expect(chain(goes)).toEqual(['v1']); expect(lineOf(goes, 'S~oD')).toMatchObject({ was: [{ by: 'Ana', over: { at: T(50), by: 'Marta', undo: true } }] })
    // And after that, what was done there is known: undoing the one on top does not wake up the old copy.
    const m = undo(stays, 70, 'Ana'); expect(chain(both(m, undo(carla, 30, 'Marta')))).toEqual(['v1', 'b@10Carla'])
  })
  it('a version that came in the other copy is not lost with the choice it came after, and is not said to be compared', () => {
    const m = both(add(carla, 'S', 'v3', 12), bruno); expect(chain(m)).toEqual(['v1', 'v3']); expect(m.deliveries.find((d) => d.id === 'v3')!.recount).toBe(true)
  })
  it('a name changed in both: the last one stays, and the others are still written', () => {
    const name = (p: Project, name: string, n: number, by: string): Project => putLine([p], p.id, renamed(lineOf(p, 'S~oC')!, name, by, T(n)))[0]
    const m = both(name(HOUSE, 'patio', 30, 'Ana'), name(HOUSE, 'con isla', 20, 'Bruno'))
    expect(lineOf(m, 'S~oC')).toMatchObject({ name: 'patio', named: [{ name: 'con isla', was: 'cocina abierta', by: 'Bruno' }, { name: 'patio', was: 'cocina abierta', by: 'Ana' }] })
  })
  it('it is read as it was written', () => { const m = both(carla, bruno); expect(readProjects(JSON.parse(JSON.stringify({ v: 1, projects: [m] })))[0].lines).toEqual(m.lines) })
  it('two options with one letter: what was decided of the one that comes speaks of it by its letter here, and by its name', () => {
    const start = add({ ...HOUSE, lines: undefined, deliveries: [] }, 'S', 'v1', 1), a = option(start, 'S~oA', 'a-patio', 2, 'patio'), b = choose(option(start, 'S~oA', 'a-stairs', 3, 'stairs'), 'S~oA', 9, 'Ana', '', [], [{ of: 'v1', label: 'v1', problems: 3 }, { of: 'a-stairs', label: 'A1', option: 'S~oA', only: 1 }])
    const m = join(a, b), end = lineOf(m, 'S~oB')!.end!; sound(m)
    expect(end.there!.names).toMatchObject([{ id: 'S~oB', name: 'stairs', label: 'B1' }]); expect(end.figures![1]).toMatchObject({ label: 'B1', option: 'S~oB' })
  })
})

describe('whatever each one did, in any order', () => {
  // The same numbers every time: a test that fails can be looked at.
  const dice = (seed: number) => (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n) }
  const who = ['Ana', 'Bruno', 'Carla']
  /** Some things that somebody can do on a screen, one after another. */
  function live(p: Project, from: number, steps: number, roll: (n: number) => number, me: string, tick: () => number): Project {
    for (let i = 0; i < steps; i++) {
      const n = from + tick(), open = openOptions(p, 'S'), d = latestIn(p, 'S')!, was = p.lines?.some((l) => l.end?.as === d.id), away = optionsOf(p, 'S').filter((s) => lineOf(p, s)?.end?.what === 'kept')
      switch (roll(6)) {
        case 0: if (open.length) { const one = open[roll(open.length)]; p = choose(p, one, n, me, `por ${n}`, open.filter((s) => s !== one && roll(2))) } break
        case 1: if (open.length) p = keep(p, open.filter((_, k) => !k || roll(2)), n, me, `no ${n}`); break
        case 2: if (was) p = undo(p, n, me); break
        case 3: if (away.length) p = endLine([p], p.id, away[roll(away.length)], null, T(n), me)[0]; break
        case 4: p = add(p, 'S', `v-${n}${me}`, n); break
        default: if (open.length) p = putLine([p], p.id, renamed(lineOf(p, open[0])!, `name ${n}`, me, T(n)))[0]
      }
    }
    return p
  }
  it('A into B is B into A, twice changes nothing, and no decision is lost', () => {
    let conflicts = 0
    for (let seed = 1; seed <= 400; seed++) {
      const roll = dice(seed * 7919); let t = 0; const tick = (): number => (t += 1 + roll(3))
      const base = live(HOUSE, 10, roll(4), roll, 'Ana', tick), copies = who.slice(1).map((w) => live(base, 10, 1 + roll(4), roll, w, tick))
      // Not one after the other in time, but mixed: the second starts where the first did.
      const [a, b] = copies, all = (p: Project): string[] => takenOf(p, 'S').map((x) => `${x.at}|${x.by}|${x.why}`)
      const m = join(a, b); expect(join(b, a), `seed ${seed}`).toEqual(m); sound(m)
      for (const x of [a, b, m]) { expect(join(m, x), `seed ${seed}`).toEqual(m); expect(join(x, m), `seed ${seed}`).toEqual(m) }
      expect(new Set(all(m)), `seed ${seed}`).toEqual(new Set([...all(a), ...all(b)]))
      conflicts += decidedApart([a], [m]).length ? 1 : 0
    }
    expect(conflicts).toBeGreaterThan(50)
  })
  it('three people, in any order', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const roll = dice(seed * 104729); let t = 0; const tick = (): number => (t += 1 + roll(3)), copies = who.map((w) => live(HOUSE, 10, 1 + roll(2), roll, w, tick))
      const [a, b, c] = copies, want = join(a, b, c); sound(want)
      for (const l of [[a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) { const got = join(...l); expect(seen(got), `seed ${seed}`).toEqual(seen(want)); expect(chain(got), `seed ${seed}`).toEqual(chain(want)) }
    }
  })
})
