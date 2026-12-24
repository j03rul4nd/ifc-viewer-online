// The model from where the photo was taken, with its lens. The camera is moved
// once for each photo; after that it is of the person.

import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { Camera } from '../../../../lib/evidence/beside'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import type { Placing } from '../../../../lib/evidence/fit'
import { signOf } from '../../../../lib/evidence/positions'
import { streamOf, type Delivery } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'
import { useViewer } from '../../studio/useViewer'
import { FOCUS_RING, paperOf, PATIENCE_MS, sceneSrc, useFrameKeys, useSceneTheme } from '../round/viewer/scene'
import { useS } from './strings'

export default function Beside({ camera, at, versions, move, shape }: { camera: Camera; /** The photo: another one moves the camera. */ at: string; versions: readonly Delivery[]; /** What somebody said of the place of a discipline. */ move: (stream: string) => Placing | null; /** Width over height of the photo: the same frame, so that the same is seen. */ shape: number }) {
  const { t } = useS(), [src] = useState(sceneSrc), { frame, ready, send } = useViewer(PATIENCE_MS), theme = useSceneTheme(), ring = useFrameKeys(frame, ready)
  const [opening, setOpening] = useState<string | null>(''), [shown, setShown] = useState(0), [failed, setFailed] = useState<string[]>([]), now = useRef({ camera, at }); now.current = { camera, at }
  const go = useCallback(async () => {
    const { eye, target, field } = now.current.camera, d = [0, 1, 2].map((i) => target[i] - eye[i]), l = Math.hypot(...d) || 1, v = (a: readonly number[]) => ({ x: a[0], y: a[1], z: a[2] })
    await send('set-viewpoint', { viewpoint: { guid: 'photo', cameraPosition: v(eye), cameraDirection: v(d.map((x) => x / l)), fieldOfView: field }, lens: true })
  }, [send])
  const ids = versions.map((d) => d.id).join(), list = useRef({ versions, move }); list.current = { versions, move }
  useEffect(() => {
    if (!ready) return
    let live = true
    void (async () => {
      let n = 0
      for (const d of list.current.versions) {
        setOpening(d.fileName)
        const kept = await keptFile(d.fileId), bytes = kept ? await (await localCdeStore.getBlob(kept.id).catch(() => null))?.arrayBuffer().catch(() => null) : null
        if (!live) return
        const r = bytes ? await send('load-bytes', { name: d.fileName, bytes, ...(n ? { frame: false } : {}) }, [bytes]) : { ok: false }
        if (!live) return
        const placing = r.ok ? list.current.move(streamOf(d)) : null
        if (placing && signOf(placing)) await send('place-model', { modelId: (r as { modelId?: string }).modelId, placing: { dx: placing.dx, dy: placing.dy, dz: placing.dz, turnDeg: placing.turnDeg, pivot: placing.pivot } })
        if (!live) return
        if (!r.ok) { setFailed((f) => [...f, d.label]); continue }
        // Seen from the first model on; the ones that come later do not move it.
        if (!n++) { await send('set-background', { background: paperOf(theme) }); await go() }
        setShown(n)
      }
      if (live) setOpening(null)
    })()
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, ids])
  const sig = `${at}|${camera.eye.join()}|${camera.target.join()}|${camera.field}`
  useEffect(() => { if (shown) void go() }, [sig, shown > 0, go]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (shown) void send('set-background', { background: paperOf(theme) }) }, [theme]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative overflow-hidden bg-[var(--surface-2)]" style={{ width: `min(100cqw, ${(shape * 100).toFixed(2)}cqh)`, aspectRatio: String(shape) }} data-testid="site-beside" data-shown={shown}>
      <iframe ref={frame} title={t('The model from the same place')} src={src} className="absolute inset-0 w-full h-full border-0" />
      {ring && <span aria-hidden className={FOCUS_RING} />}
      {!shown && <p role="status" className="absolute inset-0 grid place-items-center bg-[var(--surface-2)] text-[13px] text-[var(--text-dim)] text-center px-6">{opening === null ? t('None of the models could be opened here.') : <span className="inline-flex items-center gap-2 [overflow-wrap:anywhere]"><Loader2 size={15} aria-hidden className="shrink-0 animate-spin motion-reduce:animate-none" />{opening ? t('Opening {{name}}…', { name: opening }) : t('Opening the model…')}</span>}</p>}
      {shown > 0 && (opening || failed.length > 0) && <p role="status" className="absolute left-2.5 bottom-2.5 max-w-[80%] rounded-[7px] px-2.5 py-1 bg-[var(--surface)] text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{opening ? t('Opening {{name}}…', { name: opening }) : t('Not shown, it could not be opened: {{list}}', { list: failed.join(', ') })}</p>}
    </div>
  )
}
