// The house where one wall moves 20 cm. Its truth (house/esperado.json) was worked
// out by hand from the coordinates, by somebody who had not seen this code.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { IfcAPI } from 'web-ifc'
import { beforeAll, describe, expect, it } from 'vitest'
import { metresPerUnit } from '../../ifc-length-unit'
import { readFile, type ReadFile } from '../round-clash/read'
import { measure, type Measured } from './affected'
import { fitsOlder } from './types'

interface Said { disciplina: string; guid: string; nombre: string; se_dice: string; con: string[]; separacion_m?: number; sigue_tocando?: string[] }
const at = (f: string): string => resolve(__dirname, 'house', f), truth = JSON.parse(readFileSync(at('esperado.json'), 'utf8')) as { v1_a_v2: Said[] }
const WORD: Record<string, string> = { 'hole>cross': 'ya-no-pasa-por-su-hueco', 'none>cross': 'ahora-lo-cruza', 'touch>cross': 'ahora-lo-cruza', 'touch>apart': 'se-ha-separado', 'touch>gone': 'ya-no-esta-lo-que-tenia' }
let v1: ReadFile, v2: ReadFile, shifted: ReadFile, S: ReadFile, P: ReadFile, m: Measured

beforeAll(async () => {
  const api = new IfcAPI()
  await api.Init()
  const open = (f: string): ReadFile => { const bytes = new Uint8Array(readFileSync(at(f))), unit = metresPerUnit(bytes), id = api.OpenModel(bytes); try { return readFile(api, id, unit) } finally { api.CloseModel(id) } }
  v1 = open('NAVE-IVO-ZZ-XX-M3-A-0001-P01.ifc'); v2 = open('NAVE-IVO-ZZ-XX-M3-A-0001-P02.ifc'); shifted = open('NAVE-IVO-ZZ-XX-M3-A-0001-P03-desplazado.ifc')
  S = open('NAVE-IVO-ZZ-XX-M3-S-0001-P01.ifc'); P = open('NAVE-IVO-ZZ-XX-M3-P-0001-P01.ifc')
  m = look(v1, v2)
}, 60_000)
const look = (old: ReadFile, now: ReadFile): Measured => measure({ d: 0, stream: 'A', old, now }, [{ d: 1, stream: 'S', file: S }, { d: 2, stream: 'P', file: P }])
const affected = truth.v1_a_v2.filter((x) => !['nada', 'igual', 'arreglado'].includes(x.se_dice))

describe('the house', () => {
  it('says of each element what the truth says, with which one, and nothing of the rest', () => {
    const line = (n: string, w: string, e: string): string => `${n} · ${w} · ${e}`
    expect(m.items.map((i) => line(i.x.n, WORD[`${i.had}>${i.has}`] ?? `${i.had}>${i.has}`, i.e.n)).sort()).toEqual(affected.flatMap((x) => x.con.map((e) => line(x.nombre, x.se_dice, e))).sort())
  })
  it('with its distance and what still holds it', () => {
    for (const x of affected.filter((a) => a.sigue_tocando)) {
      const i = m.items.find((y) => y.x.g === x.guid)!
      expect(i.still, x.nombre).toEqual(x.sigue_tocando)
      if (x.se_dice === 'se-ha-separado') expect(i.gap, x.nombre).toBeCloseTo(x.separacion_m!, 2)
    }
  })
  it('counts the solved ones, and the wall moved 20 cm', () => {
    expect(m.counts.reduce((n, c) => n + c.solved, 0)).toBe(truth.v1_a_v2.filter((x) => x.se_dice === 'arreglado').length)
    expect(m.items.filter((i) => i.had === 'hole').every((i) => i.moved === 0.2)).toBe(true)
  })
  it('the clue: the pipes seem to be of the version before only when the figures say it', () => {
    const solved = m.counts.find((c) => c.stream === 'P')!.solved, broke = m.items.filter((i) => i.x.d === 2 && i.has === 'cross').length
    expect(fitsOlder(m, [{ stream: 'A' }, { stream: 'S' }, { stream: 'P' }])).toEqual(broke >= 4 * solved ? [{ stream: 'P', broke, solved }] : [])
  })
  it('all of it 20 cm away: one sentence, and nothing changed besides', () => {
    const s = look(v2, shifted)
    expect(s.whole?.by).toEqual([0.2, 0, 0]); expect(s.items).toEqual([]); expect(s.changed).toBe(0)
  })
})
