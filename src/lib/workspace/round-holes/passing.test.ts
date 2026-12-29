// The house with holes. Its truth (house/esperado.json) was worked out by hand from
// the coordinates, by somebody who had not seen this code.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { IfcAPI } from 'web-ifc'
import { beforeAll, describe, expect, it } from 'vitest'
import { metresPerUnit } from '../../ifc-length-unit'
import { placedFile } from '../round-clash/place'
import { readFile, type ReadFile } from '../round-clash/read'
import { passing } from './passing'
import type { RoundHoles } from './types'

interface Pair { case: number; element: { guid: string; name: string }; host: { model: string; guid: string; name: string }; passes: string; hole: { guid: string } | null; answer: string; tight_mm?: number; asked?: { guid: string; fits: boolean; short_mm?: number } }
interface Version { files: string[]; pairs: Pair[]; openings: Array<{ guid: string; name: string; service_hole_without_use: boolean }> }
const at = (f: string): string => resolve(__dirname, 'house', f), truth = JSON.parse(readFileSync(at('esperado.json'), 'utf8')) as { versions: Record<'P01' | 'P02', Version> }
const files = new Map<string, ReadFile>(), NAMES = ['HUECO-ARQ-P01.ifc', 'HUECO-ARQ-P02.ifc', 'HUECO-EST-P01.ifc', 'HUECO-INS-P01.ifc']
let run: Record<'P01' | 'P02', RoundHoles>
const look = (l: string[], how = (f: ReadFile): ReadFile => f): RoundHoles => passing(l.map((n, d) => ({ d, stream: String(d), file: how(files.get(n)!) })))
/** Only what the house says that passes: what touches is not listed, on purpose. */
const line = (x: string, h: string, says: string, way = ''): string => `${x} · ${h} · ${says} ${way}`
const wanted = (v: Version): string[] => v.pairs.filter((p) => p.passes !== 'only touches').map((p) => line(p.element.name, `${p.host.model} ${p.host.name}`, p.answer, { yes: '', 'ends inside': 'ends', 'runs along': 'along' }[p.passes])).sort()
const got = (r: RoundHoles): string[] => r.list.map((p) => line(p.x.n, `${['ARQ', 'EST', 'INS'][p.host.d]} ${p.host.n}`, p.says, p.way)).sort()

beforeAll(async () => {
  const api = new IfcAPI()
  await api.Init()
  for (const n of NAMES) { const bytes = new Uint8Array(readFileSync(at(n))), u = metresPerUnit(bytes), id = api.OpenModel(bytes); files.set(n, readFile(api, id, u, { voids: true })); api.CloseModel(id) }
  run = { P01: look(truth.versions.P01.files), P02: look(truth.versions.P02.files) }
}, 60_000)

describe('the house with holes', () => {
  for (const v of ['P01', 'P02'] as const) {
    it(`${v}: says of each one what the truth says, and nothing of the rest`, () => { expect(got(run[v])).toEqual(wanted(truth.versions[v])) })
    it(`${v}: with its hole and by how much it does not fit`, () => {
      for (const p of truth.versions[v].pairs) {
        const mine = run[v].list.find((x) => x.x.g === p.element.guid && x.host.g === p.host.guid)
        if (p.answer === 'made' || p.answer === 'tight') expect(mine?.by?.g, p.element.name).toBe(p.hole!.guid)
        if (p.answer === 'tight') expect(Math.abs(mine!.short! * 1000 - p.tight_mm!), p.element.name).toBeLessThan(5)
        if (p.answer === 'asked') { expect(mine?.by?.g).toBe(p.asked!.guid); if (p.asked!.fits) expect(mine).not.toHaveProperty('short'); else expect(Math.abs(mine!.short! * 1000 - p.asked!.short_mm!)).toBeLessThan(5) }
      }
    })
    it(`${v}: the holes nobody uses`, () => { expect(run[v].idle.map((h) => h.n).sort()).toEqual(truth.versions[v].openings.filter((o) => o.service_hole_without_use).map((o) => o.name).sort()) })
  }
  it('says the same with the building turned and far from zero', () => {
    const turned = look(truth.versions.P01.files, (f) => placedFile(structuredClone(f), { turnDeg: 33, pivot: [0, 0], dx: 431_200, dy: 4_581_000, dz: 12 } as never))
    expect(got(turned)).toEqual(got(run.P01)); expect(turned.idle.map((h) => h.g).sort()).toEqual(run.P01.idle.map((h) => h.g).sort())
    for (const p of run.P01.list) if (p.short) expect(Math.abs(turned.list.find((q) => q.x.g === p.x.g && q.host.g === p.host.g)!.short! - p.short), p.x.n).toBeLessThan(0.004)
  })
  it('a hole that is only in the shape of the wall counts, without a name, and the one of a door does not', () => {
    const bare = look(truth.versions.P01.files, ({ voids: _v, ...f }) => f), of = (n: string): RoundHoles['list'] => bare.list.filter((p) => p.x.n.startsWith(n))
    expect(of('Tubería 01 ')).toMatchObject([{ says: 'made' }]); expect(of('Tubería 01 ')[0]).not.toHaveProperty('by')
    expect(of('Tubería 05 ')).toMatchObject([{ says: 'none' }])
    // Without the opening there is no doorway with four sides, and nobody can say of it that it has its hole.
    expect(of('Tubería 11 ').filter((p) => p.says === 'made')).toEqual([])
    expect(bare.idle).toEqual([])
  })
  it('the same wall in two models: each says which one is the other', () => {
    const l = run.P01.list, a = l.find((p) => p.x.n.startsWith('Tubería 17 ') && p.host.d === 0)!, b = l[a.twin!]
    expect([a.says, b.says, b.host.d, l[b.twin!]]).toEqual(['made', 'none', 1, a])
    // Two layers side by side are not the same wall.
    expect(l.filter((p) => p.x.n.startsWith('Tubería 20 ')).some((p) => p.twin !== undefined)).toBe(false)
    // And the one with the hole says that the other has none; nobody else has a layer.
    const out = l.filter((p) => p.layer !== undefined); expect(out.map((p) => [p.x.n, p.host.n, l[p.layer!].host.n])).toEqual([['Tubería 20 · dos capas, hueco en una', 'Muro 20 · capa exterior, con hueco', 'Muro 20 · capa interior, sin hueco']])
  })
  it('a model without one hole for services is one sentence, and what matters goes first', () => {
    const no = look(truth.versions.P01.files, (f) => (f.voids ? { ...f, voids: { ...f.voids, list: f.voids.list.map((h) => ({ ...h, filled: true })) } } : f))
    expect(no.mute.map((m) => m.d)).toEqual([0]); expect(run.P01.mute).toEqual([])
    expect(run.P01.list[0].says).toBe('tight'); expect(run.P01.list.findIndex((p) => p.says === 'made')).toBeGreaterThan(run.P01.list.reduce((last, p, i) => (p.says === 'none' && !p.way ? i : last), -1))
  })
  it('without services nobody says that a hole is not used', () => { expect(look(['HUECO-ARQ-P01.ifc', 'HUECO-EST-P01.ifc']).idle).toEqual([]) })
  it('what asks for a hole is not a thing, and only when the holes are wanted', () => {
    expect(files.get('HUECO-INS-P01.ifc')!.elements.filter((e) => e.n.startsWith('Reserva'))).toEqual([]); expect(files.get('HUECO-INS-P01.ifc')!.noShape).toEqual([])
  })
})
