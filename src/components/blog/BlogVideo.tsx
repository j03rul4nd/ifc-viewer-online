// A clip in an article. Most are product recordings with the browser's controls.
// A 3D scene (a clip with a `tall` cut) is closer to a moving figure: it plays
// muted while it is on screen, with its own pause and sound buttons, because the
// native bar would cover the words. On a phone held upright it plays the tall
// cut: the same scene reframed, with words large enough to read there.
// An `ambient` clip (reality-capture footage, no sound) behaves the same way
// without the sound button (unless it carries a music bed): muted loop on screen, poster + play button for a
// reader who asked for reduced motion or less data.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { localizedMediaSrc } from '../../lib/blog-image-lang'
import type { ContentBlock } from '../../lib/blog-posts'

type VideoBlock = Extract<ContentBlock, { type: 'video' }>

const asset = (path: string): string => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`

const LABELS: Record<string, { play: string; pause: string; sound: string; mute: string }> = {
  en: { play: 'Play', pause: 'Pause', sound: 'Turn sound on', mute: 'Turn sound off' },
  es: { play: 'Reproducir', pause: 'Pausar', sound: 'Activar el sonido', mute: 'Quitar el sonido' },
  ca: { play: 'Reprodueix', pause: 'Posa en pausa', sound: 'Activa el so', mute: 'Treu el so' },
  de: { play: 'Abspielen', pause: 'Anhalten', sound: 'Ton einschalten', mute: 'Ton ausschalten' },
  fr: { play: 'Lire', pause: 'Mettre en pause', sound: 'Activer le son', mute: 'Couper le son' },
  it: { play: 'Riproduci', pause: 'Metti in pausa', sound: 'Attiva l’audio', mute: 'Disattiva l’audio' },
  pt: { play: 'Reproduzir', pause: 'Pausar', sound: 'Ativar o som', mute: 'Desativar o som' },
  ja: { play: '再生', pause: '一時停止', sound: '音を出す', mute: '音を消す' },
  zh: { play: '播放', pause: '暂停', sound: '打开声音', mute: '关闭声音' },
  th: { play: 'เล่น', pause: 'หยุดชั่วคราว', sound: 'เปิดเสียง', mute: 'ปิดเสียง' },
}

const media = (query: string): MediaQueryList | null => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query) : null)
const PHONE = '(max-width: 640px) and (orientation: portrait)'
function watch(onChange: () => void): () => void {
  const q = media(PHONE)
  q?.addEventListener?.('change', onChange)
  return () => q?.removeEventListener?.('change', onChange)
}
const isPhone = (): boolean => media(PHONE)?.matches ?? false

/** Nothing moves or downloads by itself for a reader who asked for less of either. */
function mayAutoplay(): boolean {
  const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  return !saving && !media('(prefers-reduced-motion: reduce)')?.matches && 'IntersectionObserver' in window
}

export function BlogVideo({ block, lang }: { block: VideoBlock; lang: string }) {
  const upright = useSyncExternalStore(watch, isPhone, () => false)
  const cut = upright && block.tall ? block.tall : { src: block.src, poster: block.poster, width: block.width ?? 960, height: block.height ?? 540 }
  const poster = asset(localizedMediaSrc(cut.poster, block.localized, lang))
  const src = asset(localizedMediaSrc(cut.src, block.localized, lang))
  const label = `${block.title}. ${block.description}`
  const size = { width: cut.width, height: cut.height, style: { aspectRatio: `${cut.width} / ${cut.height}` } }
  return (
    <figure className="my-9">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-black">
        {!block.src ? (
          // Still being recorded: the poster alone, never an empty player.
          <img src={poster} alt={label} loading="lazy" decoding="async" className="block h-auto w-full object-cover" {...size} />
        ) : block.tall || block.ambient ? (
          <Scene key={src} src={src} poster={poster} label={label} lang={lang} size={size} silent={!!block.ambient && !block.tall && !block.music} />
        ) : (
          <video src={src} poster={poster} controls muted loop playsInline preload={block.preload ?? 'metadata'} aria-label={label} className="block h-auto w-full" {...size}>
            <a href={src}>{block.title}</a>
          </video>
        )}
      </div>
      <figcaption className="mt-2.5 text-center text-[13px] text-[var(--text-faint)]">
        {block.caption ?? block.description}
        {block.credit && <span className="block mt-0.5 text-[13px] opacity-80" data-testid="blog-video-credit">{block.credit}</span>}
      </figcaption>
    </figure>
  )
}

function Scene({ src, poster, label, lang, size, silent = false }: { src: string; poster: string; label: string; lang: string; size: { width: number; height: number; style: { aspectRatio: string } }; silent?: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  // Paused by the reader: scrolling away and back does not start it again.
  const held = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)
  const t = LABELS[lang] ?? LABELS.en

  useEffect(() => {
    const el = video.current
    if (!el || !mayAutoplay()) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (!held.current) void el.play()?.catch(() => {}) }
      else el.pause()
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const toggle = () => {
    const el = video.current
    if (!el) return
    held.current = !el.paused
    if (el.paused) void el.play()?.catch(() => {})
    else el.pause()
  }
  const button = 'grid h-11 w-11 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-transform duration-200 ease-[cubic-bezier(.16,1,.3,1)] hover:scale-105 active:scale-95 motion-reduce:transition-none'
  return (
    <>
      <video
        ref={video} src={src} poster={poster} muted={muted} loop playsInline preload="none" aria-label={label}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onClick={toggle}
        className="block h-auto w-full cursor-pointer" {...size}
      />
      <div className="absolute right-2.5 top-2.5 flex gap-2">
        {!silent && (
          <button type="button" className={button} onClick={() => setMuted((m) => !m)} aria-label={muted ? t.sound : t.mute} title={muted ? t.sound : t.mute}>
            {muted ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}
          </button>
        )}
        <button type="button" className={button} onClick={toggle} aria-label={playing ? t.pause : t.play} title={playing ? t.pause : t.play}>
          {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
        </button>
      </div>
    </>
  )
}
