// ─── EbookPaidView ────────────────────────────────────────────────────────────
// /ebook/<route> for a PAID handbook (D-400, T-403). Sold at book.priceEur; a
// reader holding a code (from the purchase email) downloads it here.
//
// The PDF is never a static file: redemption POSTs the code to ifc-cloud-api
// (/ebook/redeem) and saves the returned bytes. Buying goes through
// /billing/ebook-checkout when VITE_BILLING_ENABLED is on; while it is off the
// buy button opens the site's usual notify-me email capture instead.
//
// Never describe the book as free or as a bonus of anything (D-400).

import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import * as Icons from './Icons'
import NotifyMeForm from './pricing/NotifyMeForm'
import { isBillingEnabled } from '../lib/cloud/pro-reserve'
import { redeemEbookCode, startEbookCheckout, saveBlob, type RedeemError } from '../lib/ebook-redeem'
import { trackEbookBuyClicked, trackEbookCodeRedeemed } from '../lib/analytics'
import { EBOOKS, type EbookMeta } from '../lib/ebook'

const BASE = (import.meta.env.BASE_URL ?? '/') as string
const url = (file: string): string => `${BASE}${file}`.replace('//', '/')
// The page and the book are English; pin the UI strings to it so a Spanish
// browser does not get a half-translated page (ES keys stay for a full translation).
const PAGE_LNG = 'en'
const hrefOf = (b: EbookMeta): string => url(b.route ? `ebook/${b.route}/` : 'ebook/')

// ── Copy (English: the book is English) ──────────────────────────────────────

const CHAPTERS: { n: string; title: string; blurb: string }[] = [
  { n: '1',  title: 'The model is in the wrong place', blurb: 'Survey point, base point, map conversion: why two disciplines land kilometres apart, and the one convention that stops it.' },
  { n: '2',  title: 'The properties never arrive', blurb: 'Mapping files, type versus instance, empty values that vanish on export, and why you never invent a Pset_ name.' },
  { n: '3',  title: 'Everything is an IfcBuildingElementProxy', blurb: 'Class mapping per category, and how to prove in the file that a wall is a wall.' },
  { n: '4',  title: 'The file is huge and slow', blurb: 'Opens in seconds in the authoring tool, takes minutes in the viewer: the geometric complexity behind it, not the file size.' },
  { n: '5',  title: 'The steel model arrives without its data', blurb: 'Profiles, grades, weights, assembly marks and phases that leave the steel model and never reach the next trade.' },
  { n: '6',  title: 'The infrastructure model is empty or misplaced', blurb: 'IFC 4.3 alignments, roads and earthworks: why the first infrastructure exports arrive empty or in the wrong place.' },
  { n: '7',  title: 'The IDS is valid, and still useless', blurb: 'A machine-readable requirement that passes schema checks yet tests nothing useful, and how to write one that does.' },
  { n: '8',  title: "The disciplines don't line up", blurb: 'Each model is right on its own; together they are not. Why coordination starts by moving models instead of resolving clashes.' },
  { n: '9',  title: 'The handover data is incomplete', blurb: 'Types, locations, manufacturers and warranties: the model has most of it, the handover file only some.' },
  { n: '10', title: 'The delivery is rejected for its names', blurb: 'File names off the naming convention, and elements with empty, duplicated or meaningless names.' },
]

const FAQS: { q: string; a: string }[] = [
  { q: 'What exactly do I get?', a: 'A PDF in English, no DRM. Ten problem chapters, each with how to confirm the problem in the file, the root cause, the fix in Revit, Archicad, Tekla Structures and Civil 3D, and a checklist to stop it coming back. Plus seven export myths, a pre-delivery checklist and a bibliography of the sources it cites.' },
  { q: 'How do I receive it after buying?', a: 'You get an email with a personal code. Enter it in the "Have a code?" box on this page and the PDF downloads immediately. The code keeps working for 90 days, from any device.' },
  { q: 'Is it tied to IFC Viewer Online?', a: 'No. Every confirmation step is something you can check in any IFC viewer, and every fix is made in the authoring tool. Where the book uses our viewer for a screenshot, it says what to look for, not which button to press.' },
  { q: 'My code does not work.', a: 'Check that you copied it whole, dashes included. Codes expire 90 days after purchase. If it still fails, reply to the email the code came in and we will send a new one.' },
]

const WHO: string[] = [
  'BIM coordinators who receive IFC files and have to explain to the author why they cannot be used.',
  'Modellers and BIM leads who export IFC and keep getting the same file sent back.',
  'Steel detailers and civil teams whose exports lose exactly the data the next trade needs.',
]

// ── Code redemption ───────────────────────────────────────────────────────────

const ERR_KEY = {
  empty: 'errEmpty', malformed: 'errMalformed', invalid: 'errInvalid', expired: 'errExpired',
  rate_limited: 'errRateLimited', unavailable: 'errUnavailable', network: 'errNetwork',
} as const satisfies Record<RedeemError, string>

function CodeBox({ book }: { book: EbookMeta }) {
  const { t } = useTranslation('common', { keyPrefix: 'emailCapture.ebookPaid', lng: PAGE_LNG })
  const [code, setCode]   = useState(() => {
    if (typeof window === 'undefined') return ''
    return new URLSearchParams(window.location.search).get('code') ?? ''
  })
  const [state, setState] = useState<'idle' | 'checking' | 'done'>('idle')
  const [error, setError] = useState<RedeemError | null>(null)
  const blobRef  = useRef<Blob | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // A code in the URL (the purchase email links here) → bring the box into view, focused.
  useEffect(() => {
    if (!code || !inputRef.current) return
    inputRef.current.scrollIntoView({ block: 'center' })
    inputRef.current.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onSubmit = useCallback(async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    setState('checking')
    const r = await redeemEbookCode(code)
    if (r.ok) {
      blobRef.current = r.blob
      trackEbookCodeRedeemed({ book: book.id, result: 'ok' })
      saveBlob(r.blob, book.filename)
      setState('done')
      return
    }
    if (r.error !== 'empty') trackEbookCodeRedeemed({ book: book.id, result: r.error })
    setError(r.error)
    setState('idle')
  }, [code, book])

  if (state === 'done') {
    return (
      <div role="status" className="rounded-2xl border px-5 py-5" style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}>
        <p className="flex items-center gap-2 text-[15px] font-semibold text-[var(--text)]">
          <Icons.OK size={17} className="text-[var(--ok)]" aria-hidden="true" />
          {t('thanksTitle')}
        </p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--text-dim)]">{t('thanksBody')}</p>
        <button
          type="button"
          onClick={() => blobRef.current && saveBlob(blobRef.current, book.filename)}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[12.5px] font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]"
          style={{ borderColor: 'var(--border-strong)', background: 'var(--surface)' }}
        >
          <Icons.Download size={14} aria-hidden="true" />
          {t('downloadAgain')}
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} id="code" className="rounded-2xl border px-5 py-5" style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}>
      <label htmlFor={`ebook-code-${book.id}`} className="text-[14px] font-semibold text-[var(--text)]">{t('codeLabel')}</label>
      <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-dim)]">{t('codeHelp')}</p>
      <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
        <input
          ref={inputRef}
          id={`ebook-code-${book.id}`}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={t('codePlaceholder')}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `ebook-code-err-${book.id}` : undefined}
          className="flex-1 rounded-xl border px-4 py-2.5 font-mono text-[13.5px] uppercase tracking-wide text-[var(--text)] outline-none transition-colors placeholder:normal-case placeholder:text-[var(--text-faint)] focus:border-[var(--accent)]"
          style={{ borderColor: error ? 'var(--err, #e5484d)' : 'var(--border-strong)', background: 'var(--surface)' }}
        />
        <button
          type="submit"
          disabled={state === 'checking'}
          className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-[13.5px] font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
          style={{ borderColor: 'var(--border-strong)', background: 'var(--surface)' }}
        >
          <Icons.Download size={14} aria-hidden="true" />
          {state === 'checking' ? t('redeeming') : t('redeem')}
        </button>
      </div>
      {error && (
        <p id={`ebook-code-err-${book.id}`} role="alert" className="mt-2.5 text-[12px] leading-relaxed" style={{ color: 'var(--err, #e5484d)' }}>
          {t(ERR_KEY[error])}
        </p>
      )}
    </form>
  )
}

// ── Buy ───────────────────────────────────────────────────────────────────────

function BuyBox({ book, surface }: { book: EbookMeta; surface: 'hero' | 'footer' }) {
  const { t } = useTranslation('common', { keyPrefix: 'emailCapture.ebookPaid', lng: PAGE_LNG })
  const billing = isBillingEnabled()
  const [open, setOpen]       = useState(false)
  const [busy, setBusy]       = useState(false)
  const [failed, setFailed]   = useState(false)
  const price = book.priceEur ?? 19

  const onBuy = useCallback(async (): Promise<void> => {
    trackEbookBuyClicked({ book: book.id, billing: billing ? 'on' : 'off' })
    if (!billing) { setOpen(true); return }
    setBusy(true)
    setFailed(false)
    const to = await startEbookCheckout()
    if (to) { window.location.assign(to); return }
    setBusy(false)
    setFailed(true)
  }, [book, billing])

  return (
    <div>
      <button
        type="button"
        onClick={onBuy}
        disabled={busy}
        data-surface={surface}
        className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-[15px] font-semibold text-white transition-opacity disabled:opacity-60"
        style={{ background: 'var(--accent)' }}
      >
        {busy ? t('buying') : t('buy', { price })}
        {!busy && <Icons.ArrowRight size={14} aria-hidden="true" />}
      </button>
      {failed && <p role="alert" className="mt-2 text-[12px]" style={{ color: 'var(--err, #e5484d)' }}>{t('buyError')}</p>}
      {open && !billing && (
        <div className="mt-4 max-w-md">
          <NotifyMeForm
            source={`ebook_waitlist:${book.id}`}
            label={t('notifyLabel')}
            text={{ submit: t('notifySubmit'), thanks: t('notifyThanks'), error: t('notifyError') }}
          />
        </div>
      )}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function EbookPaidView({ onNavigateToLanding, book }: { onNavigateToLanding: () => void; book: EbookMeta }) {
  const reduced = useReducedMotion()
  const price   = book.priceEur ?? 19
  const others  = EBOOKS.filter(b => b.id !== book.id && !b.paid)
  const { i18n } = useTranslation()

  useEffect(() => {
    const prev = document.title
    document.title = `${book.title} — ${book.pages}-page PDF · IFC Viewer Online`
    return () => { document.title = prev }
  }, [book, i18n.language])

  const samples = [1, 2, 3].map(n => url(`ebook/${book.id}/sample-${n}.png`))

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)', color: 'var(--text)', position: 'relative' }}>
      <header className="border-b border-[var(--border)] px-4 sm:px-7 py-4 flex items-center gap-3 sticky top-0 z-10" style={{ background: 'var(--bg)' }}>
        <button onClick={onNavigateToLanding} className="flex items-center gap-2 text-[var(--text-dim)] hover:text-[var(--text)] transition-colors">
          <Icons.Logo size={18} aria-hidden="true" />
          <span className="text-[13px] font-semibold tracking-tight">IFC Viewer Online</span>
        </button>
        <a href={url('blog/')} className="ml-auto text-[12px] text-[var(--text-dim)] hover:text-[var(--text)] transition-colors">Blog</a>
      </header>

      <main className="flex-1">
        {/* ── Hero ── */}
        <section className="px-4 sm:px-7 pt-12 pb-16 sm:pt-20 sm:pb-24">
          <div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-[1fr_minmax(0,340px)] lg:items-start lg:gap-16">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium tracking-wide"
                 style={{ borderColor: 'var(--border-strong)', background: 'var(--surface)', color: 'var(--accent-2)' }}>
                Troubleshooting handbook <span className="text-[var(--text-faint)]">·</span> {book.pages} pages
              </p>
              <h1 className="mt-5 font-serif text-[40px] leading-[1.04] tracking-tight sm:text-[54px]">{book.title}</h1>
              <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-[var(--text-dim)]">{book.subtitle}.</p>

              <div className="mt-8 flex flex-wrap items-end gap-x-6 gap-y-3">
                <p className="font-serif text-[44px] leading-none text-[var(--text)]">{price} €</p>
                <p className="pb-1 text-[12px] text-[var(--text-faint)]">PDF · English · no DRM</p>
              </div>
              <div className="mt-5"><BuyBox book={book} surface="hero" /></div>
              <div className="mt-6 max-w-xl"><CodeBox book={book} /></div>
            </div>

            <motion.div
              initial={reduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="mx-auto w-full max-w-[300px] lg:sticky lg:top-24"
            >
              <img
                src={url(book.coverFile)} alt={`Cover of ${book.title}`} width={794} height={1123}
                className="w-full rounded-lg"
                style={{ boxShadow: '0 30px 60px -20px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.06)' }}
              />
            </motion.div>
          </div>
        </section>

        {/* ── What's inside ── */}
        <section className="border-t px-4 sm:px-7 py-16 sm:py-20" style={{ borderColor: 'var(--border)' }}>
          <div className="mx-auto max-w-5xl">
            <h2 className="font-serif text-[30px] tracking-tight sm:text-[36px]">Ten problems, each one solved end to end</h2>
            <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-[var(--text-dim)]">
              Every chapter follows the same path: the symptom as the recipient reports it, how to confirm it in the
              IFC file, the root cause, the fix in Revit, Archicad, Tekla Structures and Civil 3D, and a checklist to
              keep it from coming back.
            </p>
            <ol className="mt-10 grid gap-x-10 gap-y-7 sm:grid-cols-2">
              {CHAPTERS.map((c) => (
                <li key={c.n} className="border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                  <p className="text-[10.5px] font-medium uppercase tracking-[.14em] text-[var(--accent-2)]">Problem {c.n}</p>
                  <p className="mt-1.5 text-[15px] font-semibold text-[var(--text)]">{c.title}</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-dim)]">{c.blurb}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Sample pages ── */}
        <section className="border-t px-4 sm:px-7 py-16 sm:py-20" style={{ borderColor: 'var(--border)' }}>
          <div className="mx-auto max-w-5xl">
            <h2 className="font-serif text-[30px] tracking-tight sm:text-[36px]">Look inside</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-3">
              {samples.map((src, i) => (
                <img
                  key={src} src={src} alt={`Sample page ${i + 1} of ${book.title}`} width={900} height={1273} loading="lazy"
                  className="w-full rounded-md bg-white"
                  style={{ boxShadow: '0 18px 40px -18px rgba(0,0,0,.6), 0 0 0 1px rgba(255,255,255,.06)' }}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ── Who it is for ── */}
        <section className="border-t px-4 sm:px-7 py-16 sm:py-20" style={{ borderColor: 'var(--border)' }}>
          <div className="mx-auto max-w-5xl">
            <h2 className="font-serif text-[30px] tracking-tight sm:text-[36px]">Who it is for</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-3">
              {WHO.map((w) => (
                <li key={w} className="rounded-xl border px-5 py-4 text-[13.5px] leading-relaxed text-[var(--text-dim)]" style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}>{w}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section className="border-t px-4 sm:px-7 py-16 sm:py-20" style={{ borderColor: 'var(--border)' }}>
          <div className="mx-auto max-w-3xl">
            <h2 className="font-serif text-[30px] tracking-tight sm:text-[36px]">Questions</h2>
            <dl className="mt-8 space-y-6">
              {FAQS.map((f) => (
                <div key={f.q} className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
                  <dt className="text-[14.5px] font-semibold text-[var(--text)]">{f.q}</dt>
                  <dd className="mt-2 text-[13.5px] leading-relaxed text-[var(--text-dim)]">{f.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── Closing ── */}
        <section className="border-t px-4 sm:px-7 py-16 sm:py-20" style={{ borderColor: 'var(--border)' }}>
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-serif text-[30px] tracking-tight sm:text-[38px]">Stop re-exporting the same file</h2>
            <p className="mx-auto mt-3 max-w-lg text-[14px] leading-relaxed text-[var(--text-dim)]">
              {book.pages} pages, {price} €. One avoided round of re-exports pays for it.
            </p>
            <div className="mt-7 flex justify-center"><BuyBox book={book} surface="footer" /></div>
            {others.length > 0 && (
              <p className="mt-8 text-[12.5px] text-[var(--text-faint)]">
                Also from us:{' '}
                {others.map((b, i) => (
                  <span key={b.id}>
                    {i > 0 && ' · '}
                    <a href={hrefOf(b)} className="underline decoration-[var(--border-strong)] underline-offset-2 hover:text-[var(--text-dim)]">{b.title}</a>
                  </span>
                ))}
              </p>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] px-4 sm:px-7 py-5 text-[11px] text-[var(--text-faint)]">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 IFC Viewer Online</span>
          <span className="flex gap-4">
            <a href={url('blog/')} className="hover:text-[var(--text)] transition-colors">Blog</a>
            <a href={url('privacy')} className="hover:text-[var(--text)] transition-colors">Privacy</a>
            <a href={url('terms')} className="hover:text-[var(--text)] transition-colors">Terms</a>
            <button onClick={onNavigateToLanding} className="hover:text-[var(--text)] transition-colors bg-transparent border-0 p-0 cursor-pointer">← Back to home</button>
          </span>
        </div>
      </footer>
    </div>
  )
}
