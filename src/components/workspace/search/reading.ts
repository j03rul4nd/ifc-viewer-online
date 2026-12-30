import type { ModelSnapshot } from '../../../lib/compare/types'
import { getSnapshot } from '../../../lib/workspace/round/store'

const now = new Map<string, Promise<ModelSnapshot | null>>()
/** What was read of a version. Two that ask for it together wait for one reading: of a big model it is most of the time. Nothing is held after. */
export function reading(id: string): Promise<ModelSnapshot | null> {
  const had = now.get(id); if (had) return had
  const it = getSnapshot(id).catch(() => null); now.set(id, it); void it.then(() => now.delete(id))
  return it
}
