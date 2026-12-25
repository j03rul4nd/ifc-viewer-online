// Makes the pictures that some issues do not have, one after another, in a
// viewer that is not seen. Nobody waits for it: leaving the page leaves the rest
// without a picture, and nothing else is lost.

import { useEffect, useMemo, useRef, useState } from 'react'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { signIn } from '../../../../../lib/workspace/round-clash/place'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { addPicture } from '../review/act'
import { useFiles } from '../review/files'
import { pictureScene } from './picture-scene'
import ReviewViewer, { type ReviewViewerHandle } from './ReviewViewer'

/** Bigger models are opened when a person asks for it, and not on their own. */
const MOST_BYTES = 80 * 1024 * 1024
/** One that does not come out does not stop the others. */
const PATIENCE = 120_000

const STILL = { inert: '', 'aria-hidden': true } as Record<string, unknown>

export interface PicturesDone { made: number; left: number }
export default function Pictures({ project, run, issues, onAt, onEnd }: { project: Project; run: ClashRun | null; /** The ones asked for: read once. */ issues: readonly Issue[]; onAt: (n: number, of: number) => void; onEnd: (x: PicturesDone) => void }) {
  const [jobs] = useState(() => issues.flatMap((i) => { const scene = i.viewpoints.length ? null : pictureScene(i, run); return scene ? [{ guid: i.guid, scene }] : [] })), [k, setK] = useState(0), made = useRef(0), viewer = useRef<ReviewViewerHandle>(null), said = useRef({ onAt, onEnd }); said.current = { onAt, onEnd }
  const job = jobs[k], next = jobs[k + 1], ids = useMemo(() => [...new Set([job, next].flatMap((j) => j?.scene.show ?? []))].sort(), [job, next]), files = useFiles(project, ids)
  const known = !!job && job.scene.show.every((d) => files[d] !== undefined), here = known && job.scene.show.every((d) => files[d]) && job.scene.show.reduce((n, d) => n + (files[d]?.size ?? 0), 0) <= MOST_BYTES
  const signs = useMemo(() => new Map((run?.sides ?? []).flatMap((s) => { const at = signIn(run!, s.deliveryId); return at ? [[s.deliveryId, at] as const] : [] })), [run])
  const on = useRef<string | null>(null), go = (of: string): void => { if (on.current === of) { on.current = null; setK((n) => n + 1) } }

  useEffect(() => { if (job) said.current.onAt(k + 1, jobs.length); else said.current.onEnd({ made: made.current, left: issues.length - made.current }) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!job || !known) return
    on.current = job.guid
    if (!here) { go(job.guid); return }
    const t = setTimeout(() => go(job.guid), PATIENCE); return () => clearTimeout(t)
  }, [job, known, here])
  const shown = (key: string, ok: boolean): void => {
    if (!job || key !== job.scene.key || on.current !== job.guid) return
    const url = ok ? viewer.current?.picture() : undefined
    void Promise.resolve(url).then(async (x) => { if (x) { await addPicture(job.guid, x, job.scene.parts.flatMap((p) => p.ids)); made.current++ } }).catch(() => undefined).then(() => go(job.guid))
  }
  // Out of sight and not hidden: what is hidden has no size, and nothing is drawn in it.
  return job ? <div {...STILL} data-testid="making-pictures" className="fixed top-0 -left-[3000px] w-[900px] h-[640px] pointer-events-none flex flex-col"><ReviewViewer ref={viewer} className="flex-1" scene={here ? job.scene : null} next={null} files={files} name={() => ''} signs={signs} onShown={shown} /></div> : null
}
