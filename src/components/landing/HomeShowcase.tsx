// ─── Home page: the pictures of the viewer, and the comparison ───────────────
// Every picture here is a capture of the viewer (home-showcase.ts names them).
// The .jpg in `src` is what search engines index; browsers take the .webp.
// Reserved sizes on every image, so nothing shifts as they arrive.

import { homeLang } from './home-copy'
import { FILM_COPY, FILM_CREDITS, clip } from './home-film'
import { HeroFilm } from './HomeFilm'
import {
  COMPARE_ROWS, HERO_IMAGE, HERO_SCENE_QUERY, HOME_IMAGE_DIR, SHOT_IMAGES, imageIn,
  SHOWCASE_COPY, examplesPath, type HomeImage, type ShotId,
} from './home-showcase'

const base = (): string => `${import.meta.env.BASE_URL}${HOME_IMAGE_DIR}`

function srcSet(img: HomeImage): string {
  return img.webp.map((w) => `${base()}${img.file}-${w}.webp ${w}w`).join(', ')
}

// ── Hero: three IFC towers on the city ───────────────────────────────────────
export function HeroFigure({ lang }: { lang: string }) {
  const c = SHOWCASE_COPY[homeLang(lang)]
  const tall = clip('cover-tall', homeLang(lang)) // phones: the upright film, so its words can be read
  const sceneHref = `${import.meta.env.BASE_URL}${HERO_SCENE_QUERY}`
  return (
    <figure className="m-0 mt-8 sm:mt-10" data-testid="hero-figure">
      <HeroFilm name="shanghai" lang={lang} alt={c.heroAlt} picture={(
          <picture>
            <source media="(max-width: 639px)" type="image/webp" srcSet={`${import.meta.env.BASE_URL}${tall.poster.slice(1)}`} width={tall.width} height={tall.height} />
            <source type="image/webp" srcSet={srcSet(HERO_IMAGE)} sizes="(max-width: 1240px) 100vw, 1200px" />
            <img
              src={`${base()}${HERO_IMAGE.file}.jpg`}
              alt={c.heroAlt}
              width={HERO_IMAGE.width}
              height={HERO_IMAGE.height}
              className="block w-full h-full object-cover"
              decoding="async"
              {...{ fetchpriority: 'high' }}
            />
          </picture>
      )} />
      <figcaption className="mt-3 text-[13px] sm:text-[14px] leading-[1.5] text-[var(--text-dim)] flex flex-wrap gap-x-5 gap-y-1">
        <span className="max-w-[760px]">{c.heroCaption}</span>
        <a href={sceneHref} className="text-[var(--accent-2)] font-medium no-underline hover:underline underline-offset-2">{c.heroOpen} →</a>
        <a href={`${import.meta.env.BASE_URL}${FILM_CREDITS.slice(1)}`} className="text-[var(--text-dim)] underline underline-offset-2 hover:text-[var(--text)]">{FILM_COPY[homeLang(lang)].credits}</a>
      </figcaption>
    </figure>
  )
}

// ── One capture of the viewer, lazy, with its size reserved ───────────────────
export function ShotFigure({ lang, id, sizes = '(max-width: 1023px) 100vw, 780px' }: { lang: string; id: ShotId; sizes?: string }) {
  const img = imageIn(SHOT_IMAGES[id], homeLang(lang))
  return (
    <figure className="m-0" data-shot={id}>
      <div className="rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
        <picture>
          {img.phone && <source media="(max-width: 639px)" type="image/webp" srcSet={`${base()}${img.file}-phone.webp`} width={900} height={600} />}
          <source type="image/webp" srcSet={srcSet(img)} sizes={sizes} />
          <img
            loading="lazy"
            decoding="async"
            src={`${base()}${img.file}.jpg`}
            alt={SHOWCASE_COPY[homeLang(lang)].shots[id].alt}
            width={img.width}
            height={img.height}
            className="block w-full h-auto"
          />
        </picture>
      </div>
    </figure>
  )
}

// ── Solibri / Flinker: what each one says about itself ────────────────────────
export function CompareSection({ lang, solibriHref }: { lang: string; solibriHref: string }) {
  const c = SHOWCASE_COPY[homeLang(lang)].compare
  const cell = 'align-top text-left px-4 py-3.5 text-[13px] sm:text-[14px] leading-[1.5] border-t border-[var(--border)]'
  return (
    <section id="compare" className="border-t border-[var(--border)] py-9 sm:py-[90px] px-4 sm:px-7" aria-labelledby="compare-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[720px] mb-6 sm:mb-10">
          <div className="text-[13px] text-[var(--accent-2)] font-medium mb-2 sm:mb-2.5">{c.label}</div>
          <h2 id="compare-heading" className="font-medium tracking-[-0.042em] leading-[1.06] m-0 text-balance" style={{ fontSize: 'clamp(24px, 6vw, 40px)' }}>
            {c.title}
          </h2>
          <p className="text-[14px] sm:text-[16px] text-[var(--text-dim)] mt-3 mb-0 leading-[1.55]">{c.sub}</p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr>
                <td className="px-4 py-3.5 w-[16%]" />
                <th scope="col" className="text-left px-4 py-3.5 text-[14px] font-semibold text-[var(--accent-2)] w-[32%]">IFC Viewer Online</th>
                <th scope="col" className="text-left px-4 py-3.5 text-[14px] font-semibold w-[26%]">Solibri</th>
                <th scope="col" className="text-left px-4 py-3.5 text-[14px] font-semibold w-[26%]">Flinker</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map((id) => (
                <tr key={id}>
                  <th scope="row" className={`${cell} font-medium text-[var(--text-dim)]`}>{c.rows[id].label}</th>
                  <td className={`${cell} text-[var(--text)]`}>{c.rows[id].us}</td>
                  <td className={`${cell} text-[var(--text-dim)]`}>{c.rows[id].solibri}</td>
                  <td className={`${cell} text-[var(--text-dim)]`}>{c.rows[id].flinker}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-[13px] text-[var(--text-faint)] mt-4 mb-0 leading-[1.5]">
          {c.note}{' '}
          <a href={solibriHref} className="text-[var(--accent-2)] no-underline hover:underline underline-offset-2">{c.more} →</a>
        </p>
      </div>
    </section>
  )
}

export { examplesPath }
