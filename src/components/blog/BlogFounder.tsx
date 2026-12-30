// ─── Founder-price email block inside a blog post ─────────────────────────────
// Same offer as the pricing page: Pro opens in January 2027, and whoever leaves
// an email hears it from us. No price or place is kept. One field, honeypot
// `website`, posts to the subscribe Worker with source `blog_founder:<slug>`. Rendered inside the
// mid/end topic CTA card so two CTAs never stack back to back.

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { subscribeEmail } from '../../lib/subscribe'
import { trackBlogCtaClicked, trackBlogCtaViewed, trackEmailCaptured } from '../../lib/analytics'
import { PRICES, formatEur } from '../../lib/pricing/plans'
import { founderTerms } from '../../lib/pricing/founder-terms'

/** Subscribe source for the founder list (Worker keeps ≤ 80 chars of [\w:.-]). */
export const blogFounderSource = (slug: string): string =>
  `blog_founder:${slug}`.replace(/[^\w:.-]/g, '').slice(0, 80)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BASE = import.meta.env.BASE_URL as string

type Status = 'idle' | 'sending' | 'done' | 'already' | 'error' | 'disabled' | 'invalid'

export default function BlogFounder(props: { slug: string; category: string; lang: string; position: 'mid' | 'end' }) {
  const { slug, category, lang, position } = props
  const { t } = useTranslation('blog', { keyPrefix: 'cta', lng: lang })
  const offer = `${t('founder.offer', { pct: PRICES.founder.discountPct })} ${founderTerms(lang).limit}`
  const [status, setStatus] = useState<Status>('idle')
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    let fired = false
    const io = new IntersectionObserver((entries) => {
      if (fired || !entries.some((e) => e.isIntersecting)) return
      fired = true
      trackBlogCtaViewed({ topic: 'founder', position, category, cta: 'founder' })
      io.disconnect()
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [position, category, slug])

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (status === 'sending') return
    const fd = new FormData(e.currentTarget)
    const email = String(fd.get('email') ?? '').trim()
    if (!EMAIL_RE.test(email)) { setStatus('invalid'); return }
    // Honeypot filled = bot: show the thank-you, send nothing.
    if (String(fd.get('website') ?? '')) { setStatus('done'); return }
    setStatus('sending')
    trackBlogCtaClicked({ topic: 'founder', position, category, target: 'founder', cta: 'founder' })
    const source = blogFounderSource(slug)
    const r = await subscribeEmail(email, source, lang.slice(0, 2), {
      surface: 'blog_founder', plan: 'pro_founder', consent: `${offer} ${t('founder.consent')}`,
    })
    if (r.ok || r.already) {
      trackEmailCaptured({ source, already_subscribed: !!r.already, locale: lang })
      setStatus(r.already ? 'already' : 'done')
    } else setStatus(r.disabled ? 'disabled' : 'error')
  }

  const price = formatEur(PRICES.pro.monthly, lang)
  return (
    <div ref={ref} data-cta={`blog_${position}_founder`} role="region" aria-label={t('founder.aria')}
      className="mt-5 border-t border-[var(--border)] pt-4">
      <p className="text-[15px] font-semibold text-[var(--text)]">{t('founder.title')}</p>
      <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-dim)]">
        {offer} {t('founder.price', { price, interpolation: { escapeValue: false } })}
      </p>
      {status === 'done' || status === 'already' ? (
        <p role="status" className="mt-3 text-[14px] text-[var(--text)]">{t(status === 'done' ? 'founder.thanks' : 'founder.already')}</p>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-3 grid gap-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input name="email" type="email" autoComplete="email" required maxLength={254}
              placeholder={t('founder.placeholder')} aria-label={t('founder.emailLabel')}
              className="ed-focus min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[14px] text-[var(--text)] placeholder:text-[var(--text-dim)]" />
            {/* Honeypot: hidden from people, filled by bots. */}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
            <button type="submit" disabled={status === 'sending'}
              className="ed-focus shrink-0 rounded-md bg-[var(--accent)] px-4 py-2 text-[14px] font-semibold text-white hover:brightness-110 disabled:opacity-60">
              {t('founder.submit')}
            </button>
          </div>
          <p className="text-[13px] leading-snug text-[var(--text-dim)]">
            {t('founder.consent')}{' '}
            <a href={`${BASE}privacy`.replace('//', '/')} className="underline underline-offset-2 hover:text-[var(--text)]">{t('lead.privacyLink')}</a>
          </p>
          {status === 'invalid' && <p role="alert" className="text-[13px] text-[var(--danger,#e5484d)]">{t('lead.errorEmail')}</p>}
          {status === 'error' && <p role="alert" className="text-[13px] text-[var(--danger,#e5484d)]">{t('founder.error')}</p>}
          {status === 'disabled' && <p role="status" className="text-[13px] text-[var(--text-dim)]">{t('founder.disabled')}</p>}
        </form>
      )}
    </div>
  )
}
