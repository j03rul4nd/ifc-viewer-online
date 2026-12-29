// One clash: the two elements in two colours, each in its own model, and the
// rest of both models faded. Going to the next one is the screen's job (`clash`
// is an index of the run). The models are opened when a clash needs them and
// stay open, so going through a cause reads each file once.
// Same rules as RoundViewer: one queue, nothing after closing, no camera flights.

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { AcrossModels, FoundInModel } from '../../../../../lib/embed-viewpoint'
import type { CdeFile } from '../../../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../../../lib/workspace/cde/store'
import type { ClashElement, ClashRun } from '../../../../../lib/workspace/round-clash/types'
import type { CameraViewpoint } from '../../../../../types'
import { useViewer } from '../../../studio/useViewer'
import { classText, elementText, sideText, useClashT } from './clash-strings'
import { CLASH_COLORS } from './colors'
import { endsInOrder, restOf } from './ends'
import { extraOpen, FOCUS_RING, PAPER, paperOf, PATIENCE_MS, sceneSrc, toJpeg, useFrameKeys, useSceneTheme } from './scene'
import { useV } from './strings'

export interface ClashViewerHandle { /** A JPEG data URL of one clash; undefined when it could not be shown. */ shoot(clash: number): Promise<string | undefined> }
export interface ClashViewerProps {
  run: ClashRun
  /** The kept file of each side, by delivery id. */
  files: Readonly<Record<string, CdeFile | undefined>>
  /** Index in `run.clashes`; null shows nothing yet. */
  clash: number | null
  className?: string
  onReady?: () => void
}

/** Further than this from where it was measured, metres, it is drawn somewhere else. */
const REACH = 2.5

type Load = 'loading' | 'ready' | 'failed' | 'missing'
interface Shown { at: number; ok: boolean; found: Array<FoundInModel | null>; how?: 'solid' | 0 | 1; share?: [number, number]; apart?: boolean }

const ClashScene = forwardRef<ClashViewerHandle, ClashViewerProps>(function ClashScene(p, ref) {
  const v = useV(), tr = useClashT(), [src] = useState(sceneSrc)
  const { frame, ready, send } = useViewer(PATIENCE_MS)
  const [load, setLoad] = useState<Record<string, Load>>({})
  const [shown, setShown] = useState<Shown | null>(null)
  const [busy, setBusy] = useState(false)
  const theme = useSceneTheme(), ring = useFrameKeys(frame, ready), props = useRef({ ...p, theme }); props.current = { ...p, theme }
  const s = useRef({
    alive: true, load: {} as Record<string, Load>, model: new Map<string, string>(), seen: new Map<string, boolean>(), paper: '', framed: false, told: false, queued: false,
    chain: Promise.resolve() as Promise<unknown>, open: (() => {}) as () => void, opened: null as Promise<void> | null,
  }).current
  s.opened ??= new Promise<void>((r) => { s.open = r })
  useEffect(() => {
    s.alive = true
    return () => { s.alive = false; setTimeout(() => { if (!s.alive) s.open() }) }
  }, [s])
  useEffect(() => { if (ready) s.open() }, [ready, s])

  const enqueue = useCallback(<T,>(run: () => Promise<T>, closed: T): Promise<T> => {
    const mine = s.chain.then(async () => { await s.opened; return s.alive ? run() : closed }).catch(() => closed)
    s.chain = mine
    return mine
  }, [s])
  const mark = useCallback((id: string, to: Load | null): void => {
    if (to) s.load[id] = to; else delete s.load[id]
    if (s.alive) setLoad({ ...s.load })
  }, [s])

  const open = useCallback(async (id: string): Promise<boolean> => {
    if (s.load[id]) return s.load[id] === 'ready'
    mark(id, 'loading')
    const file = props.current.files[id], bytes = file && await (await localCdeStore.getBlob(file.id).catch(() => null))?.arrayBuffer().catch(() => null)
    if (!s.alive) return false
    if (!bytes) { mark(id, 'missing'); return false }
    const r = await send('load-bytes', { name: file.name, bytes, ...(s.framed ? { frame: false } : {}) }, [bytes])
    if (!s.alive) return false
    if (!r.ok || !r.modelId) { mark(id, 'failed'); return false }
    s.framed = true
    // Where it was measured, which may not be where its file says.
    const { run } = props.current, place = run.seats?.[run.sides.findIndex((x) => x.deliveryId === id)]?.p
    if (place) await send('place-model', { modelId: r.modelId, placing: place })
    s.model.set(id, r.modelId); s.seen.set(id, true)
    mark(id, 'ready')
    return true
  }, [s, send, mark])

  /** Puts one clash on screen. */
  const show = useCallback(async (at: number): Promise<Shown> => {
    const { run } = props.current, c = run.clashes[at], ends = endsInOrder(run, at), ids = ends.map((e) => run.sides[e.d].deliveryId)
    for (const id of new Set(ids)) await open(id)
    const none: Shown = { at, ok: false, found: [null, null] }
    if (!s.alive) return none
    // The ones of this clash are the newest in the list; what is over goes.
    for (const id of ids) { const m = s.model.get(id); if (m) { s.model.delete(id); s.model.set(id, m) } }
    for (const id of extraOpen([...s.model], (x) => props.current.files[x]?.size ?? 0)) { void send('remove-model', { modelId: s.model.get(id) }); s.model.delete(id); s.seen.delete(id); mark(id, null) }
    for (const [id, modelId] of s.model) if (s.seen.get(id) !== ids.includes(id)) { s.seen.set(id, ids.includes(id)); await send('model-visible', { modelId, visible: ids.includes(id) }) }
    const { theme } = props.current, paper = paperOf(theme), more = restOf(run, at)
    if (s.paper !== paper) { s.paper = paper; await send('set-background', { background: paper }) }
    const sides = ends.map((e, i) => ({ e, model: s.model.get(ids[i]), color: CLASH_COLORS[i], more: more[i] })).filter((x): x is { e: ClashElement; model: string; color: typeof CLASH_COLORS[number]; more: string[] } => !!x.model)
    if (!sides.length) return none
    const across: AcrossModels = { models: sides.map((x) => ({ modelId: x.model, globalIds: x.e.g ? [x.e.g] : [], color: x.color, ...(x.more.length ? { more: x.more } : {}) })), look: sides[0].model, theme, around: { at: c.at, reach: REACH } }
    const r = await send('set-viewpoint', { across }), data = r.data as { models: FoundInModel[] } & Pick<Shown, 'how' | 'share' | 'apart'> | undefined, got = data?.models ?? []
    let k = 0
    const found = ids.map((id) => (s.model.has(id) ? got[k++] ?? null : null))
    // Drawn somewhere else than where it was measured (web-ifc streams a few files wrong): not a picture of this clash.
    return { at, ok: r.ok && found.some((f) => f?.drawn) && !found.some((f) => f?.away), found, how: data?.how, share: data?.share, apart: data?.apart }
  }, [s, send, open, mark])

  useEffect(() => {
    if (s.queued) return
    s.queued = true
    void enqueue(async () => {
      s.queued = false
      const at = props.current.clash
      if (at === null || !props.current.run.clashes[at]) return
      const got = await show(at)
      if (!s.alive) return
      setShown(got)
      if (!s.told) { s.told = true; props.current.onReady?.() }
    }, undefined)
  }, [s, enqueue, show, p.clash, p.run, theme])

  useImperativeHandle(ref, () => ({
    shoot: (at) => enqueue<string | undefined>(async () => {
      if (!props.current.run.clashes[at]) return undefined
      setBusy(true)
      try {
        const cam = (await send('get-camera')).data as CameraViewpoint | null | undefined, got = await show(at)
        const url = got.ok && got.found.every((f) => f?.drawn) && s.alive ? await toJpeg((await send('screenshot', { paper: PAPER, models: endsInOrder(props.current.run, at).flatMap((e) => s.model.get(props.current.run.sides[e.d].deliveryId) ?? []) })).data) : undefined
        const was = props.current.clash
        if (s.alive && was !== null && was !== at) await show(was)
        if (s.alive && was !== null && cam) await send('look-at', { position: cam.position, target: cam.target, animate: false })
        return s.alive ? url : undefined
      } finally { if (s.alive) setBusy(false) }
    }, undefined),
  }), [s, enqueue, show, send])

  // ── What it says ────────────────────────────────────────────────────────────
  const c = p.clash === null ? undefined : p.run.clashes[p.clash], both = c ? endsInOrder(p.run, p.clash!) : []
  const idOf = (e: ClashElement): string => p.run.sides[e.d]?.deliveryId ?? '', fileName = (e: ClashElement): string => p.run.sides[e.d]?.fileName ?? ''
  const reading = both.find((e) => load[idOf(e)] === 'loading' || (!load[idOf(e)] && !shown))
  const here = shown && shown.at === p.clash ? shown : null
  // Between two clashes of the same models only the camera goes, and it is quick. If it is not, the picture of the other one is covered.
  const [stale, setStale] = useState(false), old = !!c && !here
  useEffect(() => { if (!old) { setStale(false); return } const t = setTimeout(() => setStale(true), 150); return () => clearTimeout(t) }, [old, p.clash])
  const trouble = both.flatMap((e, i) => {
    const l = load[idOf(e)]
    if (l === 'missing') return [v('The file of {{name}} is not on this device.', { name: sideText(p.run, e.d, tr) })]
    if (l === 'failed') return [v('{{name}} could not be opened.', { name: fileName(e) })]
    const f = here?.found[i]
    if (f?.away) return [v('The 3D draws {{name}} out of its place, so this clash cannot be shown. It was measured with the coordinates of the file.', { name: fileName(e) })]
    return f && !f.found ? [v('Not found in its model: {{name}}', { name: elementText(e) })] : f && !f.drawn && here?.ok ? [v('Only one of the two can be seen: the one of {{name}} has no 3D shape.', { name: sideText(p.run, e.d, tr) })] : []
  })
  const wait = busy ? v('Taking the pictures…') : reading ? v('Opening {{name}}…', { name: fileName(reading) }) : c && !here ? v('Looking for the element…') : ''
  const nothing = !!here && !here.ok, through = here?.ok && (here.how === 0 || here.how === 1) ? both[here.how] : undefined
  const cover = busy || (reading && wait) || (c && !shown) || (old && stale) ? wait : nothing ? [...new Set(trouble)].join(' ') || v('It is in this version, but it has no 3D shape to show.') : ''
  const said = [...new Set(trouble)].join(' ') || wait || (here?.ok && here.apart ? v('As they are drawn here, the two do not touch at this point: look at it before you decide.') : through ? v('The one of {{name}} is see-through here: it would hide the other.', { name: sideText(p.run, through.d, tr) }) : '')

  return (
    <section className={`flex flex-col min-h-0 min-w-0 text-[var(--text)] ${p.className ?? ''}`} data-testid="clash-viewer" data-clash={here?.at ?? ''} data-how={here?.how} data-share={here?.share?.map((x) => x.toFixed(4)).join()} data-state={!c ? 'empty' : wait ? 'busy' : nothing ? 'nothing' : 'ready'}>
      <ul aria-label={v('The clash')} className="m-0 p-0 pb-2 list-none grid gap-1.5 sm:grid-cols-2">
        {both.map((e, i) => (
          <li key={i} className="flex items-start gap-2 min-w-0 text-[13px] leading-[18px]">
            {/* A shape as well as a colour. */}
            <span aria-hidden className={`mt-[3px] shrink-0 w-3 h-3 border border-[var(--border-control)] ${i ? 'rounded-full' : 'rounded-[2px]'}`} style={{ background: CLASH_COLORS[i] }} />
            <span className="min-w-0">
              <span className="block break-words font-medium">{elementText(e) || classText(tr.lang, e.c, 'label')}</span>
              <span className="block break-words text-[12px] text-[var(--text-dim)]">{[classText(tr.lang, e.c, 'label'), sideText(p.run, e.d, tr), e.s].filter(Boolean).join(' · ')}</span>
            </span>
          </li>
        ))}
      </ul>
      {/* What the picture already says in its place is said once: here only to who does not see it. */}
      <p role="status" className={said === cover ? 'sr-only' : 'm-0 pb-1 min-h-[18px] text-[12.5px] leading-[18px] text-[var(--text-dim)] empty:hidden'}>{said}</p>
      <div className="relative flex-1 min-h-[260px] scroll-my-[80px] overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)]">
        <iframe ref={frame} title={v('The clash')} src={src} className="absolute inset-0 w-full h-full border-0" />
        {ring && <span aria-hidden className={`${FOCUS_RING} z-[1]`} />}
        {(cover || !c) && (
          <div aria-hidden className="absolute inset-0 grid place-items-center p-6 text-center text-[13px] text-[var(--text-dim)] bg-[var(--surface-2)]">
            <span className="inline-flex items-center gap-2 max-w-full">{!nothing && !!cover && <Loader2 size={16} className="shrink-0 motion-safe:animate-spin" />}<span className="min-w-0 break-words">{cover}</span></span>
          </div>
        )}
      </div>
    </section>
  )
})

/** Another run is another scene: its files can be other versions. */
const ClashViewer = forwardRef<ClashViewerHandle, ClashViewerProps>(function ClashViewer(p, ref) {
  return <ClashScene key={`${p.run.id}|${p.run.sides.map((s) => s.deliveryId).join()}`} ref={ref} {...p} />
})
export default ClashViewer
