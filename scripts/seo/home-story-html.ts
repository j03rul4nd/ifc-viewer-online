// ─── Home page story as static HTML ──────────────────────────────────────────
// The first paint of the ten homes (static-home.ts moves it into #root) says
// what the React page says, in the same order: src/components/landing/home-story.ts
// is the only copy. Used by generate-lang-shells.ts (nine languages) and by
// injectLandingContent() in vite.config.ts (English).

import { STORY } from '../../src/components/landing/home-story'
import { WORKSPACE_COPY, bigFilm, filmLabel, seeAll, shorts } from '../../src/components/landing/home-workspace'
import { FILM_COPY, SHOW_ORDER, film, watchLabel } from '../../src/components/landing/home-film'
import { homeLang } from '../../src/components/landing/home-copy'
import { openSectionsHtml } from './home-open-html'
import { shotFigure } from './home-images'
import { COMPARE_ROWS, DELIVERY_SLUG, SHOWCASE_COPY } from '../../src/components/landing/home-showcase'
import { solibriPath, validatorPath } from '../../src/lib/localized-landings'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import { TERRAIN_LINK, terrainPath, type TerrainLang } from '../../src/lib/terrain-landing-paths'
import { BUY_ONLINE } from './buy-online'
import { proGoUrl } from '../../src/lib/billing/billing-paths'
import { founderOfferOpen } from '../../src/lib/pricing/founder-offer'
import { FOUNDER_HIDE } from './founder-offer'
import { FOUNDER_BUY, FOUNDER_COPY, fillFounder, founderLang, founderPath } from '../../src/lib/founder/founder-list'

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

/** open an IFC → proof → city → show → how → jobs → film → trust → comparison → workspace → founder → paid, as sections with h2/h3. */
export function storySectionsHtml(lang: string): string {
  const l = homeLang(lang)
  const c = STORY[l]
  const delivery = `${SITE}/${DELIVERY_SLUG[l]}/`
  const a = (href: string, text: string) => `<a href="${href}">${esc(text)}</a>`
  return [
    openSectionsHtml(lang),
    `<section><h2>${esc(c.proof.title)}</h2><p>${esc(c.proof.body)}</p></section>`,
    cityHtml(lang),
    showHtml(lang),
    `<section><h2>${esc(c.how.title)}</h2><ol>${c.how.steps.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`).join('')}</ol>${shotFigure(l, 'validation')}</section>`,
    `<section><h2>${esc(c.jobs.title)}</h2>` +
      `<article>${shotFigure(l, 'ids')}<h3>${esc(c.jobs.deliver.title)}</h3><p>${esc(c.jobs.deliver.body)}</p><p>${a(`${SITE}/${validatorPath(l)}`, c.jobs.deliver.cta)}</p></article>` +
      `<article>${shotFigure(l, 'delivery')}<h3>${esc(c.jobs.accept.title)}</h3><p>${esc(c.jobs.accept.body)}</p><p>${a(delivery, c.jobs.accept.cta)}</p></article>` +
      `<p>${esc(c.jobs.dev.q)} ${a(`${SITE}/sdk/`, c.jobs.dev.link)}</p></section>`,
    `<section id="film"><h2>${esc(FILM_COPY[l].tour)}</h2><p>${a(`${SITE}${film(l).src}`, watchLabel(l))}</p></section>`,
    `<section><h2>${esc(c.trust.title)}</h2>${c.trust.items.map((i) => `<h3>${esc(i.title)}</h3><p>${esc(i.body)}</p>`).join('')}` +
      `<p>${esc(c.trust.tools)}</p><p>${a(`${SITE}/privacy/`, c.trust.privacy)} · ${a(GITHUB, c.trust.source)}</p></section>`,
    compareHtml(lang),
    workspaceHtml(lang),
    founderHtml(lang),
    `<section><h2>${esc(c.paid.title)}</h2><p>${esc(c.paid.body)}</p><ul>${c.paid.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` +
      `<p>${a(delivery, c.paid.cta)} · ${a(`${SITE}${pricingPath(l)}`, c.paid.price)}</p></section>`,
  ].join('\n')
}

/** The comparison with Solibri and Flinker, as the table the page renders. */
export function compareHtml(lang: string): string {
  const l = homeLang(lang)
  const c = SHOWCASE_COPY[l].compare
  const rows = COMPARE_ROWS.map((r) =>
    `<tr><th scope="row">${esc(c.rows[r].label)}</th><td>${esc(c.rows[r].us)}</td><td>${esc(c.rows[r].solibri)}</td><td>${esc(c.rows[r].flinker)}</td></tr>`,
  ).join('\n')
  return [
    `<section><h2>${esc(c.title)}</h2><p>${esc(c.sub)}</p>`,
    `<table><thead><tr><td></td><th scope="col">IFC Viewer Online</th><th scope="col">Solibri</th><th scope="col">Flinker</th></tr></thead><tbody>`,
    rows,
    `</tbody></table><p>${esc(c.note)} <a href="${SITE}/${solibriPath(l)}">${esc(c.more)}</a></p></section>`,
  ].join('\n')
}

/**
 * The workspace: text, the film as a link around its lazy poster (no <video> in
 * the first paint, so no poster fetch up front) and the link to every clip.
 */
export function workspaceHtml(lang: string): string {
  const l = homeLang(lang)
  const w = WORKSPACE_COPY[l]
  const v = bigFilm(l)
  const all = seeAll(l)
  const film = v ? `<p><a href="${SITE}${v.src}"><img src="${v.poster}" alt="${esc(filmLabel(l))}" width="${v.width}" height="${v.height}" loading="lazy" decoding="async" style="width:100%;height:auto"></a></p>` : ''
  return `<section id="workspace"><h2>${esc(w.title)}</h2><p>${esc(w.body)}</p>${film}${shorts(l).map((x) => `<h3>${esc(x.title)}</h3><p>${esc(x.line)}</p>`).join('')}<p><a href="${SITE}${all.href}">${esc(all.label)}</a></p></section>`
}

/** The captures over the city, with the words about each. */
export function cityHtml(lang: string): string {
  const l = homeLang(lang)
  const c = FILM_COPY[l].onCity
  const shots = SHOWCASE_COPY[l].shots
  const link = {
    lujiazui: `<a href="${SITE}/${l === 'en' ? '' : `${l}/`}blog/ifc-coordinates-georeferencing/">${esc(shots.lujiazui.cta)}</a>`,
    wukang: `<a href="${SITE}${terrainPath(l)}">${esc(TERRAIN_LINK[l as TerrainLang])}</a>`,
  }
  return `<section id="city"><h2>${esc(c.title)}</h2><p>${esc(c.body)}</p>${(['lujiazui', 'wukang'] as const).map((id) => `<article>${shotFigure(l, id)}<h3>${esc(shots[id].title)}</h3><p>${esc(shots[id].body)} ${link[id]}</p></article>`).join('')}</section>`
}

/** What the viewer does in motion, as text: the clips load only in the app. */
export function showHtml(lang: string): string {
  const c = FILM_COPY[homeLang(lang)]
  return `<section id="show"><h2>${esc(c.title)}</h2>${SHOW_ORDER.map((id) => `<h3>${esc(c.items[id].title)}</h3><p>${esc(c.items[id].body)}</p>`).join('')}</section>`
}

/**
 * The founder list, under the workspace: the offer and a link to the page with the form.
 * Gone after the closing day: left out of a later build, and hidden by the line before
 * it (in the body: the head is index.html's) in an earlier one.
 */
export function founderHtml(lang: string): string {
  if (!founderOfferOpen()) return ''
  const l = founderLang(lang)
  const f = FOUNDER_COPY[l]
  const buy = BUY_ONLINE ? FOUNDER_BUY[l] : null
  return `${FOUNDER_HIDE}<section id="founder-list" data-founder><h2>${esc(fillFounder((buy ?? f).title, l, BUY_ONLINE))}</h2><p>${esc(fillFounder((buy ?? f).body, l, BUY_ONLINE))}</p>` +
    `<ul>${f.points.map((p) => `<li>${esc(fillFounder(p, l, BUY_ONLINE))}</li>`).join('')}</ul>` +
    `<p>${buy ? `<a href="${esc(proGoUrl('year', l))}" rel="nofollow">${esc(buy.cta)}</a> · ` : ''}<a href="${SITE}${founderPath(l)}">${esc(buy ? buy.label : f.more)}</a></p></section>`
}

/** The last section: one line and where to start. */
export function storyFinalHtml(lang: string): string {
  const c = STORY[homeLang(lang)].final
  return `<section><h2>${esc(c.title)}</h2><p>${esc(c.sub)}</p></section>`
}
