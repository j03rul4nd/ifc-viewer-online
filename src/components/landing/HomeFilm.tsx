// ─── Home page: silent loops, the film, and what the viewer does in motion ───
// A loop is its poster until it is on screen. It plays only while visible,
// always has a pause button, and stays a still picture for readers who ask for
// less motion or less data. Sound exists only in the film, after a press.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as Icons from '../Icons'
import { homeLang } from './home-copy'
import { FILM_COPY, FILM_CREDITS, SHOW_CLIP, SHOW_ORDER, clip, film, watchLabel, type FilmClip, type FilmName, type ShowId } from './home-film'
import { SECTION_ATTR } from './section-views'

const url = (p: string) => `${import.meta.env.BASE_URL}${p.slice(1)}`

/** Autoplay is off for reduced motion and data saver; the play button still works. */
function staysStill(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!saver
}

const CONTROL = 'inline-flex items-center justify-center h-11 rounded-[10px] bg-[var(--bg)] text-[var(--text)] border border-[var(--border-strong)] cursor-pointer hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]'

/** Below the same width as the cover's phone picture. */
export const isPhone = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 639px)').matches
const FRAME = { wide: 'aspect-video', tall: 'aspect-[9/16] sm:aspect-video', window: 'aspect-[3/4] sm:aspect-video', portrait: 'aspect-[4/5] sm:aspect-video' }

export function Loop({ source: wide, tall, alt, lang, picture, children }: {
  source: FilmClip
  /** The same film upright, for phones. */
  tall?: FilmClip
  alt: string
  lang: string
  /** Replaces the lazy poster (the hero's eager, art-directed picture). */
  picture?: ReactNode
  /** Controls before the pause button. */
  children?: ReactNode
}) {
  const c = FILM_COPY[homeLang(lang)]
  const [source] = useState(() => (tall && isPhone() ? tall : wide))
  const box = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [visible, setVisible] = useState(false)
  const [wants, setWants] = useState(() => !staysStill())
  const [playing, setPlaying] = useState(false)
  const [shown, setShown] = useState(false) // the film dissolves in over its still

  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => { if (visible && wants) setLoaded(true) }, [visible, wants])
  useEffect(() => {
    const v = video.current
    if (!v) return
    if (visible && wants) void v.play().catch(() => setWants(false))
    else v.pause()
  }, [visible, wants, loaded])

  // 9:16 is the upright film; 3:4 is the viewer recorded in a phone's window; 4:5 are the films of the workspace,
  // whole: what is cut at the sides takes the credit of the map with it.
  const ratio = tall ? tall.height / tall.width : 0
  const upright = ratio > 1.5, frame = !tall ? FRAME.wide : upright ? FRAME.tall : ratio < 1.3 ? FRAME.portrait : FRAME.window
  return (
    <div className="relative">
    <div ref={box} data-loop={source.src} className={`relative ${frame} overflow-hidden rounded-xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)]`}>
      {picture ?? (
        <picture>
          {tall && <source media="(max-width: 639px)" type="image/webp" srcSet={url(tall.poster)} width={tall.width} height={tall.height} />}
          <img loading="lazy" decoding="async" src={url(wide.poster)} alt={alt} width={wide.width} height={wide.height} className="block w-full h-full object-cover" />
        </picture>
      )}
      {loaded && (
        <video
          ref={video} src={url(source.src)} muted loop playsInline preload="auto" aria-hidden="true" tabIndex={-1}
          width={source.width} height={source.height}
          onPlaying={() => { setPlaying(true); setShown(true) }} onPause={() => setPlaying(false)}
          className={`absolute inset-0 block w-full h-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${shown ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
      {/* Bottom left: the map and scan credits are drawn at the bottom right. Under an upright film, whose cards reach that far down. */}
      <div className={`${upright ? 'mt-3 sm:mt-0 sm:absolute' : 'absolute left-3 bottom-3'} sm:left-4 sm:bottom-4 flex gap-2`}>
        {children}
        <button type="button" onClick={() => setWants(!playing)} aria-label={playing ? c.pause : c.play} className={`${CONTROL} w-11`}>
          {playing ? <Icons.Pause size={15} /> : <Icons.Play size={15} />}
        </button>
      </div>
    </div>
  )
}

// ── A loop, and the film with sound in the same frame ────────────────────────
export function HeroFilm({ lang, alt, picture, name = 'tour' }: { lang: string; alt: string; picture?: ReactNode; name?: FilmName }) {
  const l = homeLang(lang)
  const [on, setOn] = useState(false)
  if (on) {
    const tall = name === 'shanghai', f = film(l, name, tall && isPhone())
    return (
      <video
        src={url(f.src)} poster={url(f.poster)} controls autoPlay playsInline preload="auto" width={f.width} height={f.height} aria-label={watchLabel(l, name)}
        className={`block w-full ${tall ? FRAME.tall : FRAME.wide} rounded-xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface)]`}
      />
    )
  }
  return (
    <Loop source={clip(name === 'tour' ? 'hero' : 'cover', l)} tall={name === 'shanghai' ? clip('cover-tall', l) : undefined} alt={alt} lang={lang} picture={picture}>
      <button type="button" onClick={() => setOn(true)} data-cta={name === 'tour' ? 'home_film_tour' : 'home_film'} className={`${CONTROL} gap-2.5 px-4 text-[14px] font-semibold`}>
        <Icons.Play size={14} />
        {watchLabel(l, name)}
      </button>
    </Loop>
  )
}

// ── From one file to the whole project: four things, one line each ───────────
function Show({ id, lang }: { id: ShowId; lang: string }) {
  const l = homeLang(lang)
  const c = FILM_COPY[l].items[id]
  return (
    <article>
      <Loop source={clip(SHOW_CLIP[id], l)} alt={`${c.title}. ${c.body}`} lang={lang} />
      <h3 className="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] leading-[1.25] m-0 mt-4 sm:mt-5 text-balance">{c.title}</h3>
      <p className="text-[15px] text-[var(--text-dim)] leading-[1.6] m-0 mt-1.5">{c.body}</p>
    </article>
  )
}

// ── The long film, lower on the page ─────────────────────────────────────────
export function FilmSection({ lang }: { lang: string }) {
  const c = FILM_COPY[homeLang(lang)]
  return (
    <section id="film" {...{ [SECTION_ATTR]: 'film' }} className="border-t border-[var(--border)] py-9 sm:py-[88px] px-4 sm:px-7" aria-labelledby="film-heading">
      <div className="max-w-[1200px] mx-auto">
        <h2 id="film-heading" className="font-medium tracking-[-0.042em] leading-[1.06] m-0 mb-6 sm:mb-12 max-w-[720px] text-balance" style={{ fontSize: 'clamp(24px, 6vw, 40px)' }}>{c.tour}</h2>
        <HeroFilm lang={lang} alt={`${c.tour}. ${c.title}`} />
        <p className="mt-3 mb-0 text-[13px] sm:text-[14px]">
          <a href={url(FILM_CREDITS)} className="text-[var(--text-dim)] underline underline-offset-2 hover:text-[var(--text)]">{c.credits}</a>
        </p>
      </div>
    </section>
  )
}

export function ShowSection({ lang }: { lang: string }) {
  return (
    <section id="show" {...{ [SECTION_ATTR]: 'show' }} className="border-t border-[var(--border)] py-9 sm:py-[88px] px-4 sm:px-7" aria-labelledby="show-heading">
      <div className="max-w-[1200px] mx-auto">
        <h2 id="show-heading" className="font-medium tracking-[-0.042em] leading-[1.06] m-0 mb-6 sm:mb-12 max-w-[720px] text-balance" style={{ fontSize: 'clamp(24px, 6vw, 40px)' }}>{FILM_COPY[homeLang(lang)].title}</h2>
        <div className="grid gap-8 md:gap-x-8 md:gap-y-14 md:grid-cols-2">
          {SHOW_ORDER.map((id) => <Show key={id} id={id} lang={lang} />)}
        </div>
      </div>
    </section>
  )
}
