// A photo made from here: with its hour, and with the place and the direction
// when the device gives them. To repeat one, the one of before is seen through
// on top, to frame the same.

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { headingOf, stamped, type Shot } from '../../../../lib/evidence/write'
import { wsLocale } from '../../i18n'
import { useS } from './strings'
import { metres } from './words'

/** A place older than this is not the one of the photo: they were walking. */
const FRESH_MS = 20000
/** Farther off than this, the place says nothing of a building. */
const USELESS_M = 200
const two = (n: number): string => String(n).padStart(2, '0')
/** Only where there is a camera to carry around. */
export const hasCamera = (): boolean => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && matchMedia('(pointer: coarse)').matches

export default function Camera({ ghost, onShot, onWrong, onClose }: { ghost: string | null; onShot: (f: File) => void; /** What is wrong in the photo just taken is said without looking for it. */ onWrong?: () => void; onClose: () => void }) {
  const { t, many } = useS(), lang = wsLocale(), video = useRef<HTMLVideoElement>(null), box = useRef<HTMLDivElement>(null), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [through, setThrough] = useState(45), [taken, setTaken] = useState(0), [busy, setBusy] = useState(false)
  const [place, setPlace] = useState<Shot['place']>(null), seen = useRef(0), look = useRef<number | null>(null), close = useRef(onClose); close.current = onClose

  useEffect(() => {
    let live = true, stream: MediaStream | null = null
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 4096 }, height: { ideal: 3072 } } }).then((s) => {
      if (!live) { s.getTracks().forEach((x) => x.stop()); return }
      stream = s
      const v = video.current; if (v) { v.srcObject = s; void v.play().catch(() => undefined) }
    }).catch(() => { if (live) setFailed(true) })
    const watch = navigator.geolocation?.watchPosition((g) => { seen.current = Date.now(); setPlace(g.coords.accuracy <= USELESS_M ? { lat: g.coords.latitude, lon: g.coords.longitude, errorM: g.coords.accuracy } : null) }, () => undefined, { enableHighAccuracy: true, maximumAge: 5000 })
    // Only the absolute one has a north. The iPhone gives another thing with other axes: there, no direction is said.
    const turn = (e: Event): void => { const o = e as DeviceOrientationEvent; look.current = o.absolute && o.alpha !== null && o.beta !== null && o.gamma !== null ? headingOf(o.alpha, o.beta, o.gamma) : null }
    addEventListener('deviceorientationabsolute', turn)
    const before = document.activeElement as HTMLElement | null, scroll = document.body.style.overflow
    document.body.style.overflow = 'hidden'; box.current?.focus()
    return () => { live = false; stream?.getTracks().forEach((x) => x.stop()); if (watch !== undefined) navigator.geolocation.clearWatch(watch); removeEventListener('deviceorientationabsolute', turn); document.body.style.overflow = scroll; if (before?.isConnected) before.focus() }
  }, [])

  const shoot = async (): Promise<void> => {
    const v = video.current; if (!v?.videoWidth || busy) return
    setBusy(true)
    // Hour, place and direction of the moment it is pressed.
    const at = new Date(), shot: Shot = { at, place: Date.now() - seen.current < FRESH_MS ? place : null, look: look.current }
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d')?.drawImage(v, 0, 0)
    const jpeg = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92)); c.width = c.height = 0
    setBusy(false)
    if (!jpeg) { setFailed(true); return }
    const name = `IMG_${at.getFullYear()}${two(at.getMonth() + 1)}${two(at.getDate())}_${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}.jpg`
    setTaken((n) => n + 1); onShot(new File([await stamped(jpeg, shot)], name, { type: 'image/jpeg' }))
    if (ghost) close.current()
  }
  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return }
    if (e.key !== 'Tab') return
    const f = [...(box.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input') ?? [])], i = f.indexOf(document.activeElement as HTMLElement)
    if (f.length && (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1))) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus() }
  }
  // theme-allow-color: the camera is a black screen in both themes
  const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
  return ( // theme-allow-color: the camera is a black screen in both themes
    <div ref={box} role="dialog" aria-modal="true" aria-label={ghost ? t('Repeat the photo') : t('Take a photo')} tabIndex={-1} onKeyDown={onKey} data-testid="site-camera" className="fixed inset-0 z-50 bg-black text-white flex flex-col outline-none">
      <div className="flex items-center justify-between gap-3 pl-4 pr-1 pt-[env(safe-area-inset-top)]">
        <p role="status" className="min-w-0 text-[14px]">{taken > 0 && !ghost ? many('{{n}} photo kept/{{n}} photos kept', taken) : ghost ? t('Frame it like the one of before') : ''}</p>
        <button type="button" onClick={onClose} aria-label={t('Close')} className={`shrink-0 w-12 h-12 grid place-items-center rounded-full ${ring}`}><X size={22} aria-hidden /></button>
      </div>
      <div className="relative flex-1 min-h-0">
        {failed ? <p role="alert" className="absolute inset-0 grid place-items-center px-8 text-center text-[16px] leading-relaxed">{t('The camera could not be opened. Allow it in the browser, or take the photo with the camera of the phone and add it here.')}</p> : <>
          <video ref={video} playsInline muted onLoadedMetadata={() => setReady(true)} className="absolute inset-0 w-full h-full object-contain" />
          {ghost && <img src={ghost} alt="" className="absolute inset-0 w-full h-full object-contain pointer-events-none" style={{ opacity: through / 100 }} />}
        </>}
      </div>
      {!failed && <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-3">
        {/* theme-allow-color: the camera is a black screen */}
        {ghost && <label className="w-full max-w-[320px] flex items-center gap-3 text-[14px]"><span className="shrink-0">{t('The one of before')}</span><input type="range" min={0} max={100} value={through} onChange={(e) => setThrough(Number(e.target.value))} className="flex-1 h-11 accent-white" /></label>}
        {/* theme-allow-color: the camera is a black screen */}
        {taken > 0 && !ghost && onWrong && <button type="button" data-testid="camera-wrong" onClick={onWrong} className={`min-h-[44px] px-5 rounded-full bg-white text-black text-[15px] font-medium ${ring}`}>{t('What is wrong here?')}</button>}
        {/* theme-allow-color: the camera is a black screen */}
        <button type="button" disabled={!ready || busy} onClick={() => void shoot()} aria-label={t('Take a photo')} className={`w-[72px] h-[72px] rounded-full border-4 border-white p-1 disabled:opacity-40 ${ring}`}><span className="block w-full h-full rounded-full bg-white" /></button>
        {/* theme-allow-color: the camera is a black screen */}
        <p className="text-[13.5px] text-white/80">{place ? t('With the place, give or take {{m}}', { m: metres(place.errorM, lang) }) : t('It keeps the hour, but not the place')}</p>
      </div>}
    </div>
  )
}
