// ─── Home page: the four sections about opening an IFC ───────────────────────
// What you do with a file here, how to export one, samples, opening times.
// Copy and links in home-open.ts; the static twin is scripts/seo/home-open-html.ts.

import { useState } from 'react'
import * as Icons from '../Icons'
import { homeLang } from './home-copy'
import { guideHref } from './home-guide'
import { OPEN_COPY, PROGRAMS, SAMPLES, SPEED, USE_ORDER, num, sampleHref } from './home-open'
import { SHOWCASE_COPY } from './home-showcase'
import { ShotFigure } from './HomeShowcase'
import { SECTION_ATTR } from './section-views'
import { clip } from './home-film'
import { Loop, isPhone } from './HomeFilm'

const SECTION = 'border-t border-[var(--border)] py-9 sm:py-[88px] px-4 sm:px-7'
const H2 = 'font-medium tracking-[-0.042em] leading-[1.06] m-0 text-balance'
const H2_SIZE = { fontSize: 'clamp(24px, 6vw, 40px)' }
const LEAD = 'text-[15px] sm:text-[16px] text-[var(--text-dim)] leading-[1.6] mt-4 mb-0'
const BODY = 'text-[15px] text-[var(--text-dim)] leading-[1.6] m-0'
const H3 = 'text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] leading-[1.25] m-0 text-balance'
const LINK = 'inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--accent-2)] no-underline hover:underline underline-offset-2'
const at = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`

// ── a. Open, look around, read, measure ──────────────────────────────────────
export function UseSection({ lang }: { lang: string }) {
  const l = homeLang(lang)
  const c = OPEN_COPY[l].use
  const shots = SHOWCASE_COPY[l].shots
  return (
    <section id="use" {...{ [SECTION_ATTR]: 'use' }} className={SECTION} aria-labelledby="use-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[720px] mb-6 sm:mb-12">
          <h2 id="use-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
          <p className={LEAD}>{c.lead}</p>
        </div>
        <figure className="m-0 mb-10 sm:mb-14">
          <Loop source={clip('drop', l)} tall={clip('drop-tall', l)} alt={c.clip.alt} lang={lang} />
          <figcaption className="mt-3 text-[13px] sm:text-[14px] leading-[1.5] text-[var(--text-dim)]">{c.clip.caption}</figcaption>
        </figure>
        <div className="grid gap-8 md:gap-x-8 md:gap-y-14 md:grid-cols-2">
          {USE_ORDER.map((id) => (
            <article key={id}>
              <ShotFigure lang={lang} id={id} sizes="(max-width: 767px) 100vw, 600px" />
              <h3 className={`${H3} mt-4 sm:mt-5`}>{shots[id].title}</h3>
              <p className={`${BODY} mt-1.5`}>{shots[id].body}</p>
            </article>
          ))}
        </div>
        <p className="text-[14px] text-[var(--text-dim)] leading-[1.6] mt-8 sm:mt-10 mb-0 max-w-[760px]">
          {c.free}{' '}
          <a href={at(guideHref(l, 'pricing'))} className="text-[var(--accent-2)] underline underline-offset-2">{c.pricing}</a>
        </p>
      </div>
    </section>
  )
}

// ── b. Export from your program, then open ───────────────────────────────────
// <details>: opens with the keyboard, and the closed text is in the page too.
export function ProgramsSection({ lang }: { lang: string }) {
  const l = homeLang(lang)
  const c = OPEN_COPY[l].programs
  const [open] = useState(() => !isPhone()) // the two questions: one tap from their answer on a phone
  return (
    <section id="open-ifc" {...{ [SECTION_ATTR]: 'programs' }} className={SECTION} aria-labelledby="open-ifc-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="grid gap-8 lg:gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 id="open-ifc-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
            <p className={LEAD}>{c.intro}</p>
          </div>
          <div className="lg:col-span-7">
            {PROGRAMS.map((p, i) => (
              <details key={p.id} open={i === 0} className="group border-b border-[var(--border)]">
                <summary className="flex items-center justify-between gap-3 min-h-[52px] py-3 text-[16px] font-medium cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
                  <h3 className="m-0 text-[length:inherit] font-[inherit]">{p.name}</h3>
                  <Icons.Chevron size={14} className="shrink-0 text-[var(--text-dim)] transition-transform group-open:rotate-90" />
                </summary>
                <ol className="list-decimal m-0 pl-5 pb-2 flex flex-col gap-1.5 text-[15px] text-[var(--text-dim)] leading-[1.55]">
                  {c.steps[p.id].map((s) => <li key={s}>{s}</li>)}
                </ol>
                <p className="m-0 pb-4 text-[14px]">
                  <a href={p.help} target="_blank" rel="noopener noreferrer" className="text-[var(--accent-2)] underline underline-offset-2">{c.help}: {p.name}</a>
                </p>
              </details>
            ))}
            <p className={`${BODY} mt-5`}>{c.then}</p>
            <p className={`${BODY} mt-2`}>{c.limits}</p>
          </div>
        </div>
        <div className="grid gap-x-12 sm:gap-y-9 mt-4 sm:mt-16 md:grid-cols-2">
          {([['which', 'examples'], ['what', 'validator']] as const).map(([id, to]) => (
            <details key={id} open={open} className="group border-b border-[var(--border)] sm:border-0">
              <summary onClick={open ? (e) => e.preventDefault() : undefined} tabIndex={open ? -1 : undefined} className="flex items-center justify-between gap-3 min-h-[48px] py-2 sm:min-h-0 sm:py-0 cursor-pointer sm:cursor-default list-none [&::-webkit-details-marker]:hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
                <h3 className="text-[16px] sm:text-[19px] font-semibold tracking-[-0.01em] leading-[1.3] m-0 sm:mb-2.5 text-balance">{c[id].q}</h3>
                <Icons.Chevron size={14} className="sm:hidden shrink-0 text-[var(--text-dim)] transition-transform group-open:rotate-90" />
              </summary>
              <p className={`${BODY} mb-3`}>{c[id].a}</p>
              <a href={at(guideHref(l, to))} className={`${LINK} mb-4 sm:mb-0`}>{c[id].link}<Icons.ArrowRight size={14} /></a>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

// ── c. Samples, one click each ───────────────────────────────────────────────
export function SamplesSection({ lang }: { lang: string }) {
  const l = homeLang(lang)
  const c = OPEN_COPY[l].samples
  return (
    <section id="samples" {...{ [SECTION_ATTR]: 'samples' }} className={SECTION} aria-labelledby="samples-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[720px] mb-6 sm:mb-10">
          <h2 id="samples-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
          <p className={LEAD}>{c.body}</p>
        </div>
        <ul className="list-none m-0 p-0 grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-7 sm:gap-y-8 lg:grid-cols-4">
          {SAMPLES.map((s) => (
            <li key={s.id}>
              <a href={at(sampleHref(l, s.id))} data-sample={s.id} aria-label={`${c.open}: ${c.items[s.id].name}`} className="group block no-underline text-[var(--text)] rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]">
                <img loading="lazy" decoding="async" src={at(s.thumb)} alt="" width={640} height={400} className="block w-full h-auto rounded-lg sm:rounded-xl border border-[var(--border)] group-hover:border-[var(--accent)]" />
                <h3 className="text-[16px] font-semibold tracking-tight leading-[1.3] m-0 mt-2.5 sm:mt-3 group-hover:underline underline-offset-4">{c.items[s.id].name}</h3>
                <p className="text-[13px] tabular-nums text-[var(--text-dim)] m-0 mt-1">{num(l, s.mb, 1)} MB · {s.schema}</p>
                <p className="text-[13px] sm:text-[14px] text-[var(--text-dim)] leading-[1.5] m-0 mt-1.5">{c.items[s.id].body}</p>
                <span className={`${LINK} mt-1.5 sm:mt-2`}>{c.open}<Icons.ArrowRight size={14} /></span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

// ── d. Opening times, as measured ────────────────────────────────────────────
export function SpeedSection({ lang }: { lang: string }) {
  const l = homeLang(lang)
  const c = OPEN_COPY[l].speed
  const cell = 'px-1.5 sm:px-4 py-2.5 sm:py-3 border-t border-[var(--border)] text-[14px] sm:text-[15px]'
  const numeric = `${cell} text-right tabular-nums whitespace-nowrap`
  return (
    <section id="speed" {...{ [SECTION_ATTR]: 'speed' }} className={SECTION} aria-labelledby="speed-heading">
      <div className="max-w-[1200px] mx-auto grid gap-8 lg:gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 id="speed-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
          <p className={LEAD}>{c.body}</p>
        </div>
        <div className="lg:col-span-7 min-w-0">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {c.head.map((h, i) => <th key={h} scope="col" className={`px-1.5 sm:px-4 pb-3 text-[13px] font-medium text-[var(--text-dim)] ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {SPEED.map((r) => (
                <tr key={r.file}>
                  <th scope="row" className={`${cell} text-left font-medium [overflow-wrap:break-word]`}>{r.file}</th>
                  <td className={`${numeric} text-[var(--text-dim)]`}>{num(l, r.mb, 1)} MB</td>
                  <td className={`${numeric} text-[var(--text-dim)]`}>{num(l, r.elements)}</td>
                  <td className={`${numeric} font-semibold`}>{num(l, r.seconds, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <details className="group mt-3 border-t border-[var(--border)]">
            <summary className="inline-flex items-center gap-2 min-h-[44px] text-[14px] font-medium text-[var(--text-dim)] cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
              {c.how}
              <Icons.Chevron size={12} className="shrink-0 transition-transform group-open:rotate-90" />
            </summary>
            <p className="text-[13px] text-[var(--text-dim)] leading-[1.55] m-0 pb-1">{c.machine} {c.method}</p>
          </details>
        </div>
      </div>
    </section>
  )
}
