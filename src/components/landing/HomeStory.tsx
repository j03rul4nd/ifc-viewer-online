// ─── Home page: the story sections ────────────────────────────────────────────
// proof → how → jobs → trust → paid → more (T-396). Copy in home-story.ts.
// One filled button per screen at most; everything else is a text link.

import * as Icons from '../Icons'
import { homeLang } from './home-copy'
import { STORY } from './home-story'
import { SHOWCASE_COPY } from './home-showcase'
import { ShotFigure } from './HomeShowcase'
import { SECTION_ATTR } from './section-views'
import { WORKSPACE_AREAS, WORKSPACE_COPY, AREA_CLIP, areaHref, clipFor, filmLabel, type Clip } from './home-workspace'
import { TERRAIN_LINK, terrainPath, type TerrainLang } from '../../lib/terrain-landing-paths'
import { useState, type FormEvent } from 'react'
import { FOUNDER_COPY, HOME_SOURCE, fillFounder, founderLang, founderPath } from '../../lib/founder/founder-list'
import { subscribeEmail } from '../../lib/subscribe'
import { trackEmailCaptured } from '../../lib/analytics'

// ── 2b. Founder list: the January 2027 waitlist, after the proof ─────────────
export function FounderListSection({ lang }: { lang: string }) {
  const l = founderLang(lang)
  const c = FOUNDER_COPY[l]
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
    <section id="founder-list" {...{ [SECTION_ATTR]: 'founder' }} className={SECTION} aria-labelledby="founder-heading" data-testid="home-founder">
      <div className="max-w-[1200px] mx-auto grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className={LABEL}>{c.label}</div>
          <h2 id="founder-heading" className={H2} style={{ fontSize: 'clamp(22px, 5vw, 32px)' }}>{c.title}</h2>
          <p className="text-[15px] text-[var(--text-dim)] leading-[1.6] mt-4 mb-4">{fillFounder(c.body, l)}</p>
          <ul className="list-none m-0 p-0 flex flex-col gap-2">
            {c.points.map((p) => (
              <li key={p} className="flex gap-2.5 text-[14px] leading-[1.5]">
                <Icons.Check size={15} className="shrink-0 mt-[3px] text-[var(--accent-2)]" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-6 flex flex-col justify-center">
          {status === 'done' ? (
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
                  className="flex-1 min-w-0 h-11 px-3 text-[15px] rounded-[10px] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] outline-none focus:border-[var(--accent)]"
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
            <a href={founderPath(l)} className={LINK} data-testid="home-founder-more">{c.more}<Icons.ArrowRight size={14} /></a>
          </p>
        </div>
      </div>
    </section>
  )
}

const SECTION = 'border-t border-[var(--border)] py-14 sm:py-[88px] px-4 sm:px-7'
const LABEL = 'text-[13px] text-[var(--accent-2)] font-medium mb-2 sm:mb-2.5'
const H2 = 'font-semibold tracking-[-0.03em] m-0 text-balance'
const H2_SIZE = { fontSize: 'clamp(24px, 6vw, 40px)' }
const LINK = 'inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--accent-2)] no-underline hover:underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer text-left'

// ── 2. Proof: the Health Score capture ────────────────────────────────────────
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
          <ShotFigure lang={lang} id="validation" />
        </div>
      </div>
    </section>
  )
}

// ── 3. How it works: three numbered steps ─────────────────────────────────────
export function HowSection({ lang }: { lang: string }) {
  const c = STORY[homeLang(lang)].how
  return (
    <section id="how" {...{ [SECTION_ATTR]: 'how' }} className={SECTION} aria-labelledby="how-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[720px] mb-8 sm:mb-12">
          <div className={LABEL}>{c.label}</div>
          <h2 id="how-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
        </div>
        <ol className="list-none m-0 p-0 grid gap-4 sm:gap-6 md:grid-cols-3">
          {c.steps.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <div className="text-[24px] font-semibold tracking-tight mb-3 text-[var(--accent-2)]" aria-hidden="true">{i + 1}</div>
              <h3 className="text-[16px] font-semibold tracking-tight m-0 mb-2">{s.title}</h3>
              <p className="text-[14px] text-[var(--text-dim)] leading-[1.6] m-0">{s.body}</p>
            </li>
          ))}
        </ol>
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
        <div className="max-w-[720px] mb-8 sm:mb-12">
          <div className={LABEL}>{c.label}</div>
          <h2 id="jobs-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
        </div>
        <div className="grid gap-10 md:gap-8 md:grid-cols-2">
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
        <p className="text-[14px] text-[var(--text-dim)] mt-10 mb-0">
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
        <div className="max-w-[720px] mb-8 sm:mb-12">
          <div className="text-[13px] font-medium mb-2 sm:mb-2.5" style={{ color: 'var(--ok)' }}>{c.label}</div>
          <h2 id="trust-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
        </div>
        <div className="lp-card-grid grid border border-[var(--border)] rounded-xl sm:rounded-2xl overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
          {c.items.map((it) => (
            <div key={it.title} className="p-5 sm:p-6 bg-[var(--surface)]">
              <h3 className="text-[15px] font-semibold tracking-tight m-0 mb-1.5">{it.title}</h3>
              <p className="text-[14px] text-[var(--text-dim)] leading-[1.55] m-0">{it.body}</p>
            </div>
          ))}
        </div>
        <p className="text-[14px] text-[var(--text-dim)] mt-6 mb-3">{c.tools}</p>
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

// ── 5b. The workspace: launch film + one card per area, clips on demand ──────
// A card shows a lazy poster; the <video preload="none"> exists only after a
// click, so nothing here competes with the hero image for LCP.
function ClipPlayer({ clip, label, short, big }: { clip: Clip; label: string; short?: string; big?: boolean }) {
  const [on, setOn] = useState(false)
  const box = 'block w-full aspect-video rounded-xl border border-[var(--border)] overflow-hidden bg-[var(--surface)]'
  if (on) {
    return (
      <video className={box} controls autoPlay muted playsInline preload="none" poster={clip.poster} width={clip.width} height={clip.height} aria-label={label}>
        <source src={clip.src} type="video/mp4" />
      </video>
    )
  }
  return (
    <button type="button" onClick={() => setOn(true)} className={`${box} relative p-0 cursor-pointer group`} aria-label={label} data-clip={clip.src}>
      <img src={clip.poster} alt="" width={clip.width} height={clip.height} loading="lazy" decoding="async" className="block w-full h-full object-cover" />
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
  const film = clipFor('launch', l)
  return (
    <section id="workspace" {...{ [SECTION_ATTR]: 'workspace' }} className={SECTION} aria-labelledby="workspace-heading" data-testid="home-workspace">
      <div className="max-w-[1200px] mx-auto">
        <div className="grid gap-6 lg:gap-12 lg:grid-cols-12 items-center mb-10 sm:mb-14">
          <div className="lg:col-span-5">
            <div className={LABEL}>{c.label}</div>
            <h2 id="workspace-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
            <p className="text-[15px] sm:text-[16px] text-[var(--text-dim)] leading-[1.6] mt-4 mb-0">{c.body}</p>
          </div>
          <div className="lg:col-span-7">
            {film && <ClipPlayer clip={film} label={filmLabel(l)} short={c.play} big />}
            {film && film.lang !== l && <p className="text-[13px] text-[var(--text-dim)] mt-2 mb-0">{c.inEnglish}</p>}
          </div>
        </div>
        <div className="grid gap-10 sm:gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {WORKSPACE_AREAS.map((area) => {
            const id = AREA_CLIP[area]
            const clip = id ? clipFor(id, l) : null
            const item = c.items[area]
            return (
              <article key={area} data-area={area} className="flex flex-col">
                {clip && <ClipPlayer clip={clip} label={c.play} />}
                <h3 className={`text-[16px] font-semibold tracking-tight m-0 mb-1.5 ${clip ? 'mt-4' : ''}`}>{item.title}</h3>
                <p className="text-[14px] text-[var(--text-dim)] leading-[1.55] m-0 mb-3">{item.body}</p>
                {clip && clip.lang !== l && <p className="text-[13px] text-[var(--text-dim)] m-0 mb-2">{c.inEnglish}</p>}
                <a href={`${import.meta.env.BASE_URL}${areaHref(area, l).slice(1)}`} className={LINK}>{c.more}<Icons.ArrowRight size={14} /></a>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

// ── 6. The paid step: delivery control, early access ──────────────────────────
export function PaidSection({ lang, deliveryHref, pricingHref, onPricingClick }: { lang: string; deliveryHref: string; pricingHref: string; onPricingClick: () => void }) {
  const c = STORY[homeLang(lang)].paid
  return (
    <section id="delivery-control" {...{ [SECTION_ATTR]: 'paid' }} className={SECTION} aria-labelledby="paid-heading">
      <div className="max-w-[1200px] mx-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 sm:p-10 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className={LABEL}>{c.label}</div>
          <h2 id="paid-heading" className={H2} style={{ fontSize: 'clamp(22px, 5vw, 34px)' }}>{c.title}</h2>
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
export function MoreSection({ lang, links, primary, rest }: {
  lang: string
  links: { properties: string; aerial: string }
  primary: Array<{ title: string; body: string }>
  rest: Array<{ title: string; body: string }>
}) {
  const c = STORY[homeLang(lang)].more
  const shots = SHOWCASE_COPY[homeLang(lang)].shots
  return (
    <section id="features" {...{ [SECTION_ATTR]: 'more' }} className={SECTION} aria-labelledby="features-heading">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[720px] mb-8 sm:mb-12">
          <div className={LABEL}>{c.label}</div>
          <h2 id="features-heading" className={H2} style={H2_SIZE}>{c.title}</h2>
        </div>
        <div className="grid gap-10 md:gap-8 md:grid-cols-2">
          {(['properties', 'aerial'] as const).map((id) => (
            <article key={id}>
              <ShotFigure lang={lang} id={id} sizes="(max-width: 767px) 100vw, 600px" />
              <h3 className="text-[17px] font-semibold tracking-tight m-0 mt-4 mb-2">{shots[id].title}</h3>
              <p className="text-[14px] text-[var(--text-dim)] leading-[1.6] m-0 mb-3">{shots[id].body}</p>
              <a href={links[id]} className={LINK}>{shots[id].cta}<Icons.ArrowRight size={14} /></a>
              {id === 'aerial' && (
                <div className="mt-2">
                  <a href={`${import.meta.env.BASE_URL}${terrainPath(homeLang(lang)).slice(1)}`} className={LINK} data-testid="home-terrain-link">
                    {TERRAIN_LINK[homeLang(lang) as TerrainLang]}<Icons.ArrowRight size={14} />
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
        <ul className="list-none m-0 mt-12 p-0 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {primary.map((f) => (
            <li key={f.title}>
              <h3 className="text-[15px] font-semibold tracking-tight m-0 mb-1">{f.title}</h3>
              <p className="text-[14px] text-[var(--text-dim)] leading-[1.55] m-0">{f.body}</p>
            </li>
          ))}
        </ul>
        <ul className="list-none m-0 mt-8 p-0 flex flex-wrap gap-2" data-testid="more-features">
          {rest.map((f) => (
            <li key={f.title} className="text-[13px] text-[var(--text-dim)] px-3 py-1.5 rounded-full border border-[var(--border)]" title={f.body}>{f.title}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
