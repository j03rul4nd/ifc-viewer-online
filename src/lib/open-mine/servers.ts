// The servers that a person has said yes to for one scene, in this browser: whoever
// saved it had them on already. A server that was not there is asked about again.

import type { ShownDoc } from '../scene-doc/scene-show'
import { hostsIn, layersSetupHosts } from '../privacy/external-data'

const KEY = 'ifc-scene-servers:v1', MAX = 200
type Kept = Array<[scene: string, hosts: string[]]>
const read = (): Kept => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown; return Array.isArray(v) ? (v as Kept).filter((x) => Array.isArray(x) && Array.isArray(x[1])) : [] } catch { return [] } }

export const saidYes = (scene: string, hosts: readonly string[]): boolean => { const had = read().find(([s]) => s === scene)?.[1] ?? []; return hosts.every((h) => had.includes(h)) }
export function keepYes(scene: string, hosts: readonly string[]): void {
  if (!scene || !hosts.length) return
  const all = read(), had = all.find(([s]) => s === scene)?.[1] ?? []
  try { localStorage.setItem(KEY, JSON.stringify([...all.filter(([s]) => s !== scene), [scene, [...new Set([...had, ...hosts])].sort()]].slice(-MAX))) } catch { /* It is asked again. */ }
}
export const serversOf = async (doc: ShownDoc): Promise<string[]> => [...new Set([...await layersSetupHosts(doc.layers), ...hostsIn(doc.twin?.sources ?? [])])].sort()
