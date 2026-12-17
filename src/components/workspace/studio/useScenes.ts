// The scenes of this workspace: the sample studio's and the user's own, one
// list. Editing a sample keeps the edited copy; removing it leaves a mark.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadFileScenes, saveFileScenes, SCENES_EVENT, type FileScene } from '../../../lib/workspace/cde/file-scenes'
import { sampleScenes } from '../../../lib/workspace/scenes/sample'
import { viewThumbKey } from '../../../lib/workspace/scenes/views'
import { localCdeStore } from '../../../lib/workspace/cde/store'
import { useTx } from '../i18n'

export function mergeScenes(stored: FileScene[], samples: FileScene[]): FileScene[] {
  const known = new Set(stored.map((s) => s.id))
  return [...stored.filter((s) => !s.removed && (!s.sample || samples.some((x) => x.id === s.id))), ...samples.filter((s) => !known.has(s.id))]
    .sort((a, b) => (b.updated ?? b.created).localeCompare(a.updated ?? a.created))
}

export function useScenes(sample: boolean): { scenes: FileScene[]; save: (s: FileScene) => void; remove: (s: FileScene) => () => void } {
  const tx = useTx()
  const [stored, setStored] = useState<FileScene[]>(() => loadFileScenes())
  useEffect(() => {
    const sync = () => setStored(loadFileScenes())
    addEventListener(SCENES_EVENT, sync)
    addEventListener('storage', sync)
    return () => { removeEventListener(SCENES_EVENT, sync); removeEventListener('storage', sync) }
  }, [])
  const write = (f: (s: FileScene[]) => FileScene[]) => { const next = f(loadFileScenes()); setStored(next); saveFileScenes(next) }
  const save = useCallback((s: FileScene) => write((all) => (all.some((x) => x.id === s.id) ? all.map((x) => (x.id === s.id ? s : x)) : [s, ...all])), [])
  /** Returns the undo. Pictures are dropped only when the scene is really gone (next visit). */
  const remove = useCallback((s: FileScene) => {
    write((all) => (s.sample ? [...all.filter((x) => x.id !== s.id), { ...s, removed: true, views: [] }] : all.filter((x) => x.id !== s.id)))
    const t = setTimeout(() => { void localCdeStore.deleteBlobs((s.views ?? []).map((v) => viewThumbKey(v.id))).catch(() => { /* nothing to clean */ }) }, 15_000)
    return () => { clearTimeout(t); save(s) }
  }, [save])
  return { scenes: useMemo(() => mergeScenes(stored, sample ? sampleScenes(tx) : []), [stored, sample, tx]), save, remove }
}
