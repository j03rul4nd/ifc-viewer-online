// @vitest-environment node
// Two models that were together, and a new version of one of them somewhere
// else: the one to put back, and to write to, is the one that moved.
import { describe, expect, it } from 'vitest'
import type { Delivery, Project } from '../workspace/projects/model'
import { strayOf, type FitFile, type Placing } from './fit'
import type { Mark } from './fit-read'
import { placedFacts, type Position } from './positions'
import { inPlace, seatIn, seatsOf, settled, suspects, type Seated } from './seats'
import type { SiteModel } from './store'

const N: Placing = { dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] }, H = [0, 3.4, 6.6, 9.8], X = [0, 5.2, 10.9, 15.3, 21.7, 28.4], Y = [0, 6.1, 10.4, 17.8]
const mark = (k: string, x: number, y: number, z: number, l: number, w: number, h: number, a = 0): Mark => ({ k, x, y, z, l, w, h, a })
const posts = H.flatMap((z) => X.flatMap((x) => Y.map((y) => mark('column', x, y, z + 1.5, 0.4, 0.4, 3)))), walls = H.flatMap((z) => [...Y.map((y) => mark('wall', 14.2, y, z + 1.4, 28.4, 0.2, 2.8)), ...X.map((x) => mark('wall', x, 8.9, z + 1.4, 17.8, 0.2, 2.8, 90))])
const fileOf = (marks: Mark[]): FitFile => ({ v: 1, marks, box: [-0.2, -0.2, 0, 28.6, 18, 12.8], lost: [], elements: marks.length, turned: new Array<number>(90).fill(0), heights: H, said: { unitName: 'METRE', toMetres: 1, mapConversion: null, site: null, trueNorthDeg: null, grid: [] } })
const put = (f: FitFile, p: Partial<Placing>): FitFile => ({ ...f, ...placedFacts(f, { ...N, ...p }), heights: f.heights.map((z) => z + (p.dz ?? 0)) })
/** The architecture has more to be compared: on its own that made it the one the others are measured with. */
const ARC = fileOf([...posts, ...walls]), STR = fileOf(posts), MEP: FitFile = { ...fileOf([]), elements: 900 }
const model = (f: FitFile): SiteModel => ({ v: 1, storeys: f.heights.map((z) => ({ key: `${z}`, name: `${z}`, z, n: 1 })), plans: [], rooms: [], geo: null, fit: f }) as unknown as SiteModel
const d = (stream: string, i: number): Delivery => ({ id: `${stream}${i}`, stream, label: `v${i}`, at: `2026-12-0${i}`, fileName: `${stream}.ifc` }) as unknown as Delivery

/** The files of each discipline, one for each version, and what was said of their place. */
function seat(files: Record<string, FitFile[]>, said: Position[] = []): Seated & { say: Record<string, string> } {
  const project = { deliveries: Object.entries(files).flatMap(([s, l]) => l.map((_, i) => d(s, i + 1))) } as unknown as Project, last = Object.entries(files).map(([s, l]) => d(s, l.length))
  const facts = (id: string): SiteModel => model(files[id.slice(0, 1)][Number(id.slice(1)) - 1]), raw = new Map(last.map((x) => [x.id, facts(x.id)])), positions = new Map(said.map((p) => [p.stream, p])), kept = new Map(said.map((p) => [p.from, facts(p.from)]))
  const first = seatsOf(last, raw, positions, kept), before = suspects(project, first); for (const b of before.values()) kept.set(b.id, facts(b.id))
  const s = seatsOf(last, raw, positions, kept, true, before)
  return { ...s, say: Object.fromEntries(s.seats.map((x) => [x.d.id, x.fit!.with < 0 ? 'measure' : x.fit!.say])) }
}
const at = (s: Seated, id: string): Seated['seats'][number] => s.seats.find((x) => x.d.id === id)!

describe('one that is not of its real size', () => {
  const tiny = (f: FitFile): FitFile => ({ ...f, marks: f.marks.map((m) => ({ ...m, x: m.x / 1000, y: m.y / 1000, z: m.z / 1000, l: m.l / 1000, w: m.w / 1000, h: m.h / 1000 })), box: f.box!.map((v) => v / 1000) as FitFile['box'], heights: f.heights.map((z) => z / 1000) })
  it('is the one that is named, and not the ones it was compared with', () => {
    const s = seat({ A: [ARC], S: [STR], P: [tiny(STR)] }); expect(s.seats.map((x) => [x.d.id, seatIn(x, undefined).odd])).toEqual([['A1', undefined], ['S1', undefined], ['P1', 'P1']])
    // Also when it is the first, and when somebody had said that the version before was in its place.
    expect([...new Set(seat({ A: [tiny(ARC)], S: [STR] }).seats.flatMap((x) => seatIn(x, undefined).odd ?? []))]).toEqual(['A1'])
    const said = seat({ A: [ARC], S: [STR], P: [STR, tiny(STR)] }, [{ ...N, stream: 'P', from: 'P1', why: 'seen', by: 'Clara', at: '2026-12-01' } as unknown as Position]); expect([at(said, 'P2').fit!.say, seatIn(at(said, 'P2'), at(said, 'P2').position ?? undefined).odd]).toEqual(['units', 'P2'])
  })
})

describe('one of them moved whole since the version before', () => {
  it('is the one out of place, also when it is the biggest, and it is known since when', () => {
    const s = seat({ A: [ARC, put(ARC, { dz: 120.5 })], S: [STR] })
    expect(s.say).toEqual({ A2: 'height', S1: 'measure' }); expect(at(s, 'A2').fit!.move!.dz).toBeCloseTo(-120.5)
    expect(at(s, 'A2').strayed).toMatchObject({ since: { label: 'v1' }, back: { dz: -120.5 } }); expect(at(s, 'S1').strayed).toBeUndefined()
    // Also aside or turned, and with somebody else there of whom nothing is known.
    for (const p of [{ dx: 3 }, { turnDeg: 12 }, { dx: 900, dy: 40 }]) for (const more of [{}, { M: [MEP] }] as Array<Record<string, FitFile[]>>) { const x = seat({ A: [ARC, put(ARC, p)], S: [STR], ...more }); expect([p, x.say.S1, !!at(x, 'A2').strayed, !!at(x, 'A2').fit!.move]).toEqual([p, x.say.S1 === 'measure' ? 'measure' : 'unknown', true, true]) }
  })
  it('the smaller one, the same', () => { const s = seat({ A: [ARC], S: [STR, put(STR, { dz: -8 })] }); expect(s.say).toEqual({ A1: 'measure', S2: 'height' }); expect(at(s, 'S2').strayed).toBeTruthy() })
  it('both moved the same: they are together, and nobody is told', () => { const s = seat({ A: [ARC, put(ARC, { dz: 120.5 })], S: [STR, put(STR, { dz: 120.5 })] }); expect(s.say.S2).toBe('fits'); expect(s.seats.some((x) => x.strayed)).toBe(false) })
  it('both moved and not the same: that one moved does not say which', () => { const s = seat({ A: [ARC, put(ARC, { dz: 120.5 })], S: [STR, put(STR, { dz: 8 })] }); expect(s.seats.some((x) => x.strayed)).toBe(false) })
  it('they did not agree before either: that it moved says nothing of who is right', () => { const s = seat({ A: [ARC, put(ARC, { dz: 120.5 })], S: [put(STR, { dx: 60 })] }); expect(s.seats.some((x) => x.strayed)).toBe(false) })
  it('the other had been taken to where the wrong one was, and the new one comes right: it is not the new one', () => {
    const s = seat({ A: [put(ARC, { dz: 120.5 }), ARC], S: [STR] }, [{ ...N, stream: 'S', from: 'S1', why: 'x', dz: 120.5 }])
    expect(s.say).toEqual({ A2: 'measure', S1: 'height' }); expect(at(s, 'S1').fit!.move!.dz).toBeCloseTo(-120.5); expect(at(s, 'A2').strayed).toBeUndefined()
  })
  it('and what is left over is the correction: it is said of it, and nobody is written to', () => {
    // The structure was taken to a façade that came three metres off, and the good façade came after; the one of 121 m, and a turn, the same.
    for (const p of [{ dx: 3 }, { dz: 120.5 }, { turnDeg: 12 }]) {
      const s = seat({ A: [put(ARC, p), ARC], S: [STR] }, [{ ...N, ...p, stream: 'S', from: 'S1', why: 'columns' }]); expect([p, at(s, 'S1').spare, at(s, 'A2').spare, at(s, 'A2').strayed, settled(at(s, 'S1'))]).toEqual([p, true, undefined, undefined, false])
    }
    // Written by hand it is said too: the files agree without it.
    expect(at(seat({ A: [ARC], S: [STR] }, [{ ...N, dx: 3, stream: 'S', from: 'S1', why: 'by-hand' }]), 'S1').spare).toBe(true)
    // One that is good stays, and one that is good for nobody is not left over.
    expect(at(seat({ A: [put(ARC, { dx: 3 })], S: [STR] }, [{ ...N, dx: 3, stream: 'S', from: 'S1', why: 'columns' }]), 'S1').spare).toBeUndefined(); expect(at(seat({ A: [ARC], S: [put(STR, { dx: 9 })] }, [{ ...N, dx: 3, stream: 'S', from: 'S1', why: 'columns' }]), 'S1').spare).toBeUndefined()
  })
  it('moved by hand in the viewer: nobody has said that it goes there, until somebody does', () => {
    const moved = (why: string): Seated => seat({ A: [ARC], M: [MEP] }, [{ ...N, dx: 2, stream: 'M', from: 'M1', why }]), at_ = (why: string) => at(moved(why), 'M1')
    expect([at_('viewer').fit!.say, inPlace(at_('viewer')), inPlace(at_('seen')), inPlace(at_('by-hand'))]).toEqual(['unknown', false, true, true])
    // Where the files say that it fits, nobody has to say it.
    expect(inPlace(at(seat({ A: [ARC], S: [put(STR, { dx: -2 })] }, [{ ...N, dx: 2, stream: 'S', from: 'S1', why: 'viewer' }]), 'S1'))).toBe(true)
  })
  it('once it is put back it fits, and what it was is not said any more', () => {
    const s = seat({ A: [ARC, put(ARC, { dz: 120.5 })], S: [STR] }, [{ ...N, stream: 'A', from: 'A2', why: 'x', dz: -120.5 }]); expect(s.say).toEqual({ A2: 'fits', S1: 'measure' }); expect(at(s, 'A2').strayed).toBeUndefined()
  })
  it('somebody said it was in its place, and then the other one came moved: that word was not of this version', () => {
    const word = (at: string): Position => ({ ...N, stream: 'S', from: 'S1', why: 'seen', at }), files = { A: [put(ARC, { dx: 900 }), put(ARC, { dx: 900.5 })], S: [STR] }
    const s = seat(files, [word('2026-12-01T10:00:00.000Z')]), a = at(s, 'A2')
    expect(a.strayed).toMatchObject({ since: { label: 'v1' } }); expect(a.fit).toMatchObject({ say: 'moved', move: { dx: -0.5 }, proofs: [] }); expect(settled(a)).toBe(false); expect(settled(at(s, 'S1'))).toBe(true)
    // Said with that one already there, or when nothing moved, it holds.
    expect(at(seat(files, [word('2026-12-03T10:00:00.000Z')]), 'A2').strayed).toBeUndefined()
    expect(at(seat({ ...files, A: [files.A[0], files.A[0]] }, [word('2026-12-01T10:00:00.000Z')]), 'A2').strayed).toBeUndefined()
  })
  it('pipes that somebody saw in their place, and a version later that moved whole: how much, though nothing drawn says where they go', () => {
    const word: Position = { ...N, stream: 'M', from: 'M1', why: 'seen', at: '2026-12-01T10:00:00.000Z' }, s = seat({ A: [ARC], M: [MEP, MEP, put(MEP, { dx: 0.5 })] }, [word]), m = at(s, 'M3')
    expect(m.strayed).toMatchObject({ since: { label: 'v1' }, back: { dx: -0.5 } }); expect(m.fit).toMatchObject({ say: 'moved', move: { dx: -0.5 } }); expect(settled(m)).toBe(false)
    expect(at(seat({ A: [ARC], M: [MEP, MEP] }, [word]), 'M2').strayed).toBeUndefined()
  })
  describe('nothing drawn says it, and somebody had looked at all of them', () => {
    const OTHER: FitFile = { ...fileOf([]), elements: 300, box: [1, 1, 0, 20, 12, 9] }, E = { dx: 5 }, word = (stream: string, at = '2026-12-01T10:00:00.000Z', o: Partial<Position> = {}): Position => ({ ...N, stream, from: `${stream}1`, why: 'seen', at, ...o })
    const out = (s: Seated): string[] => s.seats.filter((x) => !inPlace(x) && x.fit?.move).map((x) => `${x.d.id} ${x.fit!.move!.dx.toFixed(1)} ${x.left ? 'left' : 'moved'} ${x.with?.id}`), both = [word('S'), word('P')]
    it('one moves whole: it is that one, and not the ones that somebody saw', () => {
      expect(out(seat({ A: [ARC], S: [OTHER], P: [MEP] }, both))).toEqual([])
      expect(out(seat({ A: [ARC, put(ARC, E)], S: [OTHER], P: [MEP] }, both)).map((x) => x.slice(0, 13))).toEqual(['A2 -5.0 moved'])
      // Also when a version that did not move came after it.
      expect(out(seat({ A: [ARC, put(ARC, E), put(ARC, E)], S: [OTHER], P: [MEP] }, both)).map((x) => x.slice(0, 13))).toEqual(['A3 -5.0 moved'])
      expect(out(seat({ A: [ARC], S: [OTHER, put(OTHER, E)], P: [MEP] }, both)).map((x) => x.slice(0, 13))).toEqual(['S2 -5.0 moved'])
    })
    it('then another one moves the same: the one that stayed is out, and nobody blames the ones that go together', () => {
      const s = seat({ A: [ARC, put(ARC, E)], S: [OTHER, OTHER, put(OTHER, E)], P: [MEP] }, both)
      expect(out(s)).toEqual(['P1 5.0 left A2']); expect(settled(at(s, 'S3'))).toBe(true); expect(at(s, 'P1').left!.by.map((x) => x.id)).toEqual(['A2', 'S3'])
    })
    it('once it is taken with them, or somebody looks again, all are in their place', () => {
      const files = { A: [ARC, put(ARC, E)], S: [OTHER, OTHER, put(OTHER, E)], P: [MEP] }
      for (const o of [E, {}]) expect(out(seat(files, [word('S'), word('P', '2026-12-05T10:00:00.000Z', o)]))).toEqual([])
      expect(out(seat({ A: [ARC, put(ARC, E)], S: [OTHER], P: [MEP] }, [word('S'), word('P', '2026-12-05T10:00:00.000Z')]))).toEqual([])
    })
    it('two that move each its own way: nobody is told that they go together', () => {
      const s = seat({ A: [ARC, put(ARC, E)], S: [OTHER, put(OTHER, { dx: -3 })], P: [MEP] }, both); expect(s.seats.some((x) => x.left)).toBe(false); expect(inPlace(at(s, 'S2'))).toBe(false)
    })
  })
  describe('two moved each its own way after somebody saw them', () => {
    const OTHER: FitFile = { ...fileOf([]), elements: 300, box: [1, 1, 0, 20, 12, 9] }, word = (stream: string, o: Partial<Position> = {}): Position => ({ ...N, stream, from: `${stream}1`, why: 'seen', at: '2026-12-01T10:00:00.000Z', ...o })
    const out = (s: Seated): string[] => s.seats.filter((x) => !inPlace(x)).map((x) => `${x.d.id} ${x.fit!.move!.dx.toFixed(1)}`)
    it('both are told, also the one that the others are compared with, and putting one back does not hide the other', () => {
      // Nobody can say anything of ARC on the page: it is the one that the others are compared with.
      const files = { A: [ARC, put(ARC, { dx: 5 })], S: [OTHER, put(OTHER, { dx: 3 })], P: [MEP] }, s = seat(files, [word('S'), word('P')]); expect(out(s)).toEqual(['A2 -5.0', 'S2 -3.0']); expect(at(s, 'S2').strayed!.seen).toBe('2026-12-01T10:00:00.000Z'); expect(at(s, 'A2').with).toBeTruthy()
      const back = word('S', { from: 'S2', dx: -3, at: '2026-12-09T10:00:00.000Z', seen: at(s, 'S2').strayed!.seen }); expect(out(seat(files, [back, word('P')]))).toEqual(['A2 -5.0'])
      const two = { A: files.A, S: files.S }; expect(out(seat(two, [word('S')]))).toEqual(['A2 -5.0', 'S2 -3.0']); expect(out(seat(two, [back]))).toEqual(['A2 -5.0'])
      expect(out(seat(files, [back, word('P'), word('A', { from: 'A2', dx: -5, at: '2026-12-09T10:00:00.000Z', seen: at(s, 'A2').strayed!.seen })]))).toEqual([])
    })
    it('in feet that say they are metres, or turned a quarter: it is said, and it is not in its place', () => {
      const small = (f: FitFile): FitFile => ({ ...f, box: f.box!.map((v) => v / 3.28084) as FitFile['box'] }), s = seat({ A: [ARC], M: [MEP, small(MEP)] }, [word('M')]), m = at(s, 'M2')
      expect(m.fit!.say).toBe('units'); expect(1 / m.odd!.times!).toBeCloseTo(3.28, 2); expect(m.odd!.since.id).toBe('M1'); expect(inPlace(m)).toBe(false); expect(seatIn(m, undefined).odd).toBe('M2')
      const t = at(seat({ A: [ARC], M: [MEP, put(MEP, { turnDeg: 90 })] }, [word('M')]), 'M2'); expect(t.fit!.say).toBe('turned'); expect(t.odd).toEqual({ since: expect.objectContaining({ id: 'M1' }) }); expect(inPlace(t)).toBe(false)
      expect(at(seat({ A: [ARC], M: [MEP, { ...MEP, box: [-0.2, -0.2, 0, 28.6, 25, 12.8] }] }, [word('M')]), 'M2').odd).toBeUndefined()
    })
  })
  it('said of a version that nobody can read any more: it is not said that the new one is written in another way', () => {
    const project = { deliveries: [d('A', 1), d('S', 1), d('S', 2)] } as unknown as Project, raw = new Map([['A1', model(ARC)], ['S2', model(put(STR, { dx: 3 }))]]), said = new Map([['S', { ...N, stream: 'S', from: 'S1', why: 'by-hand', dx: 7 } as Position]])
    const of = (kept: Map<string, SiteModel | null>): Seated['seats'][number] => at(seatsOf([d('A', 1), d('S', 2)], raw, said, kept, true, suspects(project, { seats: [] })), 'S2')
    expect([of(new Map([['S1', null]])).standing, of(new Map([['S1', null]])).blind]).toEqual(['ask', true])
    const known = of(new Map([['S1', model(put(STR, { dx: -7 }))]])); expect([known.standing, known.blind]).toEqual(['ask', undefined])
  })
  it('a version that only changed is not one that moved', () => { expect(strayOf(ARC, { ...ARC, marks: ARC.marks.slice(9) })).toBeNull(); expect(strayOf(MEP, { ...MEP, box: [-0.2, -0.2, 0, 28.6, 25, 12.8] })).toBeNull() })
  it('pipes have no walls to compare: the sides of what is built say it', () => { expect(strayOf(MEP, put(MEP, { dx: 3, dz: 120.5 }))).toMatchObject({ dx: -3, dy: 0, dz: -120.5, turnDeg: 0 }) })
})
