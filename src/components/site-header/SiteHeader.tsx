// ─── SiteHeader ───────────────────────────────────────────────────────────────
// The header of the public site inside the app (home, blog, legal, account).
// Markup, words, styles and behaviour come from lib/site-nav, the same source the
// static pages print, so both sides of the site cannot drift apart. This file only
// connects it to the app: theme, language and navigation without a reload.

import React, { useEffect, useInsertionEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { SITE_HEADER_CSS, asNavLang, blogPath, siteHeaderHtml } from '../../lib/site-nav/site-nav'
import { pricingPath } from '../../lib/pricing/pricing-paths'
import { trackProEntryClick } from '../../lib/analytics'
import { useTheme } from '../../theme'
import { mountSiteHeader, type SiteHeaderOptions } from '../../lib/site-nav/behaviour.js'

export interface SiteHeaderProps {
  /** Language of the page when it is not the app's (blog articles). */
  lang?: string
  /** Page path, to mark it in the menu. Default: the address. */
  path?: string
  /** The logo. */
  onHome: () => void
  /** "Open the viewer". Default: the home, which offers it first. */
  onOpen?: () => void
  onBlog?: (lang: string) => void
  /** Changes the language in place; without it the select uses `langs`. */
  onLang?: (code: string) => void
  langs?: SiteHeaderOptions['langs']
  /** For a page that keeps its own light or dark choice. */
  onTheme?: () => void
}

/** Pages of the app itself: reached by changing the address, without loading it again. */
const APP_PAGE = /^\/(sign-in|sign-up|account|dashboard)(\/|\?|$)/

export function useSiteHeaderCss(): void {
  useInsertionEffect(() => {
    if (document.getElementById('site-header-css')) return
    const el = document.createElement('style')
    el.id = 'site-header-css'
    el.textContent = SITE_HEADER_CSS
    document.head.appendChild(el)
  }, [])
}

function goInApp(href: string): void {
  history.pushState(null, '', href)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export default function SiteHeader(props: SiteHeaderProps) {
  useSiteHeaderCss()
  const { i18n } = useTranslation()
  const lang = asNavLang(props.lang ?? i18n.language)
  const path = props.path ?? window.location.pathname
  const { resolvedTheme, setMode } = useTheme()
  const host = useRef<HTMLDivElement>(null)
  const flip = props.onTheme ?? (() => setMode(resolvedTheme === 'dark' ? 'light' : 'dark'))
  const live = useRef({ ...props, flip })
  live.current = { ...props, flip }

  const html = useMemo(() => {
    const out = siteHeaderHtml(lang, { path, app: true })
    const base = import.meta.env.BASE_URL
    return base && base !== '/' ? out.replace(/href="\//g, `href="${base}`) : out
  }, [lang, path])
  // One object per text: React must not write the same menu again and close it.
  const inner = useMemo(() => ({ __html: html }), [html])

  const inPlace = !!props.onLang
  const langs = props.langs
  const langKey = langs?.map((l) => l.href).join()
  useEffect(() => {
    const root = host.current?.querySelector<HTMLElement>('.sn')
    if (!root) return
    return mountSiteHeader(root, {
      langs: langs ?? [],
      onLang: inPlace ? (code) => live.current.onLang?.(code) : undefined,
      onTheme: () => live.current.flip(),
      onLink: (a, e) => {
        const p = live.current, href = a.getAttribute('href') ?? ''
        if (path === '/' && href.endsWith(pricingPath(lang))) trackProEntryClick({ source: 'landing' })
        const act = a.hasAttribute('data-sn-open') ? (p.onOpen ?? p.onHome)
          : a.classList.contains('sn-logo') ? p.onHome
          : href.endsWith(blogPath(lang)) && p.onBlog ? () => p.onBlog!(lang)
          : APP_PAGE.test(href) ? () => goInApp(href)
          : null
        if (act) { e.preventDefault(); act() }
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, inPlace, langKey, lang])

  // `contents`: the wrapper takes no box, so the sticky header sticks to the page.
  return <div ref={host} data-site-header className="contents" dangerouslySetInnerHTML={inner} />
}
