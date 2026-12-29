// Reads the layers, systems, classifications and properties of an IFC, and stays
// with them while the scene or the list of what is seen asks (lib/open-mine/groups).

import { GroupScan, listOf, reachOf, type GroupIndex, type GroupList } from '../lib/open-mine/groups'
import type { SeeRule } from '../lib/scene-doc/scene-show'

export type GroupsIn = { type: 'open'; blob: Blob } | { type: 'match'; n: number; rules: SeeRule[] } | { type: 'list'; n: number }
export type GroupsOut = { type: 'match'; n: number; ids: number[][] } | { type: 'list'; n: number; list: GroupList } | { type: 'failed' }

const PIECE = 8 * 1024 * 1024
let index: Promise<GroupIndex> | null = null
async function read(blob: Blob): Promise<GroupIndex> {
  const scan = new GroupScan(), text = new TextDecoder('latin1')
  for (let at = 0; at < blob.size; at += PIECE) scan.push(text.decode(await blob.slice(at, at + PIECE).arrayBuffer()))
  return scan.end()
}
const tell = (m: GroupsOut): void => { (self as unknown as Worker).postMessage(m) }
self.onmessage = (e: MessageEvent<GroupsIn>): void => {
  const m = e.data
  if (m.type === 'open') { index = read(m.blob); index.catch(() => tell({ type: 'failed' })); return }
  void index?.then((g) => tell(m.type === 'match' ? { type: 'match', n: m.n, ids: m.rules.map((r) => reachOf(g, r)) } : { type: 'list', n: m.n, list: listOf(g) }), () => undefined)
}
