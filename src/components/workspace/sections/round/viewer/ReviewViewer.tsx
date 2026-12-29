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
import { placingOf } from '../../../../../lib/evidence/positions'
import { localCdeStore } from '../../../../../lib/workspace/cde/store'
import { Quiet } from '../../../ui'
import { useViewer } from '../../../studio/useViewer'
import { metres } from '../clash/affected-words'
import { useW } from '../review/strings'
import { extraOpen, FOCUS_RING, hotOf, PAPER, paperOf, PATIENCE_MS, sceneSrc, toJpeg, useFrameKeys, useSceneTheme, type SceneTheme } from './scene'
import { useV } from './strings'

export interface ScenePart { /** Delivery. */ d: string; ids: string[]; /** The other ones of the same decision. */ more?: string[]; color?: string; shift?: [number, number, number] }
export interface ReviewScene {
  /** The decision: another one moves the camera. */
  key: string
  parts: ScenePart[]
  /** The deliveries on show; the other ones of `parts` are open and hidden. */
  show: string[]
  /** Metres, IFC axes: where two elements cross. */
  at?: readonly [number, number, number]
  /** With `at`: the deliveries where they did cross. It is looked at from where that was seen, and not touching any more is the good news. */
  stand?: string[]
}
export interface ReviewViewerHandle { /** What is on the screen, a JPEG data URL. */ picture(): Promise<string | undefined>; /** Goes back to the elements. */ again(): void }
export interface ReviewViewerProps {
  scene: ReviewScene | null
  /** What comes next: its models are opened meanwhile. */
  next: ReviewScene | null
  files: Readonly<Record<string, CdeFile | null | undefined>>
  name: (delivery: string) => string
  /** By delivery, the ones that somebody put in another place than the one of their file (lib/evidence/positions, signOf). */
  signs?: ReadonlyMap<string, string>
  className?: string
  /** Told every time a decision is in sight. */
  onShown?: (key: string, ok: boolean) => void
}

const REACH = 2.5, LOST_MS = 3000
/** Another decision in the same model takes less than this to be drawn: covering it before would only blink. */
const STALE_MS = 150
type Load = 'loading' | 'ready' | 'failed' | 'missing'
type Seen = { key: string; sig: string; found: Array<{ d: string; f: FoundInModel | null }>; dead: boolean; /** Of a crossing: which of the two is see-through, and how much of the picture each one has. */ how?: 'solid' | 0 | 1; share?: [number, number]; /** Drawn, but not touching where they were measured. */ apart?: boolean; /** Mended: metres of air between the two, as they are drawn. */ gap?: number }
const sigOf = (s: ReviewScene | null, theme: SceneTheme): string => (s ? `${s.key}|${s.show.join()}|${theme}` : '')

/** Of a crossing only the two on show are drawn: the ones of the other version are somewhere else. */
const asked = (c: ReviewScene): ScenePart[] => (c.at ? c.parts.filter((x) => c.show.includes(x.d)) : c.parts)
/** Bytes: a version before bigger than this is not waited for, and it is looked at from where it can. */
const STAND_MOST = 40e6

/** Everything the picture promises is in it: of a crossing, the two. */
const whole = (g: Seen, c: ReviewScene): boolean => (c.at && !c.stand ? g.found.length === asked(c).length && g.found.every((x) => x.f?.drawn && !x.f.away) : g.found.some((x) => x.f?.drawn))

const Scene = forwardRef<ReviewViewerHandle, ReviewViewerProps & { onDead: () => void }>(function Scene(p, ref) {
  const v = useV(), { t, lang } = useW(), [src] = useState(sceneSrc), { frame, ready, send } = useViewer(PATIENCE_MS)
  const [load, setLoad] = useState<Record<string, Load>>({}), [seen, setSeen] = useState<Seen | null>(null), [moved, setMoved] = useState(false), [lost, setLost] = useState(false), [wiped, setWiped] = useState<string | null>(null)
  const theme = useSceneTheme(), ring = useFrameKeys(frame, ready), props = useRef({ ...p, theme }); props.current = { ...p, theme }
  const s = useRef({
    alive: true, load: {} as Record<string, Load>, model: new Map<string, string>(), seen: new Map<string, boolean>(), made: new Set<string>(), paper: '', framed: false, queued: false, whole: false, key: null as string | null, look: null as string | null,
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

  const dress = useCallback(async (): Promise<void> => { const paper = paperOf(props.current.theme); if (s.paper !== paper) { s.paper = paper; await send('set-background', { background: paper }) } }, [s, send])
  /** Hiding or showing a model goes through all its elements: only when it changes. */
  const see = useCallback(async (id: string, visible: boolean): Promise<void> => { if (s.seen.get(id) !== visible) { s.seen.set(id, visible); await send('model-visible', { modelId: s.model.get(id), visible }) } }, [s, send])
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
    s.framed = true
    const placing = placingOf(props.current.signs?.get(id))
    if (placing) await send('place-model', { modelId: r.modelId, placing })
    s.model.set(id, r.modelId); s.seen.set(id, true)
    await dress()
    if (quiet) await see(id, false)
    mark(id, 'ready')
    return true
  }, [s, send, mark, dress, see])

  const askOf = useCallback((c: ReviewScene): AcrossModels => {
    const to = (l: readonly ScenePart[]): AcrossModels['models'] => l.filter((x) => s.model.has(x.d)).map((x) => ({ modelId: s.model.get(x.d)!, globalIds: x.ids, color: x.color ?? hotOf(props.current.theme), ...(x.more ? { more: x.more } : {}), ...(x.shift ? { shift: x.shift } : {}) }))
    const was = c.stand ? c.parts.filter((x) => c.stand!.includes(x.d)) : [], stand = was.length === 2 && was.every((x) => s.model.has(x.d)), other = !c.at ? [] : to(stand ? was : c.parts.filter((x) => !c.show.includes(x.d)))
    return {
    models: to(asked(c)), ...(other.length ? { other: { models: other, stand } } : {}), look: s.model.get(c.show.find((d) => s.model.has(d)) ?? '') ?? '',
    theme: props.current.theme, ...(c.at ? { around: { at: c.at, reach: REACH } } : {}),
  } }, [s])
  const paint = useCallback(async (c: ReviewScene, go: boolean): Promise<Seen> => {
    const here = c.parts.filter((x) => s.model.has(x.d)), look = c.show.find((d) => s.model.has(d))
    const none = c.parts.map((x) => ({ d: x.d, f: null }))
    if (!look) return { key: c.key, sig: sigOf(c, props.current.theme), found: none, dead: false }
    await dress()
    for (const x of here) { const m = s.model.get(x.d)!; s.model.delete(x.d); s.model.set(x.d, m) }
    for (const id of [...s.model.keys()]) await see(id, c.show.includes(id))
    const across: AcrossModels = { ...askOf(c), ...(!go && s.look && s.model.has(s.look) ? { from: s.model.get(s.look)! } : {}) }
    const r = await send('set-viewpoint', { across }), data = r.data as { models: FoundInModel[] } & Pick<Seen, 'how' | 'share' | 'apart' | 'gap'> | undefined, got = data?.models ?? []
    s.key = c.key; s.look = look
    let k = 0
    return { key: c.key, sig: sigOf(c, props.current.theme), found: asked(c).map((x) => ({ d: x.d, f: s.model.has(x.d) ? got[k++] ?? null : null })), dead: !r.ok, how: data?.how, share: data?.share, apart: data?.apart, gap: data?.gap }
  }, [s, send, askOf, dress, see])

  const sync = useCallback(async (force = false): Promise<void> => {
    const c = props.current.scene
    if (!c) return
    // What is painted is of the decision before: it goes at once, and the building stays while the new one is looked for.
    if (s.key !== null && c.key !== s.key && !s.made.has(c.key)) { s.key = null; const r = await send('set-viewpoint', { across: { models: [], look: '', wipe: true } satisfies AcrossModels }); if (!s.alive) return; if (r.ok) setWiped(c.key) }
    for (const d of c.show) await open(d)
    if (c.key !== s.key) for (const d of c.stand ?? []) if ((file(d)?.size ?? Infinity) <= STAND_MOST) await open(d, true)
    // The decision changed while a big model was being read: the queue has another turn for it.
    if (!s.alive || props.current.scene?.key !== c.key || props.current.scene.show.join() !== c.show.join()) return
    const go = force || c.key !== s.key, got = await paint(c, go)
    if (!s.alive) return
    s.whole = whole(got, c); setSeen(got)
    if (go) setMoved(false)
    props.current.onShown?.(c.key, s.whole)
    // The viewer closes it and says nothing back: waiting for an answer would stop everything after it.
    for (const id of extraOpen([...s.model], (x) => file(x)?.size ?? 0)) { void send('remove-model', { modelId: s.model.get(id) }); s.model.delete(id); s.seen.delete(id); mark(id, null) }
  }, [s, open, paint, send, mark])

  /** The models of the next one, and the other side of this one, one at a time and only while nothing else waits. */
  const prepare = useCallback((): void => {
    const { scene, next } = props.current
    const d = [...(scene?.parts ?? []), ...(next?.parts ?? [])].map((x) => x.d).find((x) => !s.load[x] && file(x))
    const used = new Set((scene?.parts ?? []).map((x) => x.d))
    // Everything is open: what is left is to choose where to look from.
    const made = !d && next?.at && !s.made.has(next.key) && next.parts.every((x) => s.model.has(x.d)) ? next : null
    if (made && !s.queued) { s.made.add(made.key); void enqueue(async () => { if (!s.queued) await send('set-viewpoint', { across: { ...askOf(made), prepare: true } }); else s.made.delete(made.key) }, undefined) }
    if (!d || (!used.has(d) && extraOpen([...s.model, [d, '']], (x) => file(x)?.size ?? 0).some((x) => used.has(x)))) return
    const was = s.queued
    if (!was) void enqueue(async () => { if (!s.queued) await open(d, true) }, undefined).then(() => { if (s.alive && !s.queued) prepare() })
  }, [s, enqueue, open, send, askOf])

  const sig = sigOf(p.scene, theme), known = [...(p.scene?.parts ?? []), ...(p.next?.parts ?? [])].map((x) => `${x.d}:${p.files[x.d]?.id ?? p.files[x.d]}`).join()
  useEffect(() => {
    if (s.queued) return
    s.queued = true
    void enqueue(async () => { s.queued = false; await sync() }, undefined).then(() => { if (s.alive && !s.queued) prepare() })
  }, [s, enqueue, sync, prepare, sig, known])

  useImperativeHandle(ref, () => ({
    // Of the decision there is now, also when the page has gone on to the next one before its turn.
    picture: () => { const want = props.current.scene; return enqueue<string | undefined>(async () => {
      if (!want) return undefined
      for (const d of want.show) await open(d)
      const other = s.key !== want.key || !s.whole, got = other ? await paint(want, true) : null
      if (!s.alive || (got ? !whole(got, want) : !s.whole)) return undefined
      const url = await toJpeg((await send('screenshot', { paper: PAPER, models: want.show.flatMap((d) => s.model.get(d) ?? []) })).data)
      if (other && s.alive && props.current.scene) await sync(true)
      return url
    }, undefined) },
    again: () => void enqueue(() => sync(true), undefined),
  }), [s, enqueue, send, sync, open, paint])

  // What is painted is of another decision: after a moment it is covered, so that no sentence has the picture of the one before.
  const old = !!p.scene && p.scene.key !== seen?.key, [stale, setStale] = useState(true)
  useEffect(() => { if (!old) { setStale(false); return } const t = setTimeout(() => setStale(true), STALE_MS); return () => clearTimeout(t) }, [old, p.scene?.key])

  const c = p.scene, here = seen && seen.sig === sig ? seen : null, reading = c?.show.find((d) => load[d] === 'loading' || (!load[d] && p.files[d] !== null))
  const missing = c?.show.filter((d) => p.files[d] === null || load[d] === 'missing') ?? [], failed = c?.show.filter((d) => load[d] === 'failed') ?? []
  const wait = reading && !here ? v('Opening {{name}}…', { name: p.name(reading) }) : c && !here && !missing.length && !failed.length ? v('Looking for the element…') : ''
  const parts = here?.found.filter((x) => c?.show.includes(x.d)) ?? [], drawn = parts.some((x) => x.f?.drawn), some = c?.parts.some((x) => x.ids.length)
  const trouble = [
    ...missing.map((d) => v('The file of {{name}} is not on this device.', { name: p.name(d) })), ...failed.map((d) => v('{{name}} could not be opened.', { name: p.name(d) })),
    ...(!c?.stand && parts.some((x) => x.f?.away) ? [v('The 3D draws {{name}} out of its place, so this clash cannot be shown. It was measured with the coordinates of the file.', { name: p.name(parts.find((x) => x.f?.away)!.d) })] : []),
    ...(here && c?.at && drawn ? parts.filter((x) => !x.f?.drawn).map((x) => v(x.f?.found ? 'Only one of the two can be seen: the one of {{name}} has no 3D shape.' : 'Only one of the two can be seen: the other is not in {{name}}.', { name: p.name(x.d) })) : []),
    ...(here && some && !here.dead && parts.length > 0 && !drawn ? [parts.some((x) => x.f?.found) ? v('It is in this version, but it has no 3D shape to show.') : v('This element is not in this version.')] : []),
  ]
  const dead = lost || !!here?.dead, cover = dead ? t('The 3D has stopped. What you decide is saved all the same.') : missing.length + failed.length >= (c?.show.length ?? 1) ? [...new Set(trouble)].join(' ') : old && stale ? wait || [...new Set(trouble)].join(' ') : ''
  // The building is there without anything painted: nothing false to cover.
  const bare = !!cover && !!wait && !dead && wiped === c?.key, hides = cover && !bare
  const says = here?.how === 0 || here?.how === 1 ? c?.parts[here.how] : undefined

  return (
    <section data-testid="review-viewer" data-key={here ? c?.key : ''} data-how={here?.how} data-apart={here?.apart || undefined} data-share={here?.share?.map((x) => x.toFixed(4)).join()} data-state={!c ? 'empty' : dead ? 'dead' : here ? (c.at && !c.stand && !s.whole ? 'part' : 'ready') : trouble.length ? 'nothing' : 'busy'} className={`flex flex-col min-h-0 min-w-0 text-[var(--text)] ${p.className ?? ''}`}>
      <div className="relative flex-1 min-h-0 scroll-mt-[80px] scroll-mb-[calc(var(--bar,0px)+72px)] lg:scroll-mb-4 overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)]">
        <iframe ref={frame} title={t('The model')} src={src} className="absolute inset-0 w-full h-full border-0" />
        {ring && <span aria-hidden className={`${FOCUS_RING} z-[1]`} />}
        {hides && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-[13px] leading-relaxed text-[var(--text-dim)] bg-[var(--surface-2)]">
            <span className="inline-flex items-center gap-2 max-w-full">{cover === wait && <Loader2 aria-hidden size={16} className="shrink-0 motion-safe:animate-spin" />}<span className="min-w-0 [overflow-wrap:anywhere]">{cover}</span></span>
            {dead && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={p.onDead}>{t('Open the 3D again')}</Quiet>}
          </div>
        )}
        {here && !hides && moved && <button type="button" onClick={() => void enqueue(() => sync(true), undefined)} className="absolute right-2 bottom-2 min-h-[44px] sm:min-h-[32px] px-3 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] text-[12.5px] text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{t('Back to the element')}</button>}
      </div>
      <p role="status" className="m-0 pt-1.5 min-h-[24px] text-[12.5px] leading-[18px] text-[var(--text-dim)]">{hides ? '' : [...new Set(trouble)].join(' ') || wait || (here?.apart && !c?.stand ? v('As they are drawn here, the two do not touch at this point: look at it before you decide.') : here?.gap && c?.stand ? v('Between the two there are now {{d}}, at the nearest point.', { d: metres(here.gap, lang) }) : says ? v('The one of {{name}} is see-through here: it would hide the other.', { name: p.name(says.d) }) : '')}</p>
    </section>
  )
})

/** A viewer that has died is changed for another: the decisions do not depend on it. */
const ReviewViewer = forwardRef<ReviewViewerHandle, ReviewViewerProps>(function ReviewViewer(p, ref) {
  const [life, setLife] = useState(0)
  return <Scene key={life} ref={ref} {...p} onDead={() => setLife((n) => n + 1)} />
})
export default ReviewViewer
