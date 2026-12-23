// @vitest-environment node
// The tree read from fragments against the one the validator worker built from
// the IFC of the same model (public/models-frag ships both).
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { SingleThreadedFragmentsModel } from '@thatopen/fragments'
import { treeFromFragments, type TreeFragmentsLike } from './fragments-tree'
import type { SpatialElement, SpatialNode } from '../../types'

const DIR = 'public/models-frag/'
const manifest = JSON.parse(readFileSync(`${DIR}manifest.json`, 'utf8')) as { entries: Record<string, { ifc: string; frag: string; tree: string }> }

type Row = [id: number, guid: string, cls: string, name: string, parent: number]
function flat(tree: SpatialNode[]): Row[] {
  const out: Row[] = []
  const el = (e: SpatialElement, p: number): void => {
    out.push([e.expressId, e.globalId, e.ifcClass, e.name, p])
    e.parts?.forEach((x) => el(x, e.expressId))
  }
  const walk = (n: SpatialNode, p: number): void => {
    out.push([n.expressId, n.globalId, n.ifcClass, n.name, p])
    n.children.forEach((c) => walk(c, n.expressId))
    n.containedElements.forEach((e) => el(e, n.expressId))
  }
  tree.forEach((n) => walk(n, 0))
  return out.sort((a, b) => a[0] - b[0])
}
const parts = (d: [number, number[]][]): [number, number[]][] =>
  d.map(([k, v]): [number, number[]] => [k, [...v].sort((a, b) => a - b)]).sort((a, b) => a[0] - b[0])

describe('treeFromFragments', () => {
  it.each(['cras/model.ifc', 'torre-poblenou/', 'hotel-vela/BCN-IVO-ZZ-XX-M3-S'])('matches the tree built from the IFC: %s', async (name) => {
    const e = Object.values(manifest.entries).find((x) => x.ifc.includes(name))!
    const model = new SingleThreadedFragmentsModel('t', new Uint8Array(readFileSync(DIR + e.frag)))
    const truth = JSON.parse(readFileSync(DIR + e.tree, 'utf8')) as { tree: SpatialNode[]; decomp: [number, number[]][] }
    const got = await treeFromFragments(model as unknown as TreeFragmentsLike)
    expect(flat(got.tree)).toEqual(flat(truth.tree))
    expect(parts(got.decomp)).toEqual(parts(truth.decomp))
  })

  it('answers an empty tree when the model carries no structure', async () => {
    const none = { getSpatialStructure: async () => ({ category: null, localId: null, children: [] }), getItemsData: async () => [] }
    expect(await treeFromFragments(none)).toEqual({ tree: [], decomp: [] })
  })
})
