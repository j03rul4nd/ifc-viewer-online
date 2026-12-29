// A video that was dropped: what it is, when it began, and what is going to be
// taken out of it, before anything is done. And how it goes, on any page of it.

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { Video } from '../../../../lib/evidence/frames'
import { lateOf, type Late } from '../../../../lib/evidence/arrive'
import { forgetFilming, stopFilming, useFilming } from '../../../../lib/evidence/filming'
import type { Walked } from '../../../../lib/evidence/route'
import { beganOf, bytesOf, isUnjoined, localOf, looksRound, stepOf, videoId, wantedOf, missingOf } from '../../../../lib/evidence/video'
import { wsLocale } from '../../i18n'
import { Primary, Quiet } from '../../ui'
import { useS } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]', tap = '!h-[44px] sm:!h-[36px]'
type Seen = { what: 'reading' } | { what: 'unjoined' | 'nothing' | Late } | { what: 'cannot'; codec: string } | { what: 'video'; v: Video; id: string }

export default function VideoAsk({ file, routes, onTake, onLeave }: { file: File; /** The walks of the project: this video may be of one of them. */ routes: readonly Walked[]; onTake: (v: Video, id: string, began: string, had: Walked | null) => void; onLeave: () => void }) {
  const { t, many } = useS(), lang = wsLocale(), [seen, setSeen] = useState<Seen>({ what: 'reading' }), [at, setAt] = useState(''), [by, setBy] = useState<'name' | 'file' | null>(null), picture = useRef<HTMLCanvasElement>(null), taken = useRef(false)
  useEffect(() => {
    let live = true, open: Video | null = null
    if (isUnjoined(file.name)) { setSeen({ what: 'unjoined' }); return }
    void (async () => {
      const { openVideo } = await import('../../../../lib/evidence/frames'), v = await openVideo(file); open = v
      if (!live) { v?.close(); return }
      if (!v) { setSeen({ what: 'nothing' }); return }
      if (v.cannot) { v.close(); setSeen({ what: 'cannot', codec: v.cannot }); return }
      const id = await videoId(file), b = beganOf(file.name, v.says, localOf); if (!live) { v.close(); return }
      setAt(b?.at ?? ''); setBy(b?.by ?? null); setSeen({ what: 'video', v, id })
      const first = await v.shot(Math.min(1, v.seconds / 2), 1).catch(() => null), c = picture.current
      if (live && first && c) { c.width = 640; c.height = Math.round((640 * v.h) / v.w); c.getContext('2d')?.drawImage(first.canvas, 0, 0, c.width, c.height) }
    })().catch((e) => { if (live) setSeen({ what: lateOf(e) ?? 'nothing' }) })
    // Once it is being taken, whoever takes it closes it.
    return () => { live = false; if (!taken.current) open?.close() }
  }, [file])
  const v = seen.what === 'video' ? seen.v : null, had = seen.what === 'video' ? routes.find((r) => r.video?.id === seen.id) ?? null : null
  const wanted = v ? wantedOf(v.seconds) : [], left = v && had ? missingOf(wanted, had.shots.map((s) => s.t), stepOf(v.seconds)) : wanted
  const no = !v ? '' : v.says.twoEyes ? t('It is a 360 video in 3D, with a picture for each eye. Export it as a plain 360 video and drop it here.') : v.says.round === 'other' ? t('It is a 360 video, but folded in another way. Export it as equirectangular, that is the usual one, and drop it here.') : !v.says.round && !looksRound(v.w, v.h) ? t('It is not a 360 video. For now, only those become a walk.') : ''
  const [a, b] = v ? bytesOf(left.length, v.w) : [0, 0], mega = (n: number): string => new Intl.NumberFormat(lang, { maximumSignificantDigits: 2 }).format(n / 1e6)
  const said = seen.what === 'reading' ? t('Reading {{name}}…', { name: file.name })
    : seen.what === 'unjoined' ? t('It is the original of the camera: two round pictures that nobody has joined yet. In the app of the camera, export it as a 360 video in MP4 and drop that one here.')
    : seen.what === 'cannot' ? t('This browser cannot open this video ({{codec}}). Export it in H.264 and drop it here.', { codec: seen.codec })
    : seen.what === 'nothing' ? t('There is no video in this file that can be read.')
    : seen.what === 'no-net' ? t('There is no network, and it is needed the first time that a video is opened. The file is fine: try again when it is back.')
    : seen.what === 'reload' ? t('A part of the app did not arrive while there was no network. The file is fine: load the page again and drop it. What you have done is kept.') : no
  return (
    <section data-testid="site-video" data-state={seen.what} aria-label={file.name} className="mb-6 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <p className="text-[16px] font-medium [overflow-wrap:anywhere]">{file.name}</p>
      {said ? <><p role={seen.what === 'reading' ? 'status' : 'alert'} className="mt-1.5 max-w-[68ch] text-[14.5px] leading-relaxed">{said}</p>{seen.what !== 'reading' && <div className="mt-3"><Quiet className={tap} onClick={onLeave}>{t('Close')}</Quiet></div>}</> : v && (
        <div className="mt-3 grid gap-5 sm:grid-cols-[minmax(0,320px)_minmax(0,1fr)] items-start">
          <canvas ref={picture} role="img" aria-label={t('A picture of the video')} className="w-full aspect-[2/1] rounded-[8px] bg-[var(--surface-2)]" />
          <form onSubmit={(e) => { e.preventDefault(); if (!at && !had) return; taken.current = true; onTake(v, (seen as { id: string }).id, at.length === 16 ? `${at}:00` : at, had) }}>
            {!v.says.round && !had && <p className="mb-3 max-w-[60ch] text-[14.5px] leading-relaxed">{t('The file does not say that it is 360, but it has its shape. It is, if everything around is seen in one picture, stretched at the top and at the bottom.')}</p>}
            {had ? <p className="max-w-[60ch] text-[14.5px] leading-relaxed">{left.length ? many('This video is already a walk here. {{n}} photo is missing./This video is already a walk here. {{n}} photos are missing.', left.length) : t('This video is already a walk here, and nothing is missing.')}</p>
              : <label className="block text-[14px]"><span className="font-medium">{t('When did it begin?')}</span><input type="datetime-local" step={1} required value={at} onChange={(e) => { setAt(e.target.value); setBy(null) }} className={`mt-1.5 block h-11 sm:h-9 w-full max-w-[260px] rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[15px] ${ring}`} />
                <span className="mt-1.5 block max-w-[60ch] text-[13px] leading-relaxed text-[var(--text-dim)]">{by === 'name' ? t('By the name of the file.') : by === 'file' ? t('By what the file says. Some cameras write the hour of another country: look at it.') : at ? '' : t('The file does not say it.')}</span></label>}
            {left.length > 0 && <p className="mt-3 max-w-[60ch] text-[14px] leading-relaxed">{many('{{n}} photo, one every {{s}} seconds: between {{a}} and {{b}} MB in this browser. The video is not kept, and it does not leave this computer./{{n}} photos, one every {{s}} seconds: between {{a}} and {{b}} MB in this browser. The video is not kept, and it does not leave this computer.', left.length, { s: stepOf(v.seconds), a: mega(a), b: mega(b) })}</p>}
            <div className="mt-4 flex flex-wrap gap-2"><Primary type="submit" className={tap}>{had ? (left.length ? t('Take the missing ones') : t('Open that walk')) : v.says.round ? t('Take the photos') : t('It is 360: take the photos')}</Primary><Quiet type="button" className={tap} onClick={onLeave}>{t('Leave it')}</Quiet></div>
          </form>
        </div>)}
    </section>
  )
}

/** `here`: its walk is the one that is open. */
export function FilmingBar({ projectId, here, onOpen }: { projectId: string; here: string | null; onOpen: (walk: string) => void }) {
  const { t, many } = useS(), f = useFilming(projectId); if (!f) return null
  const going = f.state === 'going'
  return (
    <div data-testid="site-filming" data-state={f.state} className="mb-5 max-w-[78ch] rounded-[10px] bg-[var(--surface-2)] px-4 py-3 text-[14px]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <p role="status" className="min-w-0 flex-1 basis-[240px] [overflow-wrap:anywhere]">{going ? t('Taking the photos out of {{name}}: {{n}} of {{of}}', { name: f.name, n: f.done, of: f.total })
          : f.state === 'done' ? many('{{n}} photo taken out of {{name}}/{{n}} photos taken out of {{name}}', f.done, { name: f.name })
          : f.state === 'stopped' ? many('Stopped with {{n}} photo. Drop the same video again and it goes on./Stopped with {{n}} photos. Drop the same video again and it goes on.', f.done)
          : f.state === 'no-room' ? many('There is no more room in this browser. {{n}} photo is kept./There is no more room in this browser. {{n}} photos are kept.', f.done) : t('No photo could be taken out of this video.')}</p>
        {f.done > 0 && here !== f.walk && <Quiet className={tap} onClick={() => onOpen(f.walk)}>{t('Open the walk')}</Quiet>}
        {going ? <Quiet className={tap} onClick={() => stopFilming(projectId)}>{t('Stop')}</Quiet> : <button type="button" aria-label={t('Close')} onClick={() => forgetFilming(projectId)} className={`w-11 h-11 sm:w-8 sm:h-8 grid place-items-center rounded-[8px] hover:bg-[var(--surface)] ${ring}`}><X size={16} aria-hidden /></button>}
      </div>
      {going && <div aria-hidden className="mt-2 h-[4px] rounded-full bg-[var(--border)] overflow-hidden"><div className="h-full bg-[var(--accent)]" style={{ width: `${f.total ? (100 * f.done) / f.total : 0}%` }} /></div>}
      {going && f.done > 0 && here === f.walk && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('You can draw the way now: the ones that come fall in their place.')}</p>}
    </div>
  )
}
