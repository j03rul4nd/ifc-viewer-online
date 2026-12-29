// One element before and after, from the same camera. One embedded viewer holds
// the two versions and shows one at a time: the newest opens first, the one
// before only when somebody asks for it, for a deleted element or for a picture.
// Both usually have the same file name and the same GlobalIds, so everything
// that is painted, counted or framed says which of the two models it is about
// (`across` in lib/embed-viewpoint). Everything that touches the scene goes
// through one queue: a picture never catches the scene half way.

import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { CdeFile } from '../../../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../../../lib/workspace/cde/store'
import type { AcrossModels, FoundInModel } from '../../../../../lib/embed-viewpoint'
import type { CameraViewpoint } from '../../../../../types'
import { useViewer } from '../../../studio/useViewer'
import { opens } from './first-look'
import { GROUP_ICON, KIND_GROUP, kindColour, type ShownKind } from '../../../../../lib/compare/revision-view'
import { useRoundText } from '../useRoundText'
import { changeInk, FOCUS_RING, hotOf, PAPER, paperOf, PATIENCE_MS, sceneSrc, toJpeg, useFrameKeys, useSceneTheme } from './scene'
import { useV } from './strings'

export interface RoundTarget { now: string[]; before: string[]; /** What happened to it, when that is why it is looked at. */ change?: ShownKind }
export interface RoundViewerHandle { shoot(t: RoundTarget): Promise<{ before?: string; after?: string }> }
export type RoundSideName = 'before' | 'after'
export interface RoundViewerProps {
  before: { file: CdeFile; label: string } | null
  after: { file: CdeFile; label: string } | null
  target: RoundTarget | null
  side: RoundSideName
  onSide: (s: RoundSideName) => void
  shift: [number, number, number] | null
  className?: string
  onReady?: () => void
}

type Load = 'idle' | 'loading' | 'ready' | 'failed' | 'missing'
type Seen = Record<RoundSideName, FoundInModel | null>
const SIDES: readonly RoundSideName[] = ['before', 'after']
const NOTHING: Seen = { before: null, after: null }
const idsOf = (t: RoundTarget | null, s: RoundSideName): string[] => (t ? (s === 'after' ? t.now : t.before) : [])
const keyOf = (t: RoundTarget | null): string => (t ? `${t.now.join()}|${t.before.join()}|${t.change ?? ''}` : '')

const Scene = forwardRef<RoundViewerHandle, RoundViewerProps>(function Scene(p, ref) {
  const v = useV(), text = useRoundText(), group = useId(), [src] = useState(sceneSrc)
  const { frame, ready, send } = useViewer(PATIENCE_MS)
  const [load, setLoad] = useState<Record<RoundSideName, Load>>({ before: p.before ? 'idle' : 'missing', after: p.after ? 'idle' : 'missing' })
  /** What was found, for the target it was looked for. */
  const [seen, setSeen] = useState<{ key: string; seen: Seen }>({ key: '', seen: NOTHING })
  const [busy, setBusy] = useState<'pictures' | null>(null)

  /** The second version is about to land in the scene: for a moment both would be seen. */
  const [landing, setLanding] = useState(false)
  /** The scene as it was, on top while the versions take turns under it: what the person looks at never blinks. */
  const [still, setStill] = useState<string | null>(null)

  const theme = useSceneTheme(), ring = useFrameKeys(frame, ready), props = useRef({ ...p, theme }); props.current = { ...p, theme }
  const s = useRef({
    alive: true,
    load: { ...load },
    model: {} as Partial<Record<RoundSideName, string>>,
    /** The version the camera is placed for, and the target it went to. */
    at: null as RoundSideName | null, target: null as string | null,
    told: false, queued: false,
    paper: '',
    chain: Promise.resolve() as Promise<unknown>,
    open: (() => {}) as () => void,
    opened: null as Promise<void> | null,
  }).current
  s.opened ??= new Promise<void>((r) => { s.open = r })
  /** Until the model is on the screen, or there is nothing to show. */
  const shown = useRef<(() => void) | null>(null)
  useEffect(() => { shown.current = opens(); return () => shown.current?.() }, [])

  useEffect(() => {
    s.alive = true
    // Whoever still waits for the viewer is let go, unless React only mounts twice (development).
    return () => { s.alive = false; setTimeout(() => { if (!s.alive) s.open() }) }
  }, [s])
  useEffect(() => { if (ready) s.open() }, [ready, s])

  /** One thing at a time. After closing, nothing runs any more. */
  const enqueue = useCallback(<T,>(run: () => Promise<T>, closed: T): Promise<T> => {
    const mine = s.chain.then(async () => { await s.opened; return s.alive ? run() : closed }).catch(() => closed)
    s.chain = mine
    return mine
  }, [s])

  const mark = useCallback((side: RoundSideName, to: Load): void => {
    s.load[side] = to
    if (s.alive) { setLoad({ ...s.load }); setLanding(false); if (to !== 'loading') setStill(null) }
  }, [s])
  useEffect(() => {
    const onMsg = (e: MessageEvent): void => {
      const d = e.data as { source?: string; type?: string; phase?: string } | null
      if (e.source === frame.current?.contentWindow && e.origin === location.origin && d?.source === 'ifc-validator' && d.type === 'model-progress' && d.phase === 'uploading' && s.at) setLanding(true)
    }
    addEventListener('message', onMsg)
    return () => removeEventListener('message', onMsg)
  }, [s, frame])

  /** Shows one version and hides the other. Filters are put back by the viewer, so rooms stay hidden. */
  const only = useCallback(async (side: RoundSideName): Promise<void> => {
    for (const x of [side, side === 'before' ? 'after' : 'before'] as const) {
      const modelId = s.model[x]
      if (modelId) await send('model-visible', { modelId, visible: x === side })
    }
  }, [s, send])

  const freeze = useCallback(async (): Promise<void> => {
    const url = await toJpeg((await send('screenshot')).data)
    if (s.alive) setStill(url ?? null)
  }, [s, send])

  const dress = useCallback(async (): Promise<void> => { const paper = paperOf(props.current.theme); if (s.paper !== paper) { s.paper = paper; await send('set-background', { background: paper }) } }, [s, send])
  const open = useCallback(async (side: RoundSideName): Promise<boolean> => {
    if (s.load[side] !== 'idle') return s.load[side] === 'ready'
    const file = props.current[side]!.file
    mark(side, 'loading')
    const bytes = await (await localCdeStore.getBlob(file.id).catch(() => null))?.arrayBuffer().catch(() => null)
    if (!s.alive) return false
    if (!bytes) { mark(side, 'missing'); return false }
    if (s.at) await freeze()
    const r = await send('load-bytes', { name: file.name, bytes, ...(s.at ? { frame: false } : {}) }, [bytes])
    if (!s.alive) return false
    if (!r.ok || !r.modelId) { mark(side, 'failed'); return false }
    const first = !s.at
    s.model[side] = r.modelId
    if (first) {
      await dress()
      await send('view', { preset: 'iso', scope: 'all', fill: 0.8, animate: false })
      s.at = side
    } else await only(s.at!)
    mark(side, 'ready')
    return true
  }, [s, send, mark, only, freeze, dress])

  const across = useCallback(async (t: RoundTarget | null, look: RoundSideName, how: Pick<AcrossModels, 'refit'> & { keep?: boolean }): Promise<Seen> => {
    const here = SIDES.filter((x) => s.model[x])
    const q: AcrossModels = {
      models: here.map((x) => ({ modelId: s.model[x]!, globalIds: idsOf(t, x), color: t?.change ? changeInk(t.change, props.current.theme) : hotOf(props.current.theme), ...(x === 'before' && props.current.shift ? { shift: props.current.shift } : {}) })),
      look: s.model[look]!, theme: props.current.theme,
      ...(how.keep && s.at ? { from: s.model[s.at]!, refit: how.refit } : {}),
    }
    const r = await send('set-viewpoint', { across: q })
    if (r.ok) s.at = look
    const got = (r.data as { models: FoundInModel[] } | undefined)?.models ?? []
    return { before: got.find((m) => m.modelId === s.model.before) ?? null, after: got.find((m) => m.modelId === s.model.after) ?? null }
  }, [s, send])

  /** Makes the scene what the props say now. */
  const sync = useCallback(async (): Promise<void> => {
    const { side, target } = props.current, key = keyOf(target)
    const tell = (): void => { if (!s.told && s.at) { s.told = true; props.current.onReady?.() } }
    if (s.load.after === 'idle') await open('after')
    const had = s.load.before === 'ready'
    // Asked for, or the only place where the element is, or the only version that opened.
    if (side === 'before' || (target && !target.now.length && target.before.length) || s.load.after !== 'ready') await open('before')
    if (!s.alive) return
    if (!s.model[side]) { tell(); return }
    await dress()
    if (s.at !== side) await only(side)
    let now = await across(target, side, { keep: key === s.target || !target, refit: !had && s.load.before === 'ready' })
    // The list says it is here and it is not: the version before can still say where it was.
    if (target?.before.length && !now.after?.drawn && s.load.before === 'idle' && await open('before')) now = await across(target, side, {})
    s.target = key
    if (s.alive) { setSeen({ key, seen: now }); tell() }
  }, [s, open, only, across, dress])

  useEffect(() => { if (load.after !== 'idle' && load.after !== 'loading') shown.current?.() }, [load.after])

  const key = keyOf(p.target)
  useEffect(() => {
    if (s.queued) return
    s.queued = true
    void enqueue(async () => { s.queued = false; await sync() }, undefined)
  }, [s, enqueue, sync, p.side, key, theme])

  useImperativeHandle(ref, () => ({
    shoot: (t) => enqueue<{ before?: string; after?: string }>(async () => {
      for (const x of ['after', 'before'] as const) await open(x)
      const here = SIDES.filter((x) => s.model[x]), out: { before?: string; after?: string } = {}
      if (!s.alive || !here.length) return {}
      await freeze()
      setBusy('pictures')
      try {
        const cam = (await send('get-camera')).data as CameraViewpoint | null | undefined, was = s.at!
        for (const x of here) {
          await only(x)
          const got = await across(t, x, {})
          // Nothing to point at: no picture is better than one of somewhere else.
          if (!got.before?.drawn && !got.after?.drawn) break
          const url = await toJpeg((await send('screenshot', { paper: PAPER, models: [s.model[x]!] })).data)
          if (url) out[x] = url
        }
        if (!s.alive) return {}
        // Back to what the person was looking at.
        await only(was)
        if (cam) await send('look-at', { position: cam.position, target: cam.target, animate: false })
        s.at = was
        await across(props.current.target, was, { keep: !props.current.target || keyOf(props.current.target) === s.target })
        return s.alive ? out : {}
      } finally { if (s.alive) { setBusy(null); setStill(null) } }
    }, {}),
  }), [s, enqueue, open, only, across, send, freeze])

  // ── What it says ────────────────────────────────────────────────────────────
  const mine = p[p.side], state = load[p.side], got = seen.seen[p.side]
  const opening = SIDES.find((x) => load[x] === 'loading') ?? (state === 'idle' ? p.side : undefined)
  const what = opening && p[opening] ? `${p[opening]!.label} · ${p[opening]!.file.name}` : ''
  const wait = busy === 'pictures' ? v('Taking the pictures…') : opening ? v('Opening {{name}}…', { name: what }) : ''
  const wrong = state === 'missing' ? v('The file of this version is not on this device.') : state === 'failed' ? v('{{name}} could not be opened.', { name: mine?.file.name ?? '' }) : ''
  const asked = p.target ? new Set([...p.target.now, ...p.target.before]).size : 0
  const several = !!p.target && Math.max(p.target.now.length, p.target.before.length) > 1
  let found = ''
  if (asked && state === 'ready' && got && seen.key === key) {
    // The comparison read it in the file: what is not in the scene has no shape.
    if (!got.found && idsOf(p.target, p.side).length) found = v(several ? 'They are in this version, but they have no 3D shape to show.' : 'It is in this version, but it has no 3D shape to show.')
    else if (!got.found) found = v(several ? 'None of these elements is in this version.' : 'This element is not in this version.')
    else if (!got.drawn) found = v('It is in this version, but it has no 3D shape to show.')
    else if (got.found < got.of) found = v('Elements found in this version: {{found}} of {{of}}', { found: got.found, of: got.of })
  }
  if (asked && state === 'ready' && seen.key !== key) found = v('Looking for the element…')
  // The scene stays in sight while the other version is read; only its landing and the pictures are covered.
  const cover = wrong || (state !== 'ready' || busy || (landing && opening) ? wait : '')

  return (
    <section className={`flex flex-col min-h-0 min-w-0 text-[var(--text)] ${p.className ?? ''}`} data-testid="round-viewer" data-state={state} data-side={p.side}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pb-2">
        {/* The first version has no other side: nothing to choose. */}
        {p.before && <div role="radiogroup" aria-label={v('Version shown')} className="grid grid-cols-2 w-full sm:w-auto rounded-[8px] border border-[var(--border-control)] p-[3px]">
          {SIDES.map((x) => (
            <label key={x} className={`relative min-w-0 ${p[x] ? 'cursor-pointer' : 'opacity-50'}`}>
              <input type="radio" name={group} value={x} checked={p.side === x} disabled={!p[x]} onChange={() => p.onSide(x)} className="peer absolute inset-0 w-full h-full m-0 opacity-0 cursor-[inherit]" />
              <span className="flex items-center justify-center gap-1.5 min-w-0 h-11 sm:h-8 px-3 rounded-[6px] text-[13px] text-[var(--text-dim)] peer-checked:bg-[var(--surface-2)] peer-checked:shadow-[inset_0_0_0_1px_var(--border-control)] peer-checked:text-[var(--text)] peer-checked:font-semibold peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--accent)]">
                <span className="shrink-0">{v(x === 'before' ? 'Before' : 'After')}</span>
                {p[x]?.label && <span className="truncate tabular-nums text-[12px] text-[var(--text-dim)] font-normal">{p[x]!.label}</span>}
              </span>
            </label>
          ))}
        </div>}
        {/* Its colour, with its sign and its word: some do not tell green from red. */}
        {p.target?.change && <span data-testid="round-change" className="inline-flex items-center gap-1.5 text-[13px]"><span aria-hidden className="grid place-items-center w-[18px] h-[18px] rounded-[5px] text-[12px] leading-none text-[var(--accent-contrast)]" style={{ background: kindColour(p.target.change) }}>{GROUP_ICON[KIND_GROUP[p.target.change]]}</span>{(text.t as unknown as (key: string) => string)(`rc.kind.${p.target.change}`)}</span>}
        <p role="status" className={`m-0 min-h-[18px] min-w-0 flex-1 basis-[200px] text-[12.5px] leading-[18px] text-[var(--text-dim)] ${cover && !(still && !wrong && state === 'ready') ? 'opacity-0' : ''}`}>{wrong || wait || found}</p>
      </div>
      <div className="relative flex-1 min-h-[260px] scroll-my-[80px] overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)]">
        <iframe ref={frame} title={mine?.file.name ?? v('Version shown')} src={src} className="absolute inset-0 w-full h-full border-0" />
        {ring && <span aria-hidden className={`${FOCUS_RING} z-[1]`} />}
        {cover && still && !wrong && state === 'ready' ? <img src={still} alt="" className="absolute inset-0 w-full h-full object-cover" /> : cover && (
          <div aria-hidden className="absolute inset-0 grid place-items-center p-6 text-center text-[13px] text-[var(--text-dim)] bg-[var(--surface-2)]">
            <span className="inline-flex items-center gap-2 max-w-full">{!wrong && <Loader2 size={16} className="shrink-0 motion-safe:animate-spin" />}<span className="min-w-0 break-words">{cover}</span></span>
          </div>
        )}
      </div>
    </section>
  )
})

/** See docs/VERSION_ROUND.md. Other files are another scene: nothing of the one before is kept. */
const RoundViewer = forwardRef<RoundViewerHandle, RoundViewerProps>(function RoundViewer(p, ref) {
  return <Scene key={`${p.before?.file.id ?? ''}|${p.after?.file.id ?? ''}`} ref={ref} {...p} />
})
export default RoundViewer
