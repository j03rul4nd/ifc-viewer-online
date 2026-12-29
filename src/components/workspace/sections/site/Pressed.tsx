// A photo that is laid over the model: pressing it says what is there. It is
// what was designed, and not what is built; and what may be another thing with
// the photo moved by all it may be off is not said to be sure.

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { PhotoCamera } from '../../../../lib/evidence/camera'
import type { Placing } from '../../../../lib/evidence/fit'
import type { moved, Piece, Pressed } from '../../../../lib/evidence/solid'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { wsLocale } from '../../i18n'
import { Quiet } from '../../ui'
import { useNames } from '../../what/names'
import What from '../../what/What'
import { listText } from '../round/clash/strings'
import { Pin, useCross } from './OverModel'
import SayHere from './SayHere'
import { useS } from './strings'
import { useSolid } from './useSolid'
import { metres } from './words'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export interface Asked { at: { u: number; v: number } | null; /** 'none': nothing of the model. */ got: Pressed | 'none' | null; /** How much of the models was read. */ f: number; /** They are read: the answer is a moment away. */ ready?: boolean; /** They could not be read. */ failed: boolean; /** Not all of them. */ part: boolean; /** The corners that the models of today have elsewhere. */ gone: ReturnType<typeof moved>; press: (u: number, v: number) => void; clear: () => void }

/** It stays that one with the photo moved by all it may be off. */
export const isSure = (x: Pressed): boolean => !x.or.length && !x.gap

/** `d`: the version whose corners the camera has. */
export function useAsked(id: string, camera: PhotoCamera | null, d: string | null, versions: readonly Delivery[], move: (stream: string) => Placing | null): Asked {
  const [at, setAt] = useState<Asked['at']>(null), [got, setGot] = useState<Asked['got']>(null), [gone, setGone] = useState<Asked['gone']>([]), old = !!camera && !versions.some((v) => v.id === d)
  const solid = useSolid(versions, move, !!camera && (!!at || old)), { open } = solid, ready = !!solid.got?.pieces
  useEffect(() => { setAt(null); setGot(null); setGone([]) }, [id, camera])
  useEffect(() => { setGot(null); if (!at || !camera || !open || !ready) return; let live = true; void open.press(camera, at.u, at.v).then((x) => { if (live) setGot(x ?? 'none') }); return () => { live = false } }, [at, camera, open, ready])
  useEffect(() => { if (!camera || !open || !ready) return; let live = true; void open.moved(camera.pairs).then((l) => { if (live) setGone(l) }); return () => { live = false } }, [camera, open, ready])
  return { at, got, gone, f: solid.f, ready, failed: !!solid.got && !ready, part: !!solid.got?.left.length, press: (u, v) => { setGot(null); setAt({ u, v }) }, clear: () => { setAt(null); setGot(null) } }
}

export function PressPhoto({ url, name, shape, asked, onShape }: { url: string; name: string; shape: number; asked: Asked; onShape: (shape: number) => void }) {
  const { t } = useS(), box = useRef<HTMLDivElement>(null), keys = useCross(asked.press, asked.clear)
  return (
    <div ref={box} data-testid="press-photo" tabIndex={0} role="application" aria-label={t('The photo. The arrows move the cross, with Shift little by little, and Enter says what is there.')} className={`relative cursor-crosshair ${ring}`} style={{ width: `min(100cqw, ${(shape * 100).toFixed(2)}cqh)`, aspectRatio: String(shape) }} onFocus={keys.onFocus} onBlur={keys.onBlur} onKeyDown={keys.onKeyDown}
      onClick={(e) => { const r = box.current!.getBoundingClientRect(); asked.press((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) }}>
      <img src={url} alt={name} draggable={false} onLoad={(e) => onShape(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))} className="absolute inset-0 w-full h-full" />
      {asked.at && <Pin {...asked.at} n={null} />}{keys.cross && <Pin {...keys.cross} n={null} />}
    </div>
  )
}

/** What was pressed, and what can be done with it. */
export function PressedCard({ asked, margin, project, onIssue, onPhotos, photo = null }: { /** The one that is pressed, and its day. Null: without a day nothing is said of it. */ photo?: { id: string; day: string } | null; asked: Asked; /** What the photo may be off, in metres. */ margin: number; project: Project; /** One that is not sure goes with its name and its doubt, and is not tied to the piece. */ onIssue: (p: Piece, name: string, sure: boolean) => void; /** The other photos of a piece. Null: it is not on any plan, and there is no list of it. */ onPhotos: (p: Piece) => (() => void) | null }) {
  const { t } = useS(), { elementName, kindName } = useNames(), lang = wsLocale(), { got } = asked, one = got && got !== 'none' ? got : null, /** The model is not the one it was laid over: the photo may be showing the one beside. */ shifted = asked.gone.length > 0
  const said = (p: Piece) => { const d = project.deliveries.find((x) => x.id === p.d), el = { g: p.g, n: p.n, c: p.c, storey: p.s }, name = elementName(el); return d && p.g ? <What of={{ kind: 'element', project, delivery: d, el }}>{name}</What> : <>{name}</> }
  const [chose, choose] = useState<string | null>(null), keyOf = (p: Piece): string => `${p.d}|${p.g}`, sure = !!one && isSure(one) && !shifted, all = one ? [one.piece, ...one.or.slice(0, 3)].filter((p, i, l) => p.g && l.findIndex((q) => keyOf(q) === keyOf(p)) === i) : [], mine = all.find((p) => keyOf(p) === chose), photos = one && onPhotos(one.piece)
  useEffect(() => choose(null), [asked.at])
  return (
    <section data-testid="pressed" role="status" aria-label={t('What is there')} className="max-w-[720px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex items-start gap-3">
      <div className="min-w-0 flex-1">
        {asked.failed ? <p>{t('The models could not be read here, so it is not known what is there.')}</p> : !got ? <p className="min-h-[24px] text-[var(--text-dim)]">{!asked.ready && t('Reading the models… {{n}} %', { n: Math.round(asked.f * 100) })}</p>
          : !one ? <p>{t('There is nothing of the model there.')}{asked.part && ` ${t('Not all the models could be read.')}`}</p> : <>
            <p className="text-[16px] font-medium [overflow-wrap:anywhere]">{!sure && <span className="font-normal text-[var(--text-dim)]">{t('Perhaps')} </span>}{said(one.piece)}</p>
            <p className="mt-0.5 text-[14px] [overflow-wrap:anywhere]">{[kindName(one.piece.c), one.piece.s].filter(Boolean).join(' · ')}</p>
            <p data-testid="pressed-far" className="mt-1 text-[14px]">{t('Some {{m}} away, give or take {{e}}: to what is designed, not to what is built.', { m: metres(one.metres, lang), e: metres(Math.max(1, Math.ceil(margin * 10)) / 10, lang) })}</p>
            {shifted && <p className="mt-1 text-[14px]">{t('The model has changed since the photo was laid over it: it may be the one beside. Mark its corners again to be sure.')}</p>}
            {!isSure(one) && <p className="mt-1 text-[14px]">{t('It is near an edge, and with what the photo may be off it can also be:')} {one.or.slice(0, 3).map((p, i) => <span key={`${p.d}${p.g}${i}`}>{i > 0 && ', '}{said(p)}</span>)}{one.gap && `${one.or.length ? ', ' : ''}${t('nothing of the model')}`}</p>}
            {one.behind && <p className="mt-1 text-[14px]">{t('Through the glass:')} {said(one.behind)}</p>}
            <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('What was in front that day and is not in the model cannot be known.')}{asked.part && ` ${t('Not all the models could be read.')}`}</p>
            <div className="mt-2.5 flex flex-wrap gap-2"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { const name = elementName({ ...one.piece, storey: one.piece.s }); onIssue(one.piece, sure ? name : `${t('Perhaps')} ${name}`, sure) }}>{t('Create an issue here')}</Quiet>{photos && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={photos}>{t('Its other photos')}</Quiet>}</div>
            {!sure && photo && all.length > 0 && <div data-testid="pressed-which" role="group" aria-label={t('You are looking at it: which one is it?')} className="mt-3 pt-2.5 border-t border-[var(--border)]"><p aria-hidden className="text-[14px]">{t('You are looking at it: which one is it?')}</p>
              <div className="mt-1.5 flex flex-wrap gap-2">{all.map((p) => <Quiet key={keyOf(p)} aria-pressed={p === mine} className={`!h-auto min-h-[44px] sm:min-h-[34px] text-left [overflow-wrap:anywhere] ${p === mine ? '!border-[var(--accent)] outline outline-1 outline-[var(--accent)]' : ''}`} onClick={() => choose(keyOf(p))}>{elementName({ g: p.g, n: p.n, c: p.c, storey: p.s })}</Quiet>)}</div>
              {mine && <SayHere key={keyOf(mine)} project={project} piece={mine} photo={photo} />}</div>}
            {sure && photo && <SayHere key={`${one.piece.d}|${one.piece.g}`} project={project} piece={one.piece} photo={photo} />}
          </>}
      </div>
      <button type="button" onClick={asked.clear} aria-label={t('Close')} className={`shrink-0 -mr-2 -mt-1 w-11 h-11 sm:w-8 sm:h-8 grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X size={16} aria-hidden /></button>
    </section>
  )
}

/** The models of today have some of its corners elsewhere: the photo stays where it was. */
export function CornersGone({ asked, n }: { asked: Asked; /** All it has. */ n: number }) {
  const { t, many } = useS(), lang = wsLocale(); if (!asked.gone.length || asked.gone.length > n) return null
  return <p data-testid="corners-gone" className="mt-2 max-w-[720px] text-[14px]">{many('In the models of today {{n}} of its corners is somewhere else: {{list}}. The photo stays where it was taken./In the models of today {{n}} of its corners are somewhere else: {{list}}. The photo stays where it was taken.', asked.gone.length, { list: listText(lang, asked.gone.map((x) => (x.by === null ? t('{{n}} (its piece is not there)', { n: x.i + 1 }) : t('{{n}} ({{m}})', { n: x.i + 1, m: x.by < 1 ? `${Math.max(1, Math.round(x.by * 100))} cm` : metres(x.by, lang) })))) })}</p>
}
