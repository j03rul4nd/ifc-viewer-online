import { useEffect, useState } from 'react'
import { localCdeStore } from '../../../../../lib/workspace/cde/store'
import type { Delivery } from '../../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../../lib/workspace/projects/store'

/** The versions whose file is here. Undefined while it is looked at. */
export function useHere(list: readonly Delivery[]): Delivery[] | undefined {
  const [here, set] = useState<{ ids: string; l: Delivery[] }>(), ids = list.map((d) => d.id + (d.fileId ?? '')).join()
  useEffect(() => { let on = true; void Promise.all(list.map(async (d) => { const f = await keptFile(d.fileId); return f && await localCdeStore.getBlob(f.id) ? [d] : [] })).then((l) => { if (on) set({ ids, l: l.flat() }) }).catch(() => { if (on) set({ ids, l: [] }) }); return () => { on = false } }, [ids]) // eslint-disable-line react-hooks/exhaustive-deps
  return here?.ids === ids ? here.l : undefined
}
