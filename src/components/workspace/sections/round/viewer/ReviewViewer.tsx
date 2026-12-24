// The 3D of the review: one viewer for every kind of decision, so going from a
// wall without a name to a pipe through a beam does not start another one. The
// models are opened when a decision needs them, the ones of the next decision
// while the person looks at this one, and the one used longest ago goes.
//
// The camera is moved when the decision changes and never again: who has turned
// the model to look at it from behind keeps looking from behind. Showing the
// version before keeps the camera too. Same rules as ./RoundViewer: one queue,
// nothing after closing.

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { AcrossModels, FoundInModel } from '../../../../../lib/embed-viewpoint'
import type { CdeFile } from '../../../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../../../lib/workspace/cde/store'
import { Quiet } from '../../../ui'
import { useViewer } from '../../../studio/useViewer'
import { useW } from '../review/strings'
import { PAPER, PATIENCE_MS, sceneSrc, toJpeg } from './scene'
import { useV } from './strings'

// theme-allow-color: goes into the 3D scene
const HOT = '#d8432e'
export interface ScenePart { /** Delivery. */ d: string; ids: string[]; color?: string; shift?: [number, number, number] }
export interface ReviewScene {
  /** The decision: another one moves the camera. */
  key: string
  parts: ScenePart[]
  /** The deliveries on show; the other ones of `parts` are open and hidden. */
  show: string[]
  /** Metres, IFC axes: where two elements cross. */
  at?: readonly [number, number, number]
}
export interface ReviewViewerHandle { /** What is on the screen, a JPEG data URL. */ picture(): Promise<string | undefined>; /** Goes back to the elements. */ again(): void }
export interface ReviewViewerProps {
  scene: ReviewScene | null
  /** What comes next: its models are opened meanwhile. */
  next: ReviewScene | null
  files: Readonly<Record<string, CdeFile | null | undefined>>
  name: (delivery: string) => string
  className?: string
  /** Told every time a decision is in sight. */
  onShown?: (key: string, ok: boolean) => void
}

const REACH = 2.5, MOST_OPEN = 3, LOST_MS = 3000
/** Another decision in the same model takes less than this to be drawn: covering it before would only blink. */
const STALE_MS = 150
type Load = 'loading' | 'ready' | 'failed' | 'missing'
type Seen = { key: string; sig: string; found: Array<{ d: string; f: FoundInModel | null }>; dead: boolean }
const sigOf = (s: ReviewScene | null): string => (s ? `${s.key}|${s.show.join()}` : '')

const Scene = forwardRef<ReviewViewerHandle, ReviewViewerProps & { onDead: () => void }>(function Scene(p, ref) {
  const v = useV(), { t } = useW(), [src] = useState(sceneSrc), { frame, ready, send } = useViewer(PATIENCE_MS)
  const [load, setLoad] = useState<Record<string, Load>>({}), [seen, setSeen] = useState<Seen | null>(null), [moved, setMoved] = useState(false), [lost, setLost] = useState(false)
  const props = useRef(p); props.current = p
  const s = useRef({
    alive: true, load: {} as Record<string, Load>, model: new Map<string, string>(), framed: false, queued: false, key: null as string | null, look: null as string | null,
    chain: Promise.resolve() as Promise<unknown>, open: (() => {}) as () => void, opened: null as Promise<void> | null,
  }).current
  s.opened ??= new Promise<void>((r) => { s.open = r })
  useEffect(() => { s.alive = true; return () => { s.alive = false; setTimeout(() => { if (!s.alive) s.open() }) } }, [s])
  useEffect(() => { if (ready) s.open() }, [ready, s])

  // The way back is offered only to who has turned the model.
  useEffect(() => {
    const w = ready ? frame.current?.contentWindow : null, on = (): void => setMoved(true), kinds = ['pointerdown', 'wheel'] as const
    if (!w) return
    // The browser takes the graphics card away and often gives it back at once: only if it does not, it is said.
    let wait: ReturnType<typeof setTimeout> | undefined
    const gone = (): void => { clearTimeout(wait); wait = setTimeout(() => setLost(true), LOST_MS) }, back = (): void => { clearTimeout(wait); setLost(false) }
    try { for (const k of kinds) w.addEventListener(k, on, { passive: true, capture: true }); w.addEventListener('webglcontextlost', gone, true); w.addEventListener('webglcontextrestored', back, true) } catch { return }
    return () => { clearTimeout(wait); try { for (const k of kinds) w.removeEventListener(k, on, { capture: true }); w.removeEventListener('webglcontextlost', gone, true); w.removeEventListener('webglcontextrestored', back, true) } catch { /* gone with its page */ } }
  }, [ready, frame])

  const enqueue = useCallback(<T,>(run: () => Promise<T>, closed: T): Promise<T> => {
    const mine = s.chain.then(async () => { await s.opened; return s.alive ? run() : closed }).catch(() => closed)
    s.chain = mine
    return mine
  }, [s])
  const mark = useCallback((id: string, to: Load | null): void => {
    if (to) s.load[id] = to; else delete s.load[id]
    if (s.alive) setLoad({ ...s.load })
  }, [s])
  const file = (id: string): CdeFile | null | undefined => props.current.files[id]

  const open = useCallback(async (id: string, quiet = false): Promise<boolean> => {
    if (s.load[id] && s.load[id] !== 'missing') return s.load[id] === 'ready'
    const f = file(id)
    if (!f) { if (f === null) mark(id, 'missing'); return false }
    mark(id, 'loading')
    const bytes = await (await localCdeStore.getBlob(f.id).catch(() => null))?.arrayBuffer().catch(() => null)
    if (!s.alive) return false
    if (!bytes) { mark(id, 'missing'); return false }
    const r = await send('load-bytes', { name: f.name, bytes, ...(s.framed ? { frame: false } : {}) }, [bytes])
    if (!s.alive) return false
    if (!r.ok || !r.modelId) { mark(id, 'failed'); return false }
    if (!s.framed) { s.framed = true; await send('set-background', { background: PAPER }) }
    s.model.set(id, r.modelId)
    if (quiet) await send('model-visible', { modelId: r.modelId, visible: false })
    mark(id, 'ready')
    return true
  }, [s, send, mark])

  const paint = useCallback(async (c: ReviewScene, go: boolean): Promise<Seen> => {
    const here = c.parts.filter((x) => s.model.has(x.d)), look = c.show.find((d) => s.model.has(d))
    const none = c.parts.map((x) => ({ d: x.d, f: null }))
    if (!look) return { key: c.key, sig: sigOf(c), found: none, dead: false }
    for (const x of here) { const m = s.model.get(x.d)!; s.model.delete(x.d); s.model.set(x.d, m) }
    for (const [id, modelId] of s.model) await send('model-visible', { modelId, visible: c.show.includes(id) })
    const across: AcrossModels = {
      models: here.map((x) => ({ modelId: s.model.get(x.d)!, globalIds: x.ids, color: x.color ?? HOT, ...(x.shift ? { shift: x.shift } : {}) })), look: s.model.get(look)!,
      ...(c.at ? { around: { at: c.at, reach: REACH } } : {}), ...(!go && s.look && s.model.has(s.look) ? { from: s.model.get(s.look)! } : {}),
    }
    const r = await send('set-viewpoint', { across }), got = (r.data as { models: FoundInModel[] } | undefined)?.models ?? []
    s.key = c.key; s.look = look
    let k = 0
    return { key: c.key, sig: sigOf(c), found: c.parts.map((x) => ({ d: x.d, f: s.model.has(x.d) ? got[k++] ?? null : null })), dead: !r.ok }
  }, [s, send])

  const sync = useCallback(async (force = false): Promise<void> => {
    const c = props.current.scene
    if (!c) return
    for (const d of c.show) await open(d)
    // The decision changed while a big model was being read: the queue has another turn for it.
    if (!s.alive || sigOf(props.current.scene) !== sigOf(c)) return
    const go = force || c.key !== s.key, got = await paint(c, go)
    if (!s.alive) return
    setSeen(got)
    if (go) setMoved(false)
    props.current.onShown?.(c.key, got.found.some((x) => x.f?.drawn))
    // The viewer closes it and says nothing back: waiting for an answer would stop everything after it.
    const extra = [...s.model].slice(0, Math.max(0, s.model.size - MOST_OPEN))
    for (const [id, modelId] of extra) { void send('remove-model', { modelId }); s.model.delete(id); mark(id, null) }
  }, [s, open, paint, send, mark])

  /** The models of the next one, and the other side of this one, one at a time and only while nothing else waits. */
  const prepare = useCallback((): void => {
    const { scene, next } = props.current
    const d = [...(scene?.parts ?? []), ...(next?.parts ?? [])].map((x) => x.d).find((x) => !s.load[x] && file(x))
    const used = new Set((scene?.parts ?? []).map((x) => x.d))
    if (!d || (s.model.size >= MOST_OPEN && !used.has(d) && [...s.model.keys()].every((x) => used.has(x)))) return
    const was = s.queued
    if (!was) void enqueue(async () => { if (!s.queued) await open(d, true) }, undefined).then(() => { if (s.alive && !s.queued) prepare() })
  }, [s, enqueue, open])

  const sig = sigOf(p.scene), known = [...(p.scene?.parts ?? []), ...(p.next?.parts ?? [])].map((x) => `${x.d}:${p.files[x.d]?.id ?? p.files[x.d]}`).join()
  useEffect(() => {
    if (s.queued) return
    s.queued = true
    void enqueue(async () => { s.queued = false; await sync() }, undefined).then(() => { if (s.alive && !s.queued) prepare() })
  }, [s, enqueue, sync, prepare, sig, known])

  useImperativeHandle(ref, () => ({
    picture: () => enqueue<string | undefined>(async () => (s.key ? toJpeg((await send('screenshot')).data) : undefined), undefined),
    again: () => void enqueue(() => sync(true), undefined),
  }), [s, enqueue, send, sync])

  // What is painted is of another decision: after a moment it is covered, so that no sentence has the picture of the one before.
  const old = !!p.scene && p.scene.key !== seen?.key, [stale, setStale] = useState(true)
  useEffect(() => { if (!old) { setStale(false); return } const t = setTimeout(() => setStale(true), STALE_MS); return () => clearTimeout(t) }, [old, p.scene?.key])

  const c = p.scene, here = seen && seen.sig === sig ? seen : null, reading = c?.show.find((d) => load[d] === 'loading' || (!load[d] && p.files[d] !== null))
  const missing = c?.show.filter((d) => p.files[d] === null || load[d] === 'missing') ?? [], failed = c?.show.filter((d) => load[d] === 'failed') ?? []
  const wait = reading && !here ? v('Opening {{name}}…', { name: p.name(reading) }) : c && !here && !missing.length && !failed.length ? v('Looking for the element…') : ''
  const parts = here?.found.filter((x) => c?.show.includes(x.d)) ?? [], drawn = parts.some((x) => x.f?.drawn), asked = c?.parts.some((x) => x.ids.length)
  const trouble = [
    ...missing.map((d) => v('The file of {{name}} is not on this device.', { name: p.name(d) })), ...failed.map((d) => v('{{name}} could not be opened.', { name: p.name(d) })),
    ...(parts.some((x) => x.f?.away) ? [v('The 3D draws {{name}} out of its place, so this clash cannot be shown. It was measured with the coordinates of the file.', { name: p.name(parts.find((x) => x.f?.away)!.d) })] : []),
    ...(here && asked && !here.dead && parts.length > 0 && !drawn ? [parts.some((x) => x.f?.found) ? v('It is in this version, but it has no 3D shape to show.') : v('This element is not in this version.')] : []),
  ]
  const dead = lost || !!here?.dead, cover = dead ? t('The 3D has stopped. What you decide is saved all the same.') : missing.length + failed.length >= (c?.show.length ?? 1) ? [...new Set(trouble)].join(' ') : old && stale ? wait || [...new Set(trouble)].join(' ') : ''

  return (
    <section data-testid="review-viewer" data-key={here ? c?.key : ''} data-state={!c ? 'empty' : dead ? 'dead' : here ? 'ready' : trouble.length ? 'nothing' : 'busy'} className={`flex flex-col min-h-0 min-w-0 text-[var(--text)] ${p.className ?? ''}`}>
      <div className="relative flex-1 min-h-0 overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)]">
        <iframe ref={frame} title={t('The model')} src={src} className="absolute inset-0 w-full h-full border-0" />
        {cover && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-[13px] leading-relaxed text-[var(--text-dim)] bg-[var(--surface-2)]">
            <span className="inline-flex items-center gap-2 max-w-full">{cover === wait && <Loader2 aria-hidden size={16} className="shrink-0 motion-safe:animate-spin" />}<span className="min-w-0 [overflow-wrap:anywhere]">{cover}</span></span>
            {dead && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={p.onDead}>{t('Open the 3D again')}</Quiet>}
          </div>
        )}
        {here && !cover && moved && <button type="button" onClick={() => void enqueue(() => sync(true), undefined)} className="absolute right-2 bottom-2 min-h-[44px] sm:min-h-[32px] px-3 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] text-[12.5px] text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{t('Back to the element')}</button>}
      </div>
      <p role="status" className="m-0 pt-1.5 text-[12.5px] leading-[18px] text-[var(--text-dim)] empty:hidden">{cover ? '' : [...new Set(trouble)].join(' ') || wait}</p>
    </section>
  )
})

/** A viewer that has died is changed for another: the decisions do not depend on it. */
const ReviewViewer = forwardRef<ReviewViewerHandle, ReviewViewerProps>(function ReviewViewer(p, ref) {
  const [life, setLife] = useState(0)
  return <Scene key={life} ref={ref} {...p} onDead={() => setLife((n) => n + 1)} />
})
export default ReviewViewer
