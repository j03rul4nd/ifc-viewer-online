// @vitest-environment node
// A table that names the pieces as our screens show them, and the one we give to be filled in.
import { describe, expect, it } from 'vitest'
import { shortName } from '../../../components/workspace/sections/round/review/say'
import { propose } from '../tables/find'
import { readTable } from '../tables/read'
import type { Sheet } from '../tables/types'
import { isoOf } from './days'
import { fillBook, fillRows, nameToSay } from './fill'
import { dayColumns, floorColumn, indexOf, joinDays } from './table'
import type { BuildFile } from './types'

const T = (g: string, n: string, at: string, c = 'IFCFOOTING') => ({ id: 0, g: g.padEnd(22, '0'), c, n, tag: n.split(':')[2] ?? '', at, shape: true })
const f = { things: [T('1a', 'Bearing Footing:Bearing Footing - 900 x 300:173001', 'T/FDN'), T('1b', 'Bearing Footing:Bearing Footing - 900 x 300:173002', 'T/FDN'), T('1c', 'Bearing Footing:Bearing Footing - 900 x 300:173003', 'Level 1'), T('1d', 'M_Fixed:750x2200:146885', 'Level 1', 'IFCWINDOW'), T('1e', 'M_Single:750x2200:146886', 'Level 1', 'IFCDOOR'), T('1f', '', 'Level 1')], parts: new Int32Array() } as unknown as BuildFile
const sheet = (rows: string[][]): Sheet => ({ name: 's', rows, total: rows.length, wide: Math.max(...rows.map((r) => r.length)), unsaved: [] } as unknown as Sheet)
const read = (s: Sheet, screen = true) => { const ix = indexOf(f, screen ? shortName : undefined), p = propose(s, ix); if (!p.best) return null; const d = dayColumns(s, p.head, s.rows[0]); return joinDays(f, ix, s, { head: p.head, column: p.best.column, by: p.best.by }, d.start, d.end, 'dmy') }

describe('a table with the names of our screens', () => {
  it('the name without its number is of all the pieces that are called so, and says how many', () => {
    const s = sheet([['Qué', 'Día'], ['Zapatas', '01/11/2026'], ['Bearing Footing - 900 x 300', '02/11/2026']]), j = read(s)!
    expect(j.rows).toHaveLength(3); expect([j.of, j.found, j.missing]).toEqual([2, 1, [{ row: 2, key: 'Zapatas' }]]); expect(j.several.map((x) => [x.key, x.guids.length])).toEqual([['Bearing Footing - 900 x 300', 3]]); expect(read(s, false)).toBeNull()
  })
  it('the whole name is still only that piece', () => { const j = read(sheet([['Qué', 'Día'], [f.things[0].n, '02/11/2026']]))!; expect(j.rows.map((r) => r[0])).toEqual([f.things[0].g]); expect(j.several).toEqual([]) })
  it('with the floor beside it, only the ones of that floor; a floor that has none finds nothing', () => {
    const s = sheet([['Qué', 'Planta', 'Día'], ['Bearing Footing - 900 x 300', 'T/FDN', '02/11/2026'], ['Bearing Footing - 900 x 300', 'Level 1', '09/11/2026'], ['M_Fixed:750x2200', 'T/FDN', '10/11/2026']]), j = read(s)!
    expect(floorColumn(s, { head: 1, column: 0, by: 'name' }, indexOf(f, shortName))).toBe(1);
    expect(j.rows.map((r) => [r[0].slice(0, 2), isoOf(r[1]!)])).toEqual([['1a', '2026-11-02'], ['1b', '2026-11-02'], ['1c', '2026-11-09']]); expect([j.found, j.missing]).toEqual([2, [{ row: 4, key: 'M_Fixed:750x2200 · T/FDN' }]])
  })
  it('the table we give has each name with its floor and how many, and filled in, all its rows are found', () => {
    const l = fillRows(f, shortName); expect(l).toEqual({ nameless: 1, rows: [{ name: 'Bearing Footing - 900 x 300', floor: 'T/FDN', n: 2 }, { name: 'Bearing Footing - 900 x 300', floor: 'Level 1', n: 1 }, { name: 'M_Fixed:750x2200', floor: 'Level 1', n: 1 }, { name: 'M_Single:750x2200', floor: 'Level 1', n: 1 }] })
    expect(nameToSay(f, shortName)).toBe('Bearing Footing - 900 x 300')
    const s = readTable(fillBook(l.rows, ['Pieza', 'Planta', 'Piezas', 'Empieza', 'Acaba'], 'Fechas'), 'a.xlsx').sheets[0]; expect(s.rows[1].slice(0, 3)).toEqual(['Bearing Footing - 900 x 300', 'T/FDN', '2'])
    const j = read({ ...s, wide: 5, rows: s.rows.map((r, i) => (i ? [r[0], r[1], r[2], `0${i}/11/2026`, `1${i}/11/2026`] : r)) })!; expect([j.of, j.found, j.rows.length, j.missing]).toEqual([4, 4, 5, []]); expect(j.rows.map((r) => isoOf(r[1]!))).toEqual(['2026-11-01', '2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04'])
  })
})
