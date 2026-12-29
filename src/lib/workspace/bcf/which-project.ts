// Of which project a BCF is: by the pieces it names, and then by the files that
// its issues say, with the name of each and the code of its IfcProject. When two
// fit the same nobody can tell, and it is asked.

import type { Project } from '../projects/model'
import type { Kept } from './kept'
import { attrOf, kid, kids, readXml, textOf } from './xml'

export interface Header { /** Codes of IfcProject. */ ids: Set<string>; /** Names of files, without their folder. */ names: Set<string> }
const plain = (s: string): string => s.slice(Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\')) + 1).trim().toLowerCase()
export function headerOf(l: ReadonlyArray<Pick<Kept, 'markup'>>): Header {
  const out: Header = { ids: new Set(), names: new Set() }
  for (const { markup: s } of l) { const h = kid(readXml(s), 'Header'); for (const f of [...kids(h, 'File'), ...kids(kid(h, 'Files'), 'File')]) { const id = attrOf(s, f, 'IfcProject'), name = plain(textOf(s, kid(f, 'Filename'))); if (id) out.ids.add(id); if (name) out.names.add(name) } }
  return out
}

/** `found`: how many of its pieces are in a project. The best ones: one is it, several is a tie, none is that nothing fits. */
export async function projectsFor(h: Header, projects: readonly Project[], found: (p: Project) => Promise<number>): Promise<Project[]> {
  let best: Project[] = [], top = [0, 0, 0]
  for (const p of projects) {
    const files = new Set(p.deliveries.map((d) => plain(d.fileName))), codes = new Set(p.deliveries.flatMap((d) => d.gid ?? []))
    const score = [await found(p), [...h.ids].filter((x) => codes.has(x)).length, [...h.names].filter((x) => files.has(x)).length], k = score.findIndex((x, n) => x !== top[n])
    if (score.some(Boolean) && (k < 0 || score[k] > top[k])) { best = k < 0 ? [...best, p] : [p]; top = score }
  }
  return best
}
