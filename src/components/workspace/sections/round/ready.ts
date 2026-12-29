// When what arrived gets ready for the viewer (lib/workspace/ready): never while
// a version is being read, nor while its cover is being drawn.

import { isSiteOn } from '../../../../lib/evidence/flag'
import type { IfcConvertPool } from '../../../../lib/loading/ifc-convert-pool'
import { drawing } from '../FilePreview'
import { session } from './session'

let pool: IfcConvertPool | null = null
const busy = (): boolean => drawing() || session.get().some((l) => l.state === 'working' || l.state === 'opening' || l.state === 'waiting')
export function readyForTheViewer(projectId: string): void {
  if (!isSiteOn()) return
  void import('../../../../lib/workspace/ready/ready').then((m) => m.readySoon(projectId, {
    busy,
    convert: async (file, signal) => { pool ??= (await import('../../../../lib/loading/ifc-convert-pool')).createIfcConvertPool(); return pool.convert({ file, fileName: file.name, signal }) },
  })).catch(() => undefined)
}
