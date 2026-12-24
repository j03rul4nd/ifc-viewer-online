// ─── The words of the page, in one language ──────────────────────────────────
// The sheet with the ten languages (./strings) is most of what a phone would
// download, and one is read: each language is a file of its own, written from
// the sheet by round-link.test.ts (`npx vitest run -u`) and never by hand.

export const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th'] as const

export interface Words { /** By the English text. */ said: Record<string, string>; /** What one element is called, by its IFC class: the words of the review. */ classes: Record<string, string> }
export type Say = (text: string, vars?: Record<string, string | number>) => string
export const sayWith = (w: Words): Say => (text, vars) => { const said = w.said[text] ?? text; return vars ? said.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : said }
/** "IFCWALLSTANDARDCASE" → "Muro". '' for one without a word: it is an element. */
export const className = (cls: string, w: Words): string => w.classes[cls.toLowerCase().replace(/^ifc|(?:standard|elemented)case$/g, '')] ?? ''

/** English is in the code: without its file, the list is read all the same. */
export async function wordsIn(lang: string): Promise<Words> {
  try { return ((await import(`./words/${lang}.json`)) as { default: Words }).default } catch { return { said: {}, classes: {} } }
}

/** `?lang=`, the language chosen in the site, or the first of the browser's that we speak: the order of i18n/init.ts. */
export function readerLang(search: string, stored: string | null, browser: readonly string[]): string {
  const ok = (l: string | null | undefined): string | undefined => LANGS.find((x) => x === l?.slice(0, 2).toLowerCase())
  return ok(new URLSearchParams(search).get('lang')) ?? ok(stored) ?? browser.map(ok).find(Boolean) ?? 'en'
}
