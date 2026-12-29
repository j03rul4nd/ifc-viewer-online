// The files of some versions that are still in this browser: null, that one is not.

import { useEffect, useState } from 'react'
import type { CdeFile } from '../../../../../lib/workspace/cde/model'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../../lib/workspace/projects/store'

export function useFiles(project: Project | undefined, ids: readonly string[]): Record<string, CdeFile | null | undefined> {
  const [files, set] = useState<Record<string, CdeFile | null>>({}), key = ids.map((id) => `${id}:${project?.deliveries.find((d) => d.id === id)?.fileId ?? ''}`).join()
  useEffect(() => {
    let live = true
    for (const part of key.split(',').filter(Boolean)) { const at = part.indexOf(':'), id = part.slice(0, at); void keptFile(part.slice(at + 1) || undefined).then((f) => { if (live) set((s) => (s[id] === f ? s : { ...s, [id]: f })) }) }
    return () => { live = false }
  }, [key])
  return files
}
