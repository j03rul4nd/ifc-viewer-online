export interface SiteHeaderOptions {
  /** A plain click on a header link, after the menus closed. preventDefault() to handle it in the app. */
  onLink?: (a: HTMLAnchorElement, e: MouseEvent) => void
  onTheme?: () => void
  onLang?: (code: string) => void
  /** Translations of this page. Default: the hreflang links in <head>. */
  langs?: Array<{ code: string; href: string }>
}
/** Wires one rendered header; returns the clean-up. */
export function mountSiteHeader(root: HTMLElement, opts?: SiteHeaderOptions): () => void
