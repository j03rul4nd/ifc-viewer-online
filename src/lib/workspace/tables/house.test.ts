// @vitest-environment node
// With the real copy of a real file: the house of the wall. What has to be said was counted in its IFC by hand.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, expect, it } from 'vitest'
import type { ModelSnapshot } from '../../compare/types'
import { snapshotOf } from '../round/test-kit'
import { propose } from './find'
import { joinWith, rowsFor } from './join'
import { indexModels } from './model-index'
import { readTable } from './read'

const read = (n: string): Promise<ModelSnapshot> => snapshotOf(Uint8Array.from(readFileSync(join(process.cwd(), `src/lib/workspace/round-affected/house/NAVE-IVO-ZZ-XX-M3-${n}.ifc`))))
let a: ModelSnapshot, p: ModelSnapshot, s: ModelSnapshot
beforeAll(async () => { a = await read('A-0001-P01'); p = await read('P-0001-P01'); s = await read('S-0001-P01') })
const sheet = (t: string) => readTable(new TextEncoder().encode(t), 'x.csv').sheets[0]

it('a list of walls by their name, with its accents: 10 of the 11 walls, and one that is not there', () => {
  const ix = indexModels([{ d: 'a', elements: a.elements }, { d: 'p', elements: p.elements }, { d: 's', elements: s.elements }])
  // 11 walls, 2 slabs, 23 pipes, 10 columns and 6 beams.
  expect([...ix.count].sort()).toEqual([['IFCBEAM', 6], ['IFCCOLUMN', 10], ['IFCPIPESEGMENT', 23], ['IFCSLAB', 2], ['IFCWALL', 11]])
  const t = sheet(['Lista de muros', 'Muro;m²', ...['sur', 'norte', 'oeste', 'este', 'del pasillo', 'de la cocina', 'del trastero', 'del baño', 'del armario', 'del garaje', 'del dormitorio'].map((n, i) => `Muro ${n};${i + 10},5`), 'TOTAL;170,5'].join('\n')), f = propose(t, ix)
  expect(f).toMatchObject({ head: 2, best: { name: 'Muro', by: 'name', hit: 10 }, tie: null, little: false })
  const j = joinWith(t, { head: 2, column: 0, by: 'name' }, ix); expect(j).toMatchObject({ rows: 11, matched: 10, missing: [{ row: 12, key: 'Muro del garaje' }], without: { n: 1, of: 11, rest: 41 } })
  const wall = a.elements.find((e) => e.name === 'Muro del baño')!; expect(rowsFor(j, { by: 'name' }, ix, wall.globalId!)).toEqual({ rows: [9], shared: 0 })
})
it('by storey, an element has the rows of the one it is on', () => {
  const ix = indexModels([{ d: 'a', elements: a.elements }]), t = sheet('Nivel;Uso\nPlanta baja;Vivienda\nPlanta primera;Dormitorios\nCubierta;Nada\n'), f = propose(t, ix); expect(f.best).toMatchObject({ by: 'storey', hit: 2 })
  const j = joinWith(t, { head: 1, column: 0, by: 'storey' }, ix), at = (n: string) => rowsFor(j, { by: 'storey' }, ix, a.elements.find((e) => e.name === n)!.globalId!).rows
  expect(at('Muro del dormitorio')).toEqual([2]); expect(at('Muro sur')).toEqual([1]); expect(at('Planta primera')).toEqual([2])
})
