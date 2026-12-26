// ── The founder offer on the static pages: gone once its day has passed ──────
// Two ways, with the same clock as the app (src/lib/pricing/founder-offer.ts):
// a page generated after the closing day leaves the offer out, and a page
// generated before carries a line in its <head> that hides whatever is marked
// `data-founder` before the first paint. Without JavaScript the page is whole.
// The FAQ in JSON-LD never carries it: nothing could take it out of there.

import type { PricingLang } from '../../src/lib/pricing/pricing-paths'
import { founderOfferEnd, founderOfferOpen } from '../../src/lib/pricing/founder-offer'

/** The offer named in passing, inside a sentence about something else: what to take out, as written. */
const IN_PASSING: Record<PricingLang, string[]> = {
  en: [', with the founder price', ', with the founding offer', ', with the founding terms'],
  es: [', con el precio de fundador', ', con la oferta de fundador', ', con las condiciones de fundador'],
  de: [', mit dem Gründerpreis', ', mit dem Gründerangebot', ', mit den Gründungskonditionen'],
  fr: [', avec le prix fondateur', ', avec l’offre fondateur', ', avec les conditions fondateurs'],
  pt: [', com o preço de fundador', ', com a oferta de fundador', ', com as condições de fundador'],
  it: [', con il prezzo fondatore', ', con l’offerta fondatori', ', con le condizioni per i fondatori'],
  ca: [', amb el preu de fundador', ', amb l’oferta de fundador', ', amb les condicions de fundador'],
  zh: ['，附创始价格', '，并享受创始优惠', '，并附创始用户条款', '，附创始用户条款'],
  ja: ['創業者価格とともに', '創業者特典付きで', '創業メンバー向け条件とともに'],
  th: [' พร้อมราคาผู้ก่อตั้ง', ' พร้อมข้อเสนอผู้ก่อตั้ง', ' พร้อมเงื่อนไขสำหรับผู้ใช้รุ่นแรก'],
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function split(lang: PricingLang, text: string): [string, string, string] | null {
  const cut = IN_PASSING[lang].find((c) => text.includes(c))
  if (!cut) return null
  const i = text.indexOf(cut)
  return [text.slice(0, i), cut, text.slice(i + cut.length)]
}

/** The sentence without the offer (or as it is, when it does not name it). */
export function withoutOffer(lang: PricingLang, text: string): string {
  const s = split(lang, text)
  return s ? s[0] + s[2] : text
}

/** The sentence as HTML, the offer in it marked to be hidden, or left out when it is over. */
export function offerText(lang: PricingLang, text: string, open = founderOfferOpen()): string {
  const s = split(lang, text)
  if (!s) return esc(text)
  return open ? `${esc(s[0])}<span data-founder>${esc(s[1])}</span>${esc(s[2])}` : esc(s[0] + s[2])
}

const CLOSED = `Date.now()>=${founderOfferEnd()}`

export const FOUNDER_HIDE = `<script>if(${CLOSED})document.documentElement.setAttribute('data-founder-closed','')</script>`
  + '<style>[data-founder-closed] [data-founder]{display:none!important}</style>'

/** Puts the line in the <head> of a page that names the offer. */
export const withFounderHide = (html: string): string =>
  html.includes(' data-founder>') ? html.replace('</head>', `  ${FOUNDER_HIDE}\n</head>`) : html

/** For a page that is only the offer: on to `to`, with nothing painted on the way. */
export const founderRedirect = (to: string): string =>
  `<script>if(${CLOSED}){document.documentElement.style.display='none';location.replace('${to}')}</script>`
