import type { Row } from '../../../../lib/workspace/heap/work'
import { isPhotoName, isPlanName } from '../../sections/site/intake'

/** The files again, for the page that lays plans, that knows them by the end of their name. */
export async function filesFor(rows: readonly Row[]): Promise<{ files: File[]; lost: string[] }> {
  const files: File[] = [], lost: string[] = []
  for (const r of rows) {
    const f = await r.thing!.open().catch(() => null); if (!f) { lost.push(r.name); continue }
    const name = isPlanName(r.name) || isPhotoName(r.name) || r.kind !== 'pdf' ? r.name : `${r.name}.pdf`
    files.push(f.name === name ? f : new File([f], name, { type: r.type ?? f.type, lastModified: f.lastModified }))
  }
  return { files, lost }
}
