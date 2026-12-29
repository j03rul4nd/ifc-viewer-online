// The 3D of the days: each model opened once, one after another, and of use from
// the first one. The bar moves one number in it, so it answers as fast as the
// finger (lib/build).

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { Placing } from '../../../../lib/evidence/fit'
import { signOf } from '../../../../lib/evidence/positions'
import type { Change, Stood } from '../../../../lib/build/scene'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import type { CdeFile } from '../../../../lib/workspace/cde/model'
import { Quiet } from '../../ui'
import { useViewer, type Reply } from '../../studio/useViewer'
import { FOCUS_RING, paperOf, PATIENCE_MS, sceneSrc, useFrameKeys, useSceneTheme } from '../round/viewer/scene'
import { useB } from './strings'

export interface BuildViewerHandle {
  change(c: Change): void; ask(type: string, body: Record<string, unknown>, transfer?: Transferable[]): Promise<Reply>
  /** The canvas where the second picture goes (lib/build/second). */ attach(c: HTMLCanvasElement | null): void
  /** What is pressed there is of the 3D too. */ target(): HTMLCanvasElement | null
  /** The ones that stand, as the viewer calls them. */ models(): string[]; paper(): string
  /** The ones that stand where their own file says: the map can take its place from them. */ unmoved(): string[]
}
/** One model: its file, its pieces, and the place of the first of them among all. `placing` undefined: it is still being asked. */
export interface Standing { delivery: string; name: string; file: CdeFile | null | undefined; ids: Int32Array; at: number; placing: Placing | null | undefined }
interface Props {
  models: readonly Standing[]
  /** What is on the screen now: it is asked for again when the 3D is new. */ now: () => Change & { days: Float32Array }
  onPick: (place: number | null) => void
  /** What people put on it was pressed: one, or several that were one on the screen. */
  onPin?: (ids: string[]) => void
  onStood: (delivery: string, s: Stood) => void; onTrouble: (delivery: string, why: 'missing' | 'failed') => void
  className?: string; children?: React.ReactNode
}
type Step = { at: 'model' | 'pieces'; share: number } | 'ready' | 'missing' | 'failed' | 'lost'

const Scene = forwardRef<BuildViewerHandle, Props & { onAgain: () => void }>(function Scene(p, ref) {
  const { t } = useB(), [src] = useState(sceneSrc), { frame, ready, send } = useViewer(PATIENCE_MS), theme = useSceneTheme(), ring = useFrameKeys(frame, ready), [step, setStep] = useState<Step>({ at: 'model', share: 0 }), [next, setNext] = useState(''), props = useRef(p); props.current = p
  const stands = step === 'ready', done = useRef(new Set<string>()), ids = useRef<string[]>([]), own = useRef<string[]>([]), busy = useRef(false), alive = useRef(true)
  useEffect(() => {
    alive.current = true; if (!ready) return
    let on = true
    const w = frame.current?.contentWindow, hear = (e: MessageEvent): void => {
      const d = e.data as { source?: string; type?: string; share?: number; piece?: number | null; ids?: string[] } | null
      if (e.source !== w || e.origin !== location.origin || d?.source !== 'ifc-validator') return
      if (d.type === 'build-picked') props.current.onPick(d.piece ?? null)
      if (d.type === 'build-pin' && d.ids) props.current.onPin?.(d.ids)
      if (d.type === 'build-progress') setStep((s) => (typeof s === 'object' ? { at: 'pieces', share: d.share ?? 0 } : s))
    }
    let wait: ReturnType<typeof setTimeout> | undefined
    const gone = (): void => { clearTimeout(wait); wait = setTimeout(() => { if (on) setStep('lost') }, 3000) }, back = (): void => clearTimeout(wait)
    addEventListener('message', hear); w?.addEventListener('webglcontextlost', gone, true); w?.addEventListener('webglcontextrestored', back, true)
    return () => { on = false; alive.current = false; clearTimeout(wait); removeEventListener('message', hear); try { w?.removeEventListener('webglcontextlost', gone, true); w?.removeEventListener('webglcontextrestored', back, true) } catch { /* gone with its page */ } }
  }, [ready, frame])

  const open = useCallback(async (m: Standing): Promise<'missing' | 'failed' | null> => {
    const bytes = m.file && await (await localCdeStore.getBlob(m.file.id).catch(() => null))?.arrayBuffer().catch(() => null); if (!alive.current) return null
    if (!m.file || !bytes) return 'missing'
    const r = await send('load-bytes', { name: m.file.name, bytes, frame: false }, [bytes]); if (!alive.current) return null
    if (!r.ok || !r.modelId) return 'failed'
    if (signOf(m.placing)) await send('place-model', { modelId: r.modelId, placing: m.placing }); else own.current.push(r.modelId)
    const s = await send('build', { stand: { modelId: r.modelId, ids: m.ids, days: props.current.now().days, from: m.at } }); if (!alive.current) return null
    if (!s.ok) return 'failed'
    ids.current.push(r.modelId)
    // The whole of it is in sight again, unless the person has gone somewhere.
    await send('build', { change: { ...props.current.now(), frame: ids.current.length > 1 ? 'kept' : true } })
    if (alive.current) { setStep('ready'); props.current.onStood(m.delivery, s.data as Stood) }
    return null
  }, [send])
  /** One at a time, in the order of their pieces. One whose file or whose place is still being asked for makes the others wait. */
  const go = useCallback(async (): Promise<void> => {
    if (busy.current) return
    busy.current = true
    for (;;) {
      const m = props.current.models.find((x) => !done.current.has(x.delivery)); if (!m || m.file === undefined || m.placing === undefined || !alive.current) break
      done.current.add(m.delivery); if (ids.current.length) setNext(m.name)
      const bad = await open(m); if (bad) { props.current.onTrouble(m.delivery, bad); if (!ids.current.length && !props.current.models.some((x) => !done.current.has(x.delivery))) setStep(bad) }
    }
    busy.current = false; if (alive.current) setNext('')
  }, [open])
  const key = p.models.map((m) => `${m.delivery}${m.file === undefined ? '?' : ''}${m.placing === undefined ? '¿' : ''}`).join()
  useEffect(() => { if (ready) void go() }, [ready, key, go])

  useEffect(() => { if (ready) { void send('set-background', { background: paperOf(theme) }); if (stands) void send('build', { change: { theme } }) } }, [ready, stands, theme, send])
  const change = useCallback((c: Change): void => { if (stands) void send('build', { change: c }) }, [stands, send])
  useImperativeHandle(ref, () => ({
    change, ask: send, models: () => ids.current, unmoved: () => own.current, paper: () => paperOf(theme),
    attach: (c) => { try { (frame.current?.contentWindow as unknown as { __buildSecond?: HTMLCanvasElement | null } | null)!.__buildSecond = c } catch { /* gone with its page */ } },
    target: () => { try { return frame.current?.contentDocument?.querySelector('canvas') ?? null } catch { return null } },
  }), [change, send, theme, frame])

  const bad = step === 'missing' ? t('The file is no longer in Files, so there is no 3D.') : step === 'failed' ? t('The 3D could not be opened.') : step === 'lost' ? t('The computer has taken the 3D away to free memory.') : ''
  return (
    <div className={`relative overflow-hidden ${p.className ?? ''}`} style={{ background: paperOf(theme) }} data-testid="build-3d" data-ready={stands || undefined} data-stood={stands ? done.current.size : undefined}>
      <iframe ref={frame} src={src} title={t('The model in 3D')} className={`absolute inset-0 w-full h-full border-0 transition-opacity duration-300 motion-reduce:transition-none ${stands ? '' : 'opacity-0'}`} />
      {typeof step === 'object' && <div role="status" className="absolute inset-0 grid place-content-center justify-items-center gap-3 text-[13px] text-[var(--text-dim)]"><Loader2 aria-hidden size={18} className="animate-spin motion-reduce:animate-none" />{step.at === 'model' ? t('Opening the model…') : t('Putting each piece in its place… {{n}} %', { n: Math.round(step.share * 100) })}</div>}
      {stands && next && <p role="status" className="pointer-events-none absolute left-3 bottom-3 flex items-center gap-2 px-2 py-1 rounded-[6px] bg-[var(--surface)] text-[12px] text-[var(--text-dim)]"><Loader2 aria-hidden size={13} className="animate-spin motion-reduce:animate-none" />{t('Opening {{name}}…', { name: next })}</p>}
      {bad && <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-3 px-6 text-center text-[13px]"><p>{bad}</p>{step !== 'missing' && <Quiet onClick={p.onAgain}>{t('Open it again')}</Quiet>}</div>}
      {ring && <span aria-hidden className={FOCUS_RING} />}
      {p.children}
    </div>
  )
})
const BuildViewer = forwardRef<BuildViewerHandle, Props>(function BuildViewer(p, ref) {
  const [n, again] = useState(0)
  return <Scene key={n} ref={ref} {...p} onAgain={() => again((x) => x + 1)} />
})
export default BuildViewer
