import React from 'react'
import LegalLayout from './LegalLayout'
import { SITE_URL } from '../../seo/config'
import { withdrawalLabel, withdrawalPath } from '../../lib/withdrawal/withdrawal-paths'

const CONTACT     = 'privacy@ifcvieweronline.eu'
const DOMAIN      = SITE_URL
const LAST_UPDATED = '2026-12-30'

// ── Prose helpers ─────────────────────────────────────────────────────────────

function H2({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2
      className="text-[17px] font-semibold tracking-tight mt-10 mb-3"
      style={{ color: 'var(--text)' }}
    >
      {n}. {children}
    </h2>
  )
}

function P({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[13.5px] leading-relaxed mb-4" style={{ color: 'var(--text-dim)' }}>
      {children}
    </p>
  )
}

function Caps({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="text-[12.5px] leading-relaxed mb-4 font-medium"
      style={{ color: 'var(--text-dim)' }}
    >
      {children}
    </p>
  )
}

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  onNavigateToLanding: () => void
}

export default function TermsOfUse({ onNavigateToLanding }: Props) {
  return (
    <LegalLayout
      pageTitle="Terms of Use"
      lastUpdated={LAST_UPDATED}
      onNavigateToLanding={onNavigateToLanding}
    >
      <H2 n={1}>Acceptance</H2>
      <P>
        By accessing or using{' '}
        <a href={DOMAIN} className="underline underline-offset-2" style={{ color: 'var(--accent)' }}>
          {DOMAIN}
        </a>{' '}
        (the "Service") you agree to these Terms. If you do not agree, do not use the Service.
      </P>

      <H2 n={2}>The Service</H2>
      <P>
        The Service is a browser-based IFC viewer and validation tool. Most of it is free. Some
        features belong to paid plans or are sold one by one, as shown on the pricing page. Validation results,
        issue lists, and health scores are provided for <strong>INFORMATIONAL purposes only</strong>.
        They are not, and must not be relied upon as, professional, engineering, surveying, or legal
        certification of a model's correctness, compliance, or fitness for any purpose. You remain
        solely responsible for verifying your IFC deliverables.
      </P>
      <P>
        <strong>Paid plans.</strong> The price, what is included and how often it renews are shown
        before you pay. Subscriptions renew for the same period until you cancel. You can cancel at
        any time from your account; the plan keeps working until the end of the period you have paid
        for. Payments are handled by Stripe: we never see your card number. If a price changes, we
        tell you by email before your next renewal and you can cancel first. Your rights as a
        consumer, including the 14-day right in section 11, are not affected by anything in these
        terms.
      </P>

      <H2 n={3}>Third-party and demo content</H2>
      <P>
        The Service may load demo models and link to third-party resources we do not control. We are
        not responsible for third-party content or its accuracy.
      </P>
      <P>
        Where a browser does not open iPhone photos by itself, the Service uses libheif and libde265,
        by Dirk Farin and struktur AG, under the GNU Lesser General Public License version 3:{' '}
        <a href="/decoders/heif/NOTICE.txt" className="underline underline-offset-2" style={{ color: 'var(--accent)' }}>
          version, source code and licence
        </a>
        .
      </P>

      <H2 n={4}>Acceptable use</H2>
      <P>
        Use the Service only for lawful purposes. You agree not to: disrupt or overload the Service
        or its infrastructure (including the rate-limited shared-report endpoint); attempt to gain
        unauthorized access; or misuse it to infringe others' rights.
      </P>

      <H2 n={5}>Disclaimer of warranties</H2>
      <Caps>
        THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE", WITHOUT WARRANTIES OF ANY KIND, WHETHER
        EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY,
        FITNESS FOR A PARTICULAR PURPOSE, ACCURACY, AND NON-INFRINGEMENT. WE DO NOT WARRANT THAT
        THE SERVICE WILL BE UNINTERRUPTED, ERROR-FREE, OR THAT ANY OUTPUT (INCLUDING VALIDATION
        RESULTS OR HEALTH SCORES) IS ACCURATE OR COMPLETE.
      </Caps>

      <H2 n={6}>Limitation of liability</H2>
      <Caps>
        TO THE MAXIMUM EXTENT PERMITTED BY LAW, WE SHALL NOT BE LIABLE FOR ANY INDIRECT,
        INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, DATA, OR
        GOODWILL, ARISING FROM YOUR USE OF (OR INABILITY TO USE) THE SERVICE. OUR TOTAL AGGREGATE
        LIABILITY FOR ALL CLAIMS SHALL NOT EXCEED EUR 50.
      </Caps>
      <P>
        Nothing in these Terms excludes or limits liability that cannot be excluded by law, including
        liability for death or personal injury caused by negligence, fraud, gross negligence, or
        wilful misconduct, or your statutory consumer rights.
      </P>

      <H2 n={7}>Indemnity</H2>
      <P>
        You agree to hold us harmless from claims arising out of your misuse of the Service or
        violation of these Terms, to the extent permitted by law.
      </P>

      <H2 n={8}>Changes and availability</H2>
      <P>
        We may modify, suspend, or discontinue the Service or these Terms at any time. The "Last
        updated" date at the top reflects the latest version. The Service is a static site hosted on
        third-party infrastructure (Cloudflare); its availability depends on that provider, and we do not
        guarantee uninterrupted access. If we stop a paid feature you have already paid for, we
        refund the unused part.
      </P>

      <H2 n={9}>Governing law</H2>
      <P>
        These Terms are governed by the laws of Spain, without prejudice to mandatory
        consumer-protection rights you may have in your country of residence.
      </P>

      <H2 n={10}>Contact</H2>
      <P>
        <a href={`mailto:${CONTACT}`} className="underline underline-offset-2" style={{ color: 'var(--accent)' }}>
          {CONTACT}
        </a>
      </P>

      <H2 n={11}>Right of withdrawal</H2>
      <P>
        If you buy from us as a consumer, you can withdraw from the contract within 14 days of the
        day you made the purchase, without giving any reason. To do so, use{' '}
        <a href={withdrawalPath('en')} className="underline underline-offset-2" style={{ color: 'var(--accent)' }} data-withdrawal>
          {withdrawalLabel('en')}
        </a>
        , which needs no account, or send any clear statement to the address above. You can use the
        model form below, but you do not have to. It is enough to send it before the 14 days end.
      </P>
      <P>
        We send you a receipt by email with the content, the date and the time of your statement. A
        person may need to look at your case first. If you withdraw within that period, we pay back
        what you paid for that purchase no later than 14 days from the day you told us, using the
        same means of payment and at no cost to you.
      </P>
      <P><strong>Model withdrawal form</strong> (complete and return this form only if you wish to withdraw from the contract)</P>
      <ul className="text-[13.5px] leading-relaxed mb-4 list-disc pl-5 flex flex-col gap-1.5" style={{ color: 'var(--text-dim)' }}>
        <li>To IFC Viewer Online, {DOMAIN}, {CONTACT}:</li>
        <li>I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract for the provision of the following service (*),</li>
        <li>Ordered on (*),</li>
        <li>Name of consumer(s),</li>
        <li>Address of consumer(s),</li>
        <li>Signature of consumer(s) (only if this form is notified on paper),</li>
        <li>Date.</li>
      </ul>
      <P>(*) Delete as appropriate.</P>
    </LegalLayout>
  )
}
