// A slab is not drawn on the plan of any floor, and it has its name all the same.

import { useEffect, useState } from 'react'
import { newest } from '../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../lib/workspace/projects/model'
import { getSnapshot } from '../../../../lib/workspace/round/store'
import { useRereads } from '../../../../lib/workspace/round/reread'
import { shortName } from '../round/review/say'

/** Asked only for one that the plan does not know. '' while it is looked for, and when it has none. */
export function usePieceName(project: Project, id: string | null): string {
  const [got, setGot] = useState<{ id: string; name: string } | null>(null), { ended } = useRereads(), models = newest(project).map((d) => d.id).join()
  useEffect(() => {
    if (!id) return
    let live = true; const g = id.slice(id.lastIndexOf('|') + 1)
    void (async () => { for (const d of models.split(',').filter(Boolean)) { const e = (await getSnapshot(d).catch(() => null))?.elements.find((x) => x.globalId === g); if (e) { if (live) setGot({ id, name: e.name ? shortName(e.name) : '' }); return } } })()
    return () => { live = false }
  }, [id, models, ended])
  return got && got.id === id ? got.name : ''
}
