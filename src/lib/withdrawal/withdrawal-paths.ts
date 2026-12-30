// ─── The withdrawal function: where it is and what it is called ───────────────
// One static page per language (scripts/seo/generate-withdrawal-pages.ts). Every
// link to it says the same words: the ones Directive 2011/83/EU, art. 11a gives in
// each language (es, de, fr, pt, it: official text), or the same in the others.
// The receipt mail links to /withdrawal/ whatever the language.

import { isPricingLang, type PricingLang } from '../pricing/pricing-paths'

const SLUG: Record<PricingLang, string> = {
  en: 'withdrawal', es: 'desistimiento', de: 'widerruf', fr: 'retractation', pt: 'retratacao',
  it: 'recesso', ca: 'desistiment', zh: 'withdrawal', ja: 'withdrawal', th: 'withdrawal',
}

const LABEL: Record<PricingLang, string> = {
  en: 'Withdraw from contract here',
  es: 'Desistir del contrato aquí',
  de: 'Vertrag widerrufen',
  fr: 'Renoncer au contrat ici',
  pt: 'Retrate-se do contrato aqui',
  it: 'Recedere dal contratto qui',
  ca: 'Desistir del contracte aquí',
  zh: '在此撤销合同',
  ja: '契約をここで撤回する',
  th: 'ยกเลิกสัญญาที่นี่',
}

const of = (lang: string): PricingLang => { const l = lang.slice(0, 2); return isPricingLang(l) ? l : 'en' }

export function withdrawalPath(lang: string): string {
  const l = of(lang)
  return l === 'en' ? `/${SLUG.en}/` : `/${l}/${SLUG[l]}/`
}
export const withdrawalLabel = (lang: string): string => LABEL[of(lang)]

/** The contact the legal pages give. A withdrawal by mail counts just the same. */
export const LEGAL_CONTACT = 'privacy@ifcvieweronline.eu'
