// @vitest-environment node
// The models themselves: the app opens them, the validator finds in them what
// they say, and the clash engine measures what was drawn. Where it does not, it
// is written down below as a known disagreement, with who is right.
import { beforeAll, describe, expect, it } from 'vitest'
import { lengthUnitScale } from '../../../ifc-far-coordinates'
import type { RoundItem } from '../../round/types'
import { cross } from '../../round-clash/cross'
import type { ClashRun } from '../../round-clash/types'
import { readFile, type ReadFile } from '../../round-clash/read'
import { isCutShort, readFacts } from '../../round/facts'
import { caseOf, cases, ifcOf, standing, type Case, type StepProblem } from './cases'
import { classOf, idOf, nameOf, type Model } from './ifc'
import { indexesOf, install, isThere, play } from './kit'

beforeAll(install, 60_000)

const bytesOf = (m: Model): Uint8Array => new Uint8Array(Buffer.from(ifcOf(m), 'latin1'))
let opened: Promise<import('web-ifc').IfcAPI> | null = null
async function read(m: Model): Promise<ReadFile> {
  const api = await (opened ??= (async () => { const { IfcAPI } = await import('web-ifc'), a = new IfcAPI(); await a.Init(); return a })())
  const bytes = bytesOf(m), id = api.OpenModel(bytes)
  try { return readFile(api, id, lengthUnitScale(bytes)) } finally { api.CloseModel(id) }
}
const ALL = cases(), names = ALL.map((c) => c.name)

describe('the truth, said twice', () => {
  it.each(names)('%s: what the boxes say is what was meant to be drawn', (name) => {
    const c = caseOf(name)
    for (const [id, states] of Object.entries(c.hand)) c.expected.steps.forEach((s, i) => {
      const mine = [...s.clashes, ...s.problems].filter((x) => x.id === id)
      expect([id, s.to, [...new Set(mine.map((x) => x.state))]]).toEqual([id, s.to, states[i] === '-' ? [] : [states[i]]])
      if (id !== 'group') expect([id, mine.length]).toEqual([id, states[i] === '-' ? 0 : 1])
    })
    // Nothing happens that no scene explains.
    if (Object.keys(c.hand).length) expect([...new Set(c.expected.steps.flatMap((s) => [...s.clashes, ...s.problems].map((x) => x.id)))].filter((id) => !(id in c.hand) && id !== 'group')).toEqual([])
  })
  it('the 50 and the 3', () => {
    const [one, two, three] = caseOf('cadena').expected.steps.map((s) => s.clashes.filter((x) => x.id === 'group'))
    expect([one.length, two.filter((x) => x.state === 'same').length, two.filter((x) => x.state === 'new').length, three.length, three.every((x) => x.state === 'same')]).toEqual([50, 50, 3, 53, true])
  })
  it('the measures, by hand', () => {
    const at = (c: string, id: string): Array<number | null> => caseOf(c).expected.steps.map((s) => s.clashes.find((x) => x.id === id)?.now ?? null)
    expect(at('cadena', 'worse')).toEqual([0.02, 0.09, 0.09, 0.09]); expect(at('cadena', 'better')).toEqual([0.09, 0.05, 0.05, 0.05]); expect(at('cadena', 'muchBetter')).toEqual([0.16, 0.05, 0.05, 0.05])
    expect(at('cadena', 'returns')).toEqual([0.04, null, null, 0.04]); expect(at('cadena', 'returnsWorse')).toEqual([0.03, null, null, 0.08])
    expect(at('poco-a-poco', 'creeps')).toEqual([0.02, 0.024, 0.028, 0.032, 0.036, 0.04])
    expect(caseOf('nada-y-todo').expected.steps.map((s) => [s.totals.clashes, s.totals.problems])).toEqual([[{}, {}], [{}, {}], [{}, { new: 900 }]])
  })
  it('the same case is always the same file, and each version is another one', () => {
    for (const c of ALL) { const files = c.models.map(ifcOf); expect(files).toEqual(caseOf(c.name).models.map(ifcOf)); expect(new Set(files).size).toBe(files.length); expect(Math.max(...files.map((f) => f.length))).toBeLessThan(1_000_000) }
  })
})

describe('the app opens them', () => {
  it.each(names)('%s: every element, by its GlobalId, its name and its class', async (name) => {
    for (const m of caseOf(name).models) {
      const bytes = bytesOf(m), facts = readFacts({ name: m.file, bytes, sha256: '' }), f = await read(m)
      expect([m.file, isCutShort(bytes), facts.schema?.slice(0, 6), facts.projectGid?.length]).toEqual([m.file, false, m.schema.slice(0, 6), 22])
      const want = (shape: boolean): string[] => m.els.filter((e) => (e.shape !== false) === shape).map((e) => `${idOf(m, e)} ${classOf(m, e)}`).sort()
      expect(f.elements.map((e) => `${e.g} ${e.c}`).sort()).toEqual(want(true)); expect(f.noShape.map((e) => `${e.g} ${e.c}`).sort()).toEqual(want(false))
      expect(f.elements.map((e) => e.n).sort()).toEqual(m.els.filter((e) => e.shape !== false).map((e) => nameOf(m, e) ?? '').sort())
    }
  })
})

/** What the engine finds in one version, next to what is drawn. */
async function measured(c: Case, version: number): Promise<{ found: ReturnType<typeof cross>; files: ReadFile[] }> {
  const files = await Promise.all(standing(c.models, version).map(read)), streams = standing(c.models, version).map((m) => m.d)
  return { files, found: cross(files.map((file, d) => ({ d, stream: streams[d], file }))) }
}
/** In these the building is not square with the axes of the file. */
const TURNED = [['edificio-girado', 4]] as const
const isTurned = (c: string, v: number): boolean => TURNED.some(([n, x]) => n === c && x === v)

describe('the clash engine measures what was drawn', () => {
  it.each(names)('%s: the same crossings, none more, within a millimetre', async (name) => {
    const c = caseOf(name)
    for (const s of c.expected.steps) {
      if (isTurned(name, s.to)) continue
      const { found } = await measured(c, s.to), there = s.clashes.filter(isThere), at = indexesOf({ clashes: found.clashes } as unknown as ClashRun, there, 'now')
      expect([name, s.to, found.clashes.length]).toEqual([name, s.to, there.length])
      for (const t of there) {
        const x = found.clashes[at.get(t)!]
        expect([name, s.to, t.id, !!x, x?.kind]).toEqual([name, s.to, t.id, true, t.kind])
        if (t.now !== null) expect(Math.abs(x.depth! - t.now), `${name} ${s.to} ${t.id}`).toBeLessThanOrEqual(0.001)
      }
      expect([found.byDesign, found.apart, found.moved]).toEqual([{}, name === 'nada-y-todo' ? found.apart : [], []])
    }
  }, 120_000)
})

describe('the validator finds what was put in', () => {
  const key = (x: Pick<RoundItem, 'rule' | 'state' | 'el' | 'count'> | StepProblem): string => ('el' in x ? `${x.rule} ${x.state} ${x.count ? `${x.count.before}-${x.count.after}` : x.el?.g ?? null}` : `${x.rule} ${x.state} ${x.count ? `${x.count.before}-${x.count.after}` : x.g}`)
  it.each(names)('%s: every problem of every version, and nothing else', async (name) => {
    await play(caseOf(name), (now) => {
      const got = now.rounds.flatMap((r) => r.round.items)
      expect([now.version, got.map(key).sort()]).toEqual([now.version, now.step.problems.map(key).sort()])
      for (const r of now.rounds) expect([r.model.file, r.round.model.failure]).toEqual([r.model.file, now.project.deliveries.findIndex((d) => d.stream === r.model.d) === now.project.deliveries.findIndex((d) => d.id === r.delivery.id) ? 'first' : null])
    })
  }, 240_000)
})

// ── Where the engine and the truth disagree ───────────────────────────────────
// The engine measures on the boxes of the elements along the axes of the FILE.
// In a building turned 30° those boxes are bigger than the elements: the duct
// that goes 6 cm into a column measures 30, the pipe 10 cm into a wall 20, and
// one that only grazes a column by 5 mm, under the tolerance, is a crossing of
// 20 cm. The truth is right: the building was turned whole. The day this test
// "fails" the engine measures well: take `.fails` away.
it.fails('edificio-girado, turned 30 degrees: the same five crossings, with the same depths', async () => {
  const c = caseOf('edificio-girado'), { found } = await measured(c, 4)
  expect(found.clashes.map((x) => x.depth)).toEqual([0.1, 0.08, 0.06, 0.05, 0.02])
}, 60_000)
it('edificio-girado, turned 30 degrees: none is missing', async () => {
  const c = caseOf('edificio-girado'), { found } = await measured(c, 4), there = c.expected.steps[3].clashes.filter(isThere)
  expect([...indexesOf({ clashes: found.clashes } as unknown as ClashRun, there, 'now').values()].every((i) => i >= 0)).toBe(true)
}, 60_000)
