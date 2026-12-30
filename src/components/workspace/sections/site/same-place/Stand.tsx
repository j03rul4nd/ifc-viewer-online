// The photo in the model: before the eye that took it, or a step behind, where it
// is seen standing with the others of its day. A handle lets the model be seen
// through it. When the model has a programme, it is as it was that day.

import { useEffect, useMemo, useRef, useState } from 'react'
import { cameraFrom } from '../../../../../lib/evidence/beside'
import type { Placing } from '../../../../../lib/evidence/fit'
import type { Stood, Viewpoint } from '../../../../../lib/evidence/same-place/viewpoints'
import { dayOf } from '../../../../../lib/evidence/same-place/ways'
import { fileOf } from '../../../../../lib/evidence/store'
import type { Shot } from '../../../../../lib/photo-stand/shape'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { calm } from '../../../kit/hand'
import type { Send } from '../../../studio/useViewer'
import { Quiet } from '../../../ui'
import { useSceneTheme } from '../../round/viewer/scene'
import Beside from '../Beside'
import type { Known } from '../PhotoPage'
import { shortText } from '../words'
import { dayIn, growing, type Growing } from './days'
import { standOf } from './from'
import { useP } from './strings'

type Xyz = { x: number; y: number; z: number }
interface Props { project: Project; now: Stood; list: Viewpoint['list']; known: ReadonlyMap<string, Known>; versions: readonly Delivery[]; move: (stream: string) => Placing | null; nameOf: (d: Delivery) => string; /** A day when nobody took one looking this way: the model of that day, without a photo. */ empty: string | null; nobody: React.ReactNode; onAt: (id: string) => void }

/** What moves inside of the viewer. It is there from the first model on. */
function Inside({ frame, send, models, p, mix, back, grow, onReady }: { frame: React.RefObject<HTMLIFrameElement>; send: Send; models: ReadonlyMap<string, string>; p: Props; mix: number; back: boolean; grow: Growing | null; onReady: (ok: boolean) => void }) {
  const theme = useSceneTheme(), [shift, setShift] = useState<Shot['shift'] | null>(null), { now, list, known } = p, was = useRef(back), stoodAt = useRef(''), at = useRef(p.onAt); at.current = p.onAt
  const shotOf = (id: string): Shot | null => { const s = shift && standOf(known.get(id)!); return s && shift ? { id, pose: s.pose, shift } : null }
  useEffect(() => {
    let on = true; const w = frame.current?.contentWindow
    void (async () => {
      const [a, b] = [(await send('get-camera')).data as { position: Xyz } | null, (await send('get-viewpoint')).data as { cameraPosition?: Xyz } | null]
      if (on) setShift(a && b?.cameraPosition ? [b.cameraPosition.x - a.position.x, b.cameraPosition.y - a.position.y, b.cameraPosition.z - a.position.z] : [0, 0, 0])
    })()
    const hear = (e: MessageEvent): void => { const d = e.data as { source?: string; type?: string; id?: string } | null; if (e.source === w && e.origin === location.origin && d?.source === 'ifc-validator' && d.type === 'photo-pressed' && d.id) at.current(d.id) }
    addEventListener('message', hear); return () => { on = false; removeEventListener('message', hear); void send('photos', { gone: true }) }
  }, [frame, send])
  useEffect(() => {
    if (!shift) return; let on = true; const shot = p.empty ? null : shotOf(now.id)
    void (async () => {
      const picture = shot ? await fileOf(now.id, 'work') : null; if (!on) return
      const day = dayOf(now), marks = list.flatMap((s) => (dayOf(s) === day && s.id !== now.id ? [shotOf(s.id)].filter((x): x is Shot => !!x) : []))
      const r = await send('photos', { ask: { shot, picture: picture ?? undefined, marks, ink: theme } }); if (on) onReady(r.ok && (!!picture || !!p.empty))
    })()
    return () => { on = false }
  }, [now.id, p.empty, shift, theme]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (shift) void send('photos', { ask: { opacity: mix / 100 } }) }, [mix, shift, send])
  useEffect(() => { if (!shift || was.current === back) return; was.current = back; void send('photos', { ask: { at: back ? 'back' : 'eye', still: calm() } }) }, [back, shift, send])
  // The programme: its model once, and then only the day.
  const iso = p.empty ?? now.when
  useEffect(() => {
    const id = grow && models.get(grow.d.id); if (!shift || !grow || !id) return; const day = dayIn(grow, iso)
    void (async () => { if (stoodAt.current !== id) { const s = await send('build', { stand: { modelId: id, ids: grow.ids, days: grow.days } }); if (!s.ok) return; stoodAt.current = id; await send('build', { change: { theme } }) } await send('build', { change: { day: day ?? 1e8, ghost: false, bare: true } }); void send('photos', { ask: {} }) })()
  }, [grow, iso, shift, models, send, theme])
  return null
}

export default function Stand(p: Props) {
  const { t, lang } = useP(), [mix, setMix] = useState(100), [back, setBack] = useState(false), [ready, setReady] = useState<boolean | null>(null), [grow, setGrow] = useState<Growing | null | undefined>(undefined), [asDay, setAsDay] = useState(true)
  useEffect(() => { let on = true; void growing(p.project.id, p.versions).then((g) => { if (on) setGrow(g) }, () => { if (on) setGrow(null) }); return () => { on = false } }, [p.project.id, p.versions])
  const stood = standOf(p.known.get(p.now.id)!), last = useRef(stood); if (stood) last.current = stood
  // While one is behind, the camera is of the person: another photo comes and it does not move.
  const held = useRef({ id: p.now.id, pose: (stood ?? last.current)!.pose }); if (!back && stood) held.current = { id: p.now.id, pose: stood.pose }
  const camera = useMemo(() => cameraFrom(held.current.pose), [held.current.pose]), on = asDay ? grow ?? null : null, versions = useMemo(() => (on ? [on.d] : p.versions), [on, p.versions]), shape = held.current.pose.shape
  const iso = p.empty ?? p.now.when
  return (
    <div data-testid="place-stand" data-ready={ready ? 1 : 0} data-back={back ? 1 : 0}>
      <div className="relative h-[36dvh] sm:h-[calc(100dvh-472px)] min-h-[240px] w-full rounded-[12px] bg-[var(--surface-2)] grid place-items-center overflow-hidden" style={{ containerType: 'size' }}>
        {grow !== undefined && <Beside key={on ? on.d.id : 'all'} at={held.current.id} camera={camera} versions={versions} nameOf={p.nameOf} move={p.move} shape={shape} over={({ frame, send, models }) => <Inside frame={frame} send={send} models={models} p={p} mix={mix} back={back} grow={on} onReady={setReady} />} />}
        {p.nobody && <div role="status" data-testid="place-none" className="absolute inset-x-2 bottom-2 mx-auto max-w-[520px] rounded-[12px] bg-[var(--surface)] p-3 text-center">{p.nobody}</div>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
        <label className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[28px]">{t('Model')}<input type="range" min={0} max={100} value={mix} onChange={(e) => setMix(Number(e.target.value))} aria-label={t('How much of the photo is seen')} aria-valuetext={`${mix} %`} className="w-[140px] accent-[var(--accent)]" />{t('Photo')}</label>
        <Quiet onClick={() => setBack(!back)}>{back ? t('Stand where it was taken') : t('Take a step back')}</Quiet>
        {grow && <label className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[28px]"><input type="checkbox" checked={asDay} onChange={(e) => { setBack(false); setAsDay(e.target.checked) }} className="accent-[var(--accent)]" />{t('The model as it is that day')}</label>}
        <p className="basis-full min-h-[20px] text-[var(--text-dim)]" data-testid="place-stand-said">{ready === null ? '' : p.empty ? '' : ready === false ? t('This picture could not be opened here.') : !stood ? t('This photo does not say where it looks, so it cannot stand in the model.') : stood.sure ? t('It stands where its corners say.') : t('It stands where the phone or a person says, at the height of the eyes: it may be somewhere else.')}{on && ready !== null && ` ${iso ? t('{{name}}, on {{day}} of its programme.', { name: p.nameOf(on.d), day: shortText(iso.slice(0, 10), lang) }) : t('Without a date, the model is seen whole.')}`}</p>
      </div>
    </div>
  )
}
