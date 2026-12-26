// ─── The founder offer in words, ten languages ───────────────────────────────
// There is ONE founder offer (PRICES.founder): the yearly plans, for a number of
// purchases (the limit of the Stripe coupon) or until a day, whichever comes
// first. Every page and mail that states it takes the figures from here;
// founder-one-offer.test.ts fails when a second offer appears anywhere.
// Whether it is still open: founder-offer.ts.

import { PRICES } from './plans'

export type FounderTermsLang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

interface Terms { label: string; what: string; limit: string; after: string }

const TERMS: Record<FounderTermsLang, Terms> = {
  en: {
    label: 'Founder offer', what: '−{d} % on the first year of Pro or Project.',
    limit: 'Yearly payment only, for the first {n} purchases or until {date}, whichever comes first.', after: 'After that year, the normal price.',
  },
  es: {
    label: 'Oferta de fundador', what: '−{d} % el primer año de Pro o Proyecto.',
    limit: 'Solo con pago anual, para las primeras {n} compras o hasta el {date}, lo que ocurra antes.', after: 'Después de ese año, el precio normal.',
  },
  de: {
    label: 'Gründerangebot', what: '−{d} % im ersten Jahr auf Pro oder Projekt.',
    limit: 'Nur bei jährlicher Zahlung, für die ersten {n} Käufe oder bis {date}, je nachdem, was zuerst eintritt.', after: 'Nach diesem Jahr gilt der normale Preis.',
  },
  fr: {
    label: 'Offre fondateur', what: '−{d} % la première année de Pro ou Projet.',
    limit: 'Uniquement en paiement annuel, pour les {n} premiers achats ou jusqu’au {date}, selon ce qui arrive en premier.', after: 'Après cette année, le prix normal.',
  },
  pt: {
    label: 'Oferta de fundador', what: '−{d} % no primeiro ano do Pro ou Projeto.',
    limit: 'Só com pagamento anual, para as primeiras {n} compras ou até {date}, o que acontecer primeiro.', after: 'Depois desse ano, o preço normal.',
  },
  it: {
    label: 'Offerta fondatori', what: '−{d} % il primo anno di Pro o Progetto.',
    limit: 'Solo con pagamento annuale, per i primi {n} acquisti o fino al {date}, a seconda di cosa avviene prima.', after: 'Dopo quell’anno, il prezzo normale.',
  },
  ca: {
    label: 'Oferta de fundador', what: '−{d} % el primer any de Pro o Projecte.',
    limit: 'Només amb pagament anual, per a les primeres {n} compres o fins al {date}, el que passi abans.', after: 'Després d’aquest any, el preu normal.',
  },
  zh: {
    label: '创始优惠', what: 'Pro 或项目方案首年 −{d} %。',
    limit: '仅限按年付费，前 {n} 笔购买或截至 {date}，以先到者为准。', after: '首年之后按正常价格计费。',
  },
  ja: {
    label: '創業者特典', what: 'Pro またはプロジェクトの初年度が −{d} %。',
    limit: '年払いのみ、先着 {n} 件の購入まで、または {date} まで（いずれか早い方）。', after: '2 年目以降は通常価格です。',
  },
  th: {
    label: 'ข้อเสนอผู้ก่อตั้ง', what: 'ลด {d} % ในปีแรกของ Pro หรือโครงการ',
    limit: 'เฉพาะการจ่ายรายปี สำหรับการซื้อ {n} ครั้งแรก หรือถึงวันที่ {date} แล้วแต่อย่างใดถึงก่อน', after: 'หลังจากปีแรกใช้ราคาปกติ',
  },
}

export const FOUNDER_TERMS_LANGS = Object.keys(TERMS) as FounderTermsLang[]

const langOf = (lang: string): FounderTermsLang => {
  const l = lang.toLowerCase().slice(0, 2)
  return l in TERMS ? (l as FounderTermsLang) : 'en'
}

const MONTHS: Record<Exclude<FounderTermsLang, 'zh' | 'ja'>, string> = {
  en: 'January February March April May June July August September October November December',
  es: 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre',
  de: 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember',
  fr: 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre',
  pt: 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro',
  it: 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre',
  ca: 'de_gener de_febrer de_març d’abril de_maig de_juny de_juliol d’agost de_setembre d’octubre de_novembre de_desembre',
  th: 'มกราคม กุมภาพันธ์ มีนาคม เมษายน พฤษภาคม มิถุนายน กรกฎาคม สิงหาคม กันยายน ตุลาคม พฤศจิกายน ธันวาคม',
}

/** The closing day as a sentence writes it. By hand and not with Intl: the pages are files and must not change with the version of Node. */
export function founderClosingDay(lang: string, day: string = PRICES.founder.closesOn): string {
  const l = langOf(lang)
  const [y, m, d] = day.slice(0, 10).split('-').map(Number)
  if (l === 'zh' || l === 'ja') return `${y} 年 ${m} 月 ${d} 日`
  const month = MONTHS[l].split(' ')[m - 1].replace('_', ' ')
  if (l === 'es' || l === 'pt') return `${d} de ${month} de ${y}`
  if (l === 'ca') return `${d} ${month} de ${y}`
  return `${d}${l === 'de' ? '.' : ''} ${month} ${y}`
}

export interface FounderText {
  label: string
  /** The discount and the plans it covers. */
  what: string
  /** How long it lasts: purchases or day. */
  limit: string
  /** The whole offer, to be said once. */
  full: string
}

/** The words of the offer. `closesOn`: the day the payment server gives, when it was asked. */
export function founderTerms(lang: string, closesOn?: string): FounderText {
  const l = langOf(lang)
  const v: Record<string, string> = { d: String(PRICES.founder.discountPct), n: String(PRICES.founder.customers), date: founderClosingDay(l, closesOn) }
  const fill = (s: string): string => s.replace(/\{(\w+)\}/g, (all, k: string) => v[k] ?? all)
  const { label, what, limit, after } = TERMS[l]
  return { label, what: fill(what), limit: fill(limit), full: [what, limit, after].map(fill).join(l === 'zh' || l === 'ja' ? '' : ' ') }
}
