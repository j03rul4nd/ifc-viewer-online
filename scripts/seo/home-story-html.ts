// ─── Home page story as static HTML ──────────────────────────────────────────
// The first paint of the ten homes (static-home.ts moves it into #root) says
// what the React page says, in the same order: src/components/landing/home-story.ts
// is the only copy. Used by generate-lang-shells.ts (nine languages) and by
// injectLandingContent() in vite.config.ts (English).

import { STORY } from '../../src/components/landing/home-story'
import { WORKSPACE_AREAS, WORKSPACE_COPY, AREA_CLIP, areaHref, clipFor, filmLabel } from '../../src/components/landing/home-workspace'
import { homeLang } from '../../src/components/landing/home-copy'
import { DELIVERY_SLUG } from '../../src/components/landing/home-showcase'
import { validatorPath } from '../../src/lib/localized-landings'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import { FOUNDER_COPY, fillFounder, founderLang, founderPath } from '../../src/lib/founder/founder-list'

const SITE = 'https://www.ifcvieweronline.eu'
const GITHUB = 'https://github.com/j03rul4nd/ifc-viewer-online'

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Hero text under the h1: what happens, the facts, the delivery link. */
export function storyHeroHtml(lang: string): string {
  const c = STORY[homeLang(lang)]
  return [
    `<p>${esc(c.sub)}</p>`,
    `<p>${esc(c.facts)}</p>`,
    `<p><a href="${SITE}/${DELIVERY_SLUG[homeLang(lang)]}/">${esc(c.receiving)}</a></p>`,
  ].join('\n')
}

/** proof → how → jobs → trust → paid, as sections with h2/h3. */
export function storySectionsHtml(lang: string): string {
  const l = homeLang(lang)
  const c = STORY[l]
  const delivery = `${SITE}/${DELIVERY_SLUG[l]}/`
  const a = (href: string, text: string) => `<a href="${href}">${esc(text)}</a>`
  return [
    `<section><h2>${esc(c.proof.title)}</h2><p>${esc(c.proof.body)}</p></section>`,
    founderHtml(lang),
    `<section><h2>${esc(c.how.title)}</h2><ol>${c.how.steps.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`).join('')}</ol></section>`,
    `<section><h2>${esc(c.jobs.title)}</h2>` +
      `<article><h3>${esc(c.jobs.deliver.title)}</h3><p>${esc(c.jobs.deliver.body)}</p><p>${a(`${SITE}/${validatorPath(l)}`, c.jobs.deliver.cta)}</p></article>` +
      `<article><h3>${esc(c.jobs.accept.title)}</h3><p>${esc(c.jobs.accept.body)}</p><p>${a(delivery, c.jobs.accept.cta)}</p></article>` +
      `<p>${esc(c.jobs.dev.q)} ${a(`${SITE}/sdk/`, c.jobs.dev.link)}</p></section>`,
    `<section><h2>${esc(c.trust.title)}</h2>${c.trust.items.map((i) => `<h3>${esc(i.title)}</h3><p>${esc(i.body)}</p>`).join('')}` +
      `<p>${esc(c.trust.tools)}</p><p>${a(`${SITE}/privacy/`, c.trust.privacy)} · ${a(GITHUB, c.trust.source)}</p></section>`,
    workspaceHtml(lang),
    `<section><h2>${esc(c.paid.title)}</h2><p>${esc(c.paid.body)}</p><ul>${c.paid.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` +
      `<p>${a(delivery, c.paid.cta)} · ${a(`${SITE}${pricingPath(l)}`, c.paid.price)}</p></section>`,
  ].join('\n')
}

/**
 * The workspace: text, a link to each landing, and each clip as a link around
 * its lazy poster (no <video> in the first paint, so no poster fetch up front).
 */
export function workspaceHtml(lang: string): string {
  const l = homeLang(lang)
  const w = WORKSPACE_COPY[l]
  const poster = (id: string, label: string) => {
    const v = clipFor(id, l)
    return v ? `<p><a href="${SITE}${v.src}"><img src="${v.poster}" alt="${esc(label)}" width="${v.width}" height="${v.height}" loading="lazy" decoding="async" style="width:100%;height:auto"></a></p>` : ''
  }
  const items = WORKSPACE_AREAS.map((a) => {
    const id = AREA_CLIP[a]
    const it = w.items[a]
    return `<article><h3>${esc(it.title)}</h3>${id ? poster(id, it.title) : ''}<p>${esc(it.body)}</p><p><a href="${SITE}${areaHref(a, l)}">${esc(w.more)}</a></p></article>`
  }).join('')
  return `<section id="workspace"><h2>${esc(w.title)}</h2><p>${esc(w.body)}</p>${poster('launch', filmLabel(l))}${items}</section>`
}

/** The founder list after the proof: the offer and a link to the page with the form. */
export function founderHtml(lang: string): string {
  const l = founderLang(lang)
  const f = FOUNDER_COPY[l]
  return `<section id="founder-list"><h2>${esc(f.title)}</h2><p>${esc(fillFounder(f.body, l))}</p>` +
    `<ul>${f.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` +
    `<p><a href="${SITE}${founderPath(l)}">${esc(f.more)}</a></p></section>`
}

/** The last section: one line and where to start. */
export function storyFinalHtml(lang: string): string {
  const c = STORY[homeLang(lang)].final
  return `<section><h2>${esc(c.title)}</h2><p>${esc(c.sub)}</p></section>`
}
