// ─── "This one holds": of several versions of a model, the good one ──────────
// Somebody compared four and says which one is worth going on from, and why. It
// is written with its name and its day, and it can be taken back. It changes no
// version and moves none: the last one that came is still the one that is
// checked and crossed, and the screen says so when they are not the same. An
// option is another thing: choosing it makes a version (./choose). Pure, but for
// what it asks of the rows of the project.

import { tellRows, untellRows, valueOf, type Row } from '../../evidence/rows'
import { streamOf, type Delivery, type Project } from '../projects/model'

export interface HoldsSaid { stream: string; /** The version, and how it was called that day. */ of: string; label: string; why: string; /** The labels of the ones it was compared with. */ among: string[]; gone: boolean }
export interface Holds { of: string; label: string; why: string; among: string[]; at: string; by: string }
export const holdsId = (stream: string): string => `holds:${stream}`

/** What was said last of a model. Null: nobody has said it, or that version is not in the project any more. */
export function holdsIn(rows: readonly Row[], stream: string, p?: Pick<Project, 'deliveries'>): Holds | null {
  const r = rows.find((x) => x.kind === 'holds' && x.id === holdsId(stream)), l = r?.said.filter((s) => !s.undone) ?? [], s = l[l.length - 1]
  if (!r || !s) return null
  const v = valueOf(r as unknown as Row<'holds'>)
  if (!v?.of || v.gone || (p && !p.deliveries.some((d) => d.id === v.of && streamOf(d) === stream))) return null
  return { of: v.of, label: v.label ?? '', why: v.why ?? '', among: v.among ?? [], at: s.at, by: s.by }
}
/** What undoes it (`takeHoldBack`); null: it could not be kept. */
export const sayHolds = (projectId: string, by: string, d: Delivery, why: string, among: readonly string[]): Promise<string | null> =>
  tellRows(projectId, by, 'person', [{ id: holdsId(streamOf(d)), kind: 'holds', set: { stream: streamOf(d), of: d.id, label: d.label, why: why.trim().slice(0, 500), among: [...among], gone: false } }]).catch(() => null)
export const takeHoldBack = (projectId: string, undo: string): Promise<boolean> => untellRows(projectId, undo)
export const holdNoMore = (projectId: string, by: string, stream: string): Promise<string | null> => tellRows(projectId, by, 'person', [{ id: holdsId(stream), kind: 'holds', set: { gone: true } }]).catch(() => null)
