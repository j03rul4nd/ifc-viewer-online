// ─── Home page: the story sections ────────────────────────────────────────────
// proof → how → jobs → trust → paid → more (T-396). Copy in home-story.ts.
// One filled button per screen at most; everything else is a text link.

import * as Icons from '../Icons'
import { DELIVERY_LINE, homeLang } from './home-copy'
import { STORY } from './home-story'
import { SHOWCASE_COPY } from './home-showcase'
import { ShotFigure } from './HomeShowcase'
import { SECTION_ATTR } from './section-views'
import { FILM_COPY, clip } from './home-film'
import { Loop, isPhone } from './HomeFilm'
import { SOON, WORKSPACE_COPY, bigFilm, filmLabel, seeAll, shorts, type Clip } from './home-workspace'
import { TERRAIN_LINK, terrainPath, type TerrainLang } from '../../lib/terrain-landing-paths'
import { useState, type FormEvent } from 'react'
import { FOUNDER_BUY, FOUNDER_COPY, HOME_SOURCE, fillFounder, founderLang, founderPath } from '../../lib/founder/founder-list'
import { founderOfferOpen } from '../../lib/pricing/founder-offer'
import { proGoUrl } from '../../lib/billing/billing-paths'
import { isBillingEnabled } from '../../lib/cloud/pro-reserve'
import { subscribeEmail } from '../../lib/subscribe'
import { trackEmailCaptured } from '../../lib/analytics'

// ── 5c. Founder list, under the workspace: the January 2027 waitlist, or the offer with its
// button to pay (yearly, the only billing it is for) once billing is on ─────────────
export function FounderListSection({ lang }: { lang: string }) {
  return founderOfferOpen() ? <FounderList lang={lang} /> : null
}

function FounderList({ lang }: { lang: string }) {
  const l = founderLang(lang)
  const c = FOUNDER_COPY[l]
  const buy = isBillingEnabled() ? FOUNDER_BUY[l] : null
  const [email, setEmail] = useState('')
  const [trap, setTrap] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = email.trim()
    if (!value || status === 'loading') return
    // Honeypot filled: answer as the Worker would (ok), send nothing.
    if (trap.trim()) { setStatus('done'); return }
    setStatus('loading')
    const r = await subscribeEmail(value, HOME_SOURCE, l, { surface: HOME_SOURCE, plan: 'pro_founder', consent: `${fillFounder(c.body, l)} ${c.privacy}` })
    if (r.ok || r.already) {
      trackEmailCaptured({ source: HOME_SOURCE, already_subscribed: !!r.already, locale: l }, { surface: 'home_founder' })
      setStatus('done')
    } else {
      setStatus('error')
    }
  }

  return (
    <section id="founder-list" {...{ [SECTION_ATTR]: 'founder' }} className="pb-9 sm:pb-[88px] px-4 sm:px-7" aria-labelledby="founder-heading" data-testid="home-founder">
      <div className="max-w-[1200px] mx-auto grid gap-8 lg:gap-12 lg:grid-cols-12 rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-10">
        <div className="lg:col-span-6">
          <div className={LABEL}>{(buy ?? c).label}</div>
          <h2 id="founder-heading" className={H2} style={{ fontSize: 'clamp(22px, 5vw, 32px)' }}>{fillFounder((buy ?? c).title, l)}</h2>
          <p className="text-[15px] text-[var(--text-dim)] leading-[1.6] mt-4 mb-4">{fillFounder((buy ?? c).body, l)}</p>
          <ul className="list-none m-0 p-0 flex flex-col gap-2">
            {c.points.map((p) => (
              <li key={p} className="flex gap-2.5 text-[14px] leading-[1.5]">
                <Icons.Check size={15} className="shrink-0 mt-[3px] text-[var(--accent-2)]" />
                <span>{fillFounder(p, l)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-6 flex flex-col justify-center">
          {buy ? (
            <a href={proGoUrl('year', l)} rel="nofollow" data-testid="home-founder-buy"
              className="self-start inline-flex items-center h-11 px-5 rounded-[10px] bg-[var(--accent)] text-[var(--accent-contrast)] text-[14px] font-semibold no-underline hover:brightness-90">
              {buy.cta}
            </a>
          ) : status === 'done' ? (
            <p className="text-[15px] m-0" style={{ color: 'var(--ok)' }} role="status">{c.ok}</p>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-2" noValidate={false}>
              <label htmlFor="home-founder-email" className="text-[13px] text-[var(--text-dim)]">{c.emailLabel}</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="home-founder-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={c.placeholder}
                  className="w-full sm:flex-1 min-w-0 h-11 shrink-0 px-3 text-[16px] sm:text-[15px] rounded-[10px] bg-[var(--bg)] border border-[var(--border-strong)] text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className="shrink-0 h-11 px-5 rounded-[10px] border border-[var(--border-strong)] bg-transparent text-[var(--text)] text-[14px] font-semibold cursor-pointer hover:bg-[var(--surface)] disabled:opacity-60"
                >
                  {status === 'loading' ? c.saving : c.submit}
                </button>
              </div>
              <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
                <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label>
              </div>
              {status === 'error' && <p className="text-[14px] m-0" style={{ color: 'var(--danger)' }} role="alert">{c.err}</p>}
              <p className="text-[13px] text-[var(--text-dim)] m-0 leading-[1.5]">
                {c.privacy} <a href="/privacy/" className="text-[var(--accent-2)] underline underline-offset-2">{c.privacyLink}</a>
              </p>
            </form>
          )}
          <p className="mt-4 mb-0">
            <a href={founderPath(l)} className={LINK} data-testid="home-founder-more">{buy ? buy.label : c.more}<Icons.ArrowRight size={14} /></a>
          </p>
        </div>
      </div>
    </section>
  )
}

const SECTION = 'border-t border-[var(--border)] py-9 sm:py-[88px] px-4 sm:px-7'
const LABEL = 'text-[13px] text-[var(--accent-2)] font-medium mb-2 sm:mb-2.5'
const H2 = 'font-medium tracking-[-0.042em] leading-[1.06] m-0 text-balance'
const H2_SIZE = { fontSize: 'clamp(24px, 6vw, 40px)' }
const LINK = 'inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--accent-2)] no-underline hover:underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer text-left'

// ── 2. Proof: one model checked and repaired, in motion ────────────────────────────────────────
export function ProofSection({ lang, onOpenUpload }: { lang: string; onOpenUpload: () => void }) {
  const c = STORY[homeLang(lang)].proof
  return (
    <section id="proof" {...{ [SECTION_ATTR]: 'proof' }} className={SECTION} aria-labelledby="proof-heading">
      <div className="max-w-[1200px] mx-auto grid gap-6 lg:gap-12 lg:grid-cols-12 items-center">
        <div className="lg:col-span-4">
          <div className={LABEL}>{c.label}</div>
          <h2 id="proof-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
          <p className="text-[15px] sm:text-[16px] text-[var(--text-dim)] leading-[1.6] mt-4 mb-5">{c.body}</p>
          <button type="button" onClick={onOpenUpload} className={LINK}>
            {c.cta}
            <Icons.ArrowRight size={14} />
          </button>
        </div>
        <div className="lg:col-span-8">
          <Loop source={clip('fix', homeLang(lang))} alt={FILM_COPY[homeLang(lang)].fixAlt} lang={lang} />
          {/* The receiving side of a delivery (paid offer page). */}
          <p className="mt-3 mb-0 text-[14px] leading-[1.5]" data-testid="home-delivery-line">
            <a href={DELIVERY_LINE[homeLang(lang)].href} className="text-[var(--text-dim)] hover:text-[var(--accent-2)] underline decoration-[var(--border-strong)] underline-offset-4">{STORY[homeLang(lang)].receiving}</a>
          </p>
        </div>
      </div>
    </section>
  )
}

// ── 2b. On the real city: the Shanghai towers and the Wukang Mansion, as the viewer shows them ───
export function CitySection({ lang, georefHref }: { lang: string; georefHref: string }) {
  const c = FILM_COPY[homeLang(lang)].onCity
  const shots = SHOWCASE_COPY[homeLang(lang)].shots
  return (
    <section id="city" {...{ [SECTION_ATTR]: 'city' }} className={SECTION} aria-labelledby="city-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[720px] mb-6 sm:mb-12">
          <h2 id="city-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
          <p className="text-[15px] sm:text-[16px] text-[var(--text-dim)] leading-[1.6] mt-4 mb-0">{c.body}</p>
        </div>
        <div className="flex flex-col gap-8 sm:gap-16">
          {(['lujiazui', 'wukang'] as const).map((id, i) => (
            <article key={id} className="grid gap-5 lg:gap-12 lg:grid-cols-12 items-center">
              <div className={`lg:col-span-8 ${i % 2 ? 'lg:order-2' : ''}`}>
                <ShotFigure lang={lang} id={id} />
              </div>
              <div className="lg:col-span-4">
                <h3 className="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] leading-[1.25] m-0 mb-2.5 text-balance">{shots[id].title}</h3>
                <p className="text-[15px] text-[var(--text-dim)] leading-[1.6] m-0 mb-4">{shots[id].body}</p>
                {id === 'lujiazui' ? (
                  <a href={georefHref} className={LINK}>
                    {shots[id].cta}
                    <Icons.ArrowRight size={14} />
                  </a>
                ) : (
                  <a href={`${import.meta.env.BASE_URL}${terrainPath(homeLang(lang)).slice(1)}`} className={LINK} data-testid="home-terrain-link">
                    {TERRAIN_LINK[homeLang(lang) as TerrainLang]}
                    <Icons.ArrowRight size={14} />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

// ── 3. How it works: three steps beside the real screen ───────────────────────
export function HowSection({ lang }: { lang: string }) {
  const c = STORY[homeLang(lang)].how
  return (
    <section id="how" {...{ [SECTION_ATTR]: 'how' }} className={SECTION} aria-labelledby="how-heading">
      <div className="max-w-[1200px] mx-auto grid gap-8 lg:gap-12 lg:grid-cols-12 items-center">
        <div className="lg:col-span-5">
          <div className={LABEL}>{c.label}</div>
          <h2 id="how-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
          <ol className="list-none m-0 mt-7 p-0 flex flex-col gap-6">
            {c.steps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[28px_1fr]">
                <span className="text-[16px] font-semibold tabular-nums text-[var(--accent-2)]" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3 className="text-[16px] font-semibold tracking-tight m-0 mb-1">{s.title}</h3>
                  <p className="text-[15px] text-[var(--text-dim)] leading-[1.6] m-0">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="lg:col-span-7">
          <ShotFigure lang={lang} id="validation" />
        </div>
      </div>
    </section>
  )
}

// ── 4. The two jobs: deliver clean / accept a subcontractor's model ───────────
export function JobsSection({ lang, links }: { lang: string; links: { ids: string; delivery: string; sdk: string } }) {
  const c = STORY[homeLang(lang)].jobs
  const jobs = [
    { id: 'deliver', copy: c.deliver, shot: 'ids', href: links.ids },
    { id: 'accept', copy: c.accept, shot: 'delivery', href: links.delivery },
  ] as const
  return (
    <section id="jobs" {...{ [SECTION_ATTR]: 'jobs' }} className={SECTION} aria-labelledby="jobs-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[720px] mb-6 sm:mb-12">
          <div className={LABEL}>{c.label}</div>
          <h2 id="jobs-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
        </div>
        <div className="grid gap-8 md:gap-8 md:grid-cols-2">
          {jobs.map((j) => (
            <article key={j.id} data-job={j.id} className="flex flex-col">
              <ShotFigure lang={lang} id={j.shot} sizes="(max-width: 767px) 100vw, 600px" />
              <div className="text-[13px] font-medium text-[var(--text-dim)] mt-5 mb-1.5">{j.copy.who}</div>
              <h3 className="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] leading-[1.25] m-0 mb-2.5 text-balance">{j.copy.title}</h3>
              <p className="text-[14px] sm:text-[15px] text-[var(--text-dim)] leading-[1.6] m-0 mb-4">{j.copy.body}</p>
              <a href={j.href} className={LINK}>
                {j.copy.cta}
                <Icons.ArrowRight size={14} />
              </a>
            </article>
          ))}
        </div>
        <p className="text-[14px] text-[var(--text-dim)] mt-8 sm:mt-10 mb-0">
          {c.dev.q}{' '}
          <a href={links.sdk} className="text-[var(--accent-2)] underline underline-offset-2">{c.dev.link}</a>
        </p>
      </div>
    </section>
  )
}

// ── 5. Trust: local, open source, versions, tools ─────────────────────────────
export function TrustSection({ lang, githubUrl, onNavigateToPrivacy }: { lang: string; githubUrl: string; onNavigateToPrivacy: () => void }) {
  const c = STORY[homeLang(lang)].trust
  return (
    <section id="privacy-security" {...{ [SECTION_ATTR]: 'trust' }} className={SECTION} aria-labelledby="trust-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[720px] mb-6 sm:mb-12">
          <div className="text-[13px] font-medium mb-2 sm:mb-2.5" style={{ color: 'var(--ok)' }}>{c.label}</div>
          <h2 id="trust-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
        </div>
        <div className="grid gap-x-8 gap-y-5 sm:gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {c.items.map((it) => (
            <div key={it.title}>
              <h3 className="text-[16px] font-semibold tracking-tight m-0 mb-1.5">{it.title}</h3>
              <p className="text-[14px] text-[var(--text-dim)] leading-[1.55] m-0">{it.body}</p>
            </div>
          ))}
        </div>
        <p className="text-[14px] text-[var(--text-dim)] mt-9 mb-3">{c.tools}</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <button type="button" onClick={onNavigateToPrivacy} className={LINK} style={{ color: 'var(--ok)' }}>
            <Icons.Lock size={12} />
            {c.privacy}
          </button>
          <a href={githubUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
            {c.source}
            <Icons.ArrowRight size={14} />
          </a>
        </div>
      </div>
    </section>
  )
}

// ── 5b. The workspace: the launch film on demand + a button to /videos/ ──────
// The film shows a lazy poster; the <video preload="none"> exists only after a
// click, so nothing here competes with the hero image for LCP.
function ClipPlayer({ clip, label, short, big, sound }: { clip: Clip; label: string; short?: string; big?: boolean; sound?: boolean }) {
  const [on, setOn] = useState(false)
  const box = 'block w-full aspect-video rounded-xl border border-[var(--border)] overflow-hidden bg-[var(--surface)]'
  if (on) {
    return (
      <video className={box} controls autoPlay muted={!sound} playsInline preload="none" poster={clip.poster} width={clip.width} height={clip.height} aria-label={label}>
        <source src={clip.src} type="video/mp4" />
      </video>
    )
  }
  return (
    <button type="button" onClick={() => setOn(true)} className={`${box} relative p-0 cursor-pointer group`} aria-label={label} data-clip={clip.src}>
      {/* loading comes before src: React sets them in this order, and the other way round the picture starts at once */}
      <img loading="lazy" decoding="async" src={clip.poster} alt="" width={clip.width} height={clip.height} className="block w-full h-full object-cover" />
      <span className={`absolute left-3 top-3 max-w-[calc(100%-24px)] whitespace-nowrap inline-flex items-center gap-2 rounded-full bg-[var(--bg)] border border-[var(--border-strong)] text-[var(--text)] font-medium ${big ? 'h-10 px-4 text-[14px]' : 'h-8 px-3 text-[13px]'} group-hover:border-[var(--accent)]`}>
        <Icons.Play size={big ? 14 : 12} />
        {short ? <><span className="hidden sm:inline">{label}</span><span className="sm:hidden">{short}</span></> : label}
      </span>
    </button>
  )
}

export function WorkspaceSection({ lang }: { lang: string }) {
  const l = homeLang(lang)
  const c = WORKSPACE_COPY[l]
  const film = bigFilm(l), old = !!film?.src.endsWith('/launch.mp4'), few = shorts(l)
  const all = seeAll(l)
  return (
    <section id="workspace" {...{ [SECTION_ATTR]: 'workspace' }} className={SECTION} aria-labelledby="workspace-heading" data-testid="home-workspace">
      <div className="max-w-[1200px] mx-auto grid gap-8 lg:gap-12 lg:grid-cols-12 items-center">
        <div className="lg:col-span-5">
          <div className={LABEL}>{c.label}</div>
          <h2 id="workspace-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
          <p className="text-[15px] sm:text-[16px] text-[var(--text-dim)] leading-[1.6] mt-4 mb-6">{c.body}</p>
          <a href={`${import.meta.env.BASE_URL}${all.href.slice(1)}`} data-cta="home_videos" className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border border-[var(--border-strong)] text-[var(--text)] text-[15px] font-medium no-underline hover:border-[var(--accent)]">
            {all.label}<Icons.ArrowRight size={15} />
          </a>
        </div>
        <div className="lg:col-span-7">
          {film && <ClipPlayer clip={film} label={filmLabel(l)} short={c.play} big sound={!old} />}
          {film && film.lang !== l && <p className="text-[13px] text-[var(--text-dim)] mt-2 mb-0">{c.inEnglish}</p>}
        </div>
      </div>
      {/* One alone goes beside its words, under the large film; two or three, in columns. */}
      {few.length > 0 && (
        <ul className={`max-w-[1200px] mx-auto list-none p-0 mt-10 mb-0 grid gap-8 ${few.length === 3 ? 'md:grid-cols-3 md:gap-6' : few.length > 1 ? 'md:grid-cols-2 md:gap-6' : ''}`}>
          {few.map((x) => (
            <li key={x.id} className={few.length === 1 ? 'grid gap-4 items-center lg:grid-cols-12 lg:gap-12' : undefined}>
              <div className={few.length === 1 ? 'lg:col-span-7 lg:order-2' : undefined}><Loop source={x.wide} tall={x.tall} alt={`${x.title} ${x.line}`} lang={lang} /></div>
              <div className={few.length === 1 ? 'lg:col-span-5' : undefined}>
                <h3 className={few.length === 1 ? 'text-[20px] sm:text-[22px] font-semibold leading-[1.25] m-0 mb-2' : 'text-[17px] font-semibold leading-[1.3] mt-4 mb-1'}>{x.title}</h3>
                <p className="text-[15px] text-[var(--text-dim)] leading-[1.55] m-0">{x.line}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {(!old || few.length > 0) && <p className="max-w-[1200px] mx-auto text-[13px] text-[var(--text-dim)] mt-6 mb-0">{SOON[l]}</p>}
    </section>
  )
}

// ── 6. The paid step: delivery control, early access ──────────────────────────
export function PaidSection({ lang, deliveryHref, pricingHref, onPricingClick }: { lang: string; deliveryHref: string; pricingHref: string; onPricingClick: () => void }) {
  const c = STORY[homeLang(lang)].paid
  return (
    <section id="delivery-control" {...{ [SECTION_ATTR]: 'paid' }} className={SECTION} aria-labelledby="paid-heading">
      <div className="max-w-[1200px] mx-auto grid gap-8 lg:gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className={LABEL}>{c.label}</div>
          <h2 id="paid-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
          <p className="text-[15px] text-[var(--text-dim)] leading-[1.6] mt-4 mb-0">{c.body}</p>
        </div>
        <div className="lg:col-span-5 flex flex-col justify-center">
          <ul className="list-none m-0 p-0 flex flex-col gap-2.5 mb-6">
            {c.points.map((p) => (
              <li key={p} className="flex gap-2.5 text-[14px] leading-[1.5]">
                <Icons.Check size={15} className="shrink-0 mt-[3px] text-[var(--accent-2)]" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <a href={deliveryHref} className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] bg-[var(--accent)] text-white text-[14px] font-semibold no-underline hover:brightness-110">
              {c.cta}
              <Icons.ArrowRight size={14} />
            </a>
            <a href={pricingHref} onClick={onPricingClick} className={LINK}>{c.price}</a>
          </div>
        </div>
      </div>
    </section>
  )
}

// ── 7. More: the rest of the viewer ───────────────────────────────────────────
export function MoreSection({ lang, primary, rest }: {
  lang: string
  primary: Array<{ title: string; body: string }>
  rest: Array<{ title: string; body: string }>
}) {
  const c = STORY[homeLang(lang)].more
  const [open] = useState(() => !isPhone()) // a phone gets the titles, one tap from the text
  return (
    <section id="features" {...{ [SECTION_ATTR]: 'more' }} className={SECTION} aria-labelledby="features-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[720px] mb-6 sm:mb-12">
          <div className={LABEL}>{c.label}</div>
          <h2 id="features-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
        </div>
        <ul className="list-none m-0 p-0 grid gap-x-8 sm:gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {primary.map((f) => (
            <li key={f.title} className="border-b border-[var(--border)] sm:border-0">
              <details open={open} className="group">
                <summary onClick={open ? (e) => e.preventDefault() : undefined} tabIndex={open ? -1 : undefined} className="flex items-center justify-between gap-3 min-h-[44px] sm:min-h-0 cursor-pointer sm:cursor-default list-none [&::-webkit-details-marker]:hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
                  <h3 className="text-[15px] font-semibold tracking-tight m-0 sm:mb-1">{f.title}</h3>
                  <Icons.Chevron size={13} className="sm:hidden shrink-0 text-[var(--text-dim)] transition-transform group-open:rotate-90" />
                </summary>
                <p className="text-[14px] text-[var(--text-dim)] leading-[1.55] m-0 pb-3 sm:pb-0">{f.body}</p>
              </details>
            </li>
          ))}
        </ul>
        <p className="text-[14px] text-[var(--text-dim)] leading-[1.8] mt-9 mb-0 max-w-[900px]" data-testid="more-features">
          {rest.map((f, i) => <span key={f.title} title={f.body}>{i > 0 && ' · '}{f.title}</span>)}
        </p>
      </div>
    </section>
  )
}
