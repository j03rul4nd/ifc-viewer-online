// The model from where the photo was taken, with its lens. The camera is moved
// once for each photo; after that it is of the person.

import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { frameFor, type Camera } from '../../../../lib/evidence/beside'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import type { Placing } from '../../../../lib/evidence/fit'
import { signOf } from '../../../../lib/evidence/positions'
import { streamOf, type Delivery } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'
import { wsLocale } from '../../i18n'
import { listText } from '../round/clash/strings'
import { useViewer, type Send } from '../../studio/useViewer'
import { Quiet } from '../../ui'
import { FOCUS_RING, paperOf, PATIENCE_MS, sceneSrc, useFrameKeys, useSceneTheme } from '../round/viewer/scene'
import { useS } from './strings'

export default function Beside({ camera, at, versions, move, shape, nameOf = (d) => d.fileName, lit, over }: { /** A piece to be seen in its colour. */ lit?: string; /** What goes on top of it, once there is something to see. */ over?: (v: { frame: React.RefObject<HTMLIFrameElement>; send: Send; /** Of each version, its model there. */ models: ReadonlyMap<string, string> }) => React.ReactNode; /** Two disciplines may both be at v1: never only its version. */ nameOf?: (d: Delivery) => string; /** Null: nobody knows, and all of it is seen from outside. */ camera: Camera | null; /** The photo: another one moves the camera. */ at: string; versions: readonly Delivery[]; /** What somebody said of the place of a discipline. */ move: (stream: string) => Placing | null; /** Width over height of the photo: the same frame, so that the same is seen. */ shape: number }) {
  const { t, many } = useS(), lang = wsLocale(), [src] = useState(sceneSrc), [turn, setTurn] = useState(0), [late, setLate] = useState<'' | 'offline' | 'slow'>(''), { frame, ready, send } = useViewer(PATIENCE_MS), theme = useSceneTheme(), ring = useFrameKeys(frame, ready)
  const [opening, setOpening] = useState<string | null>(''), [shown, setShown] = useState(0), [failed, setFailed] = useState<string[]>([]), [gone, setGone] = useState<string[]>([]), now = useRef({ camera, shape, lit }); now.current = { camera, shape, lit }
  // The viewer comes from the web each time: without network it never says anything.
  useEffect(() => { if (ready) { setLate(''); return } setLate(''); const off = !navigator.onLine, h = setTimeout(() => setLate(navigator.onLine ? 'slow' : 'offline'), off ? 6000 : 45_000), again = (): void => { setTurn((n) => n + 1) }; addEventListener('online', again); return () => { clearTimeout(h); removeEventListener('online', again) } }, [ready, turn])
  const models = useRef(new Map<string, string>())
  const go = useCallback(async () => {
    const { camera: c, shape, lit } = now.current; if (!c) { await send('view', { preset: 'iso', scope: 'all', animate: false }); return }
    const { eye, target, field } = c, d = [0, 1, 2].map((i) => target[i] - eye[i]), l = Math.hypot(...d) || 1, v = (a: readonly number[]) => ({ x: a[0], y: a[1], z: a[2] })
    await send('set-viewpoint', { viewpoint: { guid: 'photo', cameraPosition: v(eye), cameraDirection: v(d.map((x) => x / l)), fieldOfView: frameFor(field, c.roll ?? 0, shape).field, ...(lit ? { componentGuids: [lit] } : {}) }, lens: true })
  }, [send])
  const ids = versions.map((d) => d.id).join(), list = useRef({ versions, move, nameOf }); list.current = { versions, move, nameOf }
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
        if (!r.ok) { (bytes ? setFailed : setGone)((f) => [...f, list.current.nameOf(d)]); continue }
        const its = (r as { modelId?: string }).modelId; if (its) models.current.set(d.id, its)
        // Seen from the first model on; the ones that come later do not move it.
        if (!n++) { await send('set-background', { background: paperOf(theme) }); await go() }
        setShown(n)
      }
      if (live) setOpening(null)
    })()
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, ids])
  const roll = camera?.roll ?? 0, big = frameFor(camera?.field ?? 60, roll, shape), sig = `${at}|${camera ? [...camera.eye, ...camera.target, camera.field, roll].join() : ''}|${lit ?? ''}`
  useEffect(() => { if (shown) void go() }, [sig, shown > 0, go]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (shown) void send('set-background', { background: paperOf(theme) }) }, [theme]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative overflow-hidden bg-[var(--surface-2)]" style={{ width: `min(100cqw, ${(shape * 100).toFixed(2)}cqh)`, aspectRatio: String(shape) }} data-testid="site-beside" data-shown={shown}>
      <iframe key={turn} ref={frame} title={t('The model from the same place')} src={src} className="absolute border-0 max-w-none" style={{ width: `${big.w * 100}%`, height: `${big.h * 100}%`, left: `${(1 - big.w) * 50}%`, top: `${(1 - big.h) * 50}%`, ...(roll ? { transform: `rotate(${-roll}deg)` } : {}) }} />
      {shown > 0 && over?.({ frame, send, models: models.current })}
      {ring && <span aria-hidden className={FOCUS_RING} />}
      {!shown && late && <div role="alert" data-testid="site-3d-late" className="absolute inset-0 z-[1] grid place-items-center bg-[var(--surface-2)] px-6 text-center text-[14px]"><div className="max-w-[44ch]"><p>{late === 'offline' ? t('There is no network, and the 3D viewer comes from the web each time it is opened. Your photos, plans and models are still here.') : t('The 3D viewer is taking too long to come. Look at the connection and try again.')}</p><div className="mt-3"><Quiet onClick={() => setTurn((n) => n + 1)}>{t('Try again')}</Quiet></div></div></div>}
      {!shown && <p role="status" className="absolute inset-0 grid place-items-center bg-[var(--surface-2)] text-[13px] text-[var(--text-dim)] text-center px-6">{opening === null ? (gone.length && !failed.length ? many('The file of {{list}} is not in this browser any more/The files of {{list}} are not in this browser any more', gone.length, { list: listText(lang, gone) }) : t('None of the models could be opened here.')) : <span className="inline-flex items-center gap-2 [overflow-wrap:anywhere]"><Loader2 size={15} aria-hidden className="shrink-0 animate-spin motion-reduce:animate-none" />{opening ? t('Opening {{name}}…', { name: opening }) : t('Opening the model…')}</span>}</p>}
      {shown > 0 && (opening || failed.length + gone.length > 0) && <p role="status" className="absolute left-2.5 bottom-2.5 max-w-[80%] rounded-[7px] px-2.5 py-1 bg-[var(--surface)] text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{opening ? t('Opening {{name}}…', { name: opening }) : [...(gone.length ? [many('The file of {{list}} is not in this browser any more/The files of {{list}} are not in this browser any more', gone.length, { list: listText(lang, gone) })] : []), ...(failed.length ? [t('Not shown, it could not be opened: {{list}}', { list: failed.join(', ') })] : [])].join(' · ')}</p>}
    </div>
  )
}
