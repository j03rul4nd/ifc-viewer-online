// The delivery control demo (/delivery/) as linked from the homes
// and the validator-side pillars. One place for the URL and the link label.

export const DELIVERY_DEMO = '/delivery/?demo=1'

type Lang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

/**
 * The demo in the reader's language. /delivery/ ignores the browser and the
 * stored language (src/i18n/pinnedDefault.ts), so the link has to say it.
 */
export const deliveryDemo = (l: Lang): string => (l === 'en' ? DELIVERY_DEMO : `${DELIVERY_DEMO}&lang=${l}`)

/** Short link label per language. */
export const DELIVERY_LINK_LABEL: Record<Lang, string> = {
  en: 'IFC delivery control demo',
  es: 'Demo de control de entregas IFC',
  de: 'Demo der IFC-Lieferkontrolle',
  fr: 'Démo du contrôle des livraisons IFC',
  pt: 'Demo de controlo de entregas IFC',
  it: 'Demo del controllo consegne IFC',
  ca: 'Demo de control de lliuraments IFC',
  zh: 'IFC 交付检查演示',
  ja: 'IFC 納品チェックのデモ',
  th: 'เดโมการตรวจรับงานส่งมอบ IFC',
}
