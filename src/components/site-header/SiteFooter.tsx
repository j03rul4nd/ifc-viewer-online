// The footer of the public site inside the app. Markup, words and styles come from
// lib/site-nav/site-footer.ts, the same source the static pages print.
import React, { useInsertionEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { asNavLang } from '../../lib/site-nav/site-nav'
import { SITE_FOOTER_CSS, siteFooterHtml, type FooterOptions } from '../../lib/site-nav/site-footer'

interface SiteFooterProps extends FooterOptions {
  /** Language of the page when it is not the app's (blog articles). */
  lang?: string
  /** Takes a click that the app can follow without loading the page; true when it did. */
  onLink?: (path: string) => boolean
}

export default function SiteFooter({ lang, langs, related, withdrawal, onLink }: SiteFooterProps) {
  const { i18n } = useTranslation()
  const l = asNavLang(lang ?? i18n.language)
  useInsertionEffect(() => {
    if (document.getElementById('site-footer-css')) return
    const el = document.createElement('style')
    el.id = 'site-footer-css'
    el.textContent = SITE_FOOTER_CSS
    document.head.appendChild(el)
  }, [])
  const key = JSON.stringify([langs, related, withdrawal])
  const inner = useMemo(() => {
    const html = siteFooterHtml(l, { langs, related, withdrawal }), base = import.meta.env.BASE_URL
    return { __html: base && base !== '/' ? html.replace(/href="\//g, `href="${base}`).replace(/url\(\//g, `url(${base}`) : html }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l, key])
  const click = (e: React.MouseEvent) => {
    if (!onLink || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    const href = (e.target as Element).closest('a')?.getAttribute('href')
    if (href?.startsWith('/') && onLink(href)) e.preventDefault()
  }
  return <div className="contents" onClick={click} dangerouslySetInnerHTML={inner} />
}
