// The delivery control demo (/delivery/, English only) as linked from the homes
// and the validator-side pillars. One place for the URL and the link label.

export const DELIVERY_DEMO = '/delivery/?demo=1'

type Lang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

/** Short link label per language. Non-English labels say the page is in English. */
export const DELIVERY_LINK_LABEL: Record<Lang, string> = {
  en: 'IFC delivery control demo',
  es: 'Demo de control de entregas IFC (en inglés)',
  de: 'Demo der IFC-Lieferkontrolle (auf Englisch)',
  fr: 'Démo du contrôle des livraisons IFC (en anglais)',
  pt: 'Demo de controlo de entregas IFC (em inglês)',
  it: 'Demo del controllo consegne IFC (in inglese)',
  ca: 'Demo de control de lliuraments IFC (en anglès)',
  zh: 'IFC 交付检查演示（英文）',
  ja: 'IFC 納品チェックのデモ（英語）',
  th: 'เดโมการตรวจรับงานส่งมอบ IFC (ภาษาอังกฤษ)',
}
