// @vitest-environment node
// What a person writes to find a paper, and what the search says of it.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { strToU8 } from 'fflate'
import { fullStores, installBrowser } from '../../../lib/workspace/round/test-kit'
import type { Project } from '../../../lib/workspace/projects/model'
import { finder, folderOf } from '../attach/find'
import { searchItems } from './items'
import { findPieces } from './pieces'

vi.mock('../../../lib/evidence/flag', () => ({ isSiteOn: () => true }))
vi.stubEnv('VITE_FEATURE_SITE', '1')
const project = { id: 'p1', name: 'Casa del muro', deliveries: [{ id: 'd1', label: 'P01' }] } as unknown as Project
beforeAll(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); void fullStores })

describe('a paper is found by what people write', () => {
  it('its name, its folder and what it is attached to, with accents or without them', async () => {
    const { keepDocument } = await import('../../../lib/evidence/paper'), a = await import('../../../lib/evidence/attach'), { evidenceOf } = await import('../../../lib/evidence/store'), { paperItems } = await import('./papers')
    const add = async (n: string, from?: string): Promise<string> => (await keepDocument('p1', new File([strToU8(n) as BlobPart], n), 'Ana', from))!
    const old = await add('Garantía impermeabilización.pdf', 'Obra.zip/Papeles'), now = await add('Garantia impermeabilizacion corregida por el fabricante v2.pdf'); await add('Albaran 114 yeso.pdf', 'Obra.zip/Albaranes')
    await a.link('p1', 'Ana', [now], { to: 'element', id: 'slab', name: 'Losa planta primera', d: 'd1' })
    const say = async (q: string): Promise<string[]> => searchItems(await paperItems([project], [], 'es'), q).flatMap((g) => { expect(g.kind).toBe('document'); return g.items.map((x) => x.label) })
    expect(await say('garantía')).toHaveLength(2); expect(await say('garantia')).toHaveLength(2); expect(await say('yeso albarán')).toEqual(['Albaran 114 yeso.pdf']); expect(await say('albaranes')).toEqual(['Albaran 114 yeso.pdf'])
    expect(await say('losa')).toEqual(['Garantia impermeabilizacion corregida por el fabricante v2.pdf']); expect(await say('ventana')).toEqual([])
    // Joined by somebody: the one that counts goes first, and the other one says that it is not.
    const all = (await evidenceOf('p1')).papers, one = (id: string) => all.find((p) => p.id === id)!
    await a.joinVersions('p1', 'Ana', one(old), one(now))
    const got = searchItems(await paperItems([project], [], 'es'), 'garantia')[0].items
    expect(got.map((x) => [x.label.length > 40, x.hint])).toEqual([[true, 'Losa planta primera · Casa del muro'], [false, 'Versión anterior · Casa del muro']])
    expect(got[0].target).toEqual({ type: 'path', path: `projects/p1?tab=documents&doc=${now}` })
  })
  it('the finder: words in any order, nothing typed is everything', () => {
    const has = finder(' MEDICIÓN  muro '); expect(has('Muro del baño', 'medicion.xlsx')).toBe(true); expect(has('Muro')).toBe(false); expect(finder(' ')('x')).toBe(true)
    expect(folderOf('De la obra.zip/Papeles/2026')).toBe('Papeles › 2026'); expect(folderOf('a.zip')).toBe(''); expect(folderOf()).toBe('')
  })
  it('pieces that are called the same are one line that says how many they are', () => {
    const named = (g: string, storey: string) => ({ project, delivery: project.deliveries[0], el: { g, n: 'Muro', c: 'IfcWall', storey }, label: 'Muro', k: `muro ${storey}` })
    const l = findPieces([named('a', 'baja'), named('b', 'baja'), named('c', 'alta')], 'muro', 'es')
    expect(l.map((x) => [x.el.g, x.also])).toEqual([['a', ['b']], ['c', []]])
  })
})
