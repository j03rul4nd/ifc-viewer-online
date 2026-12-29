// How the company that sends a list looks, over its page. In a part of its own:
// a link without it is read on a phone, on site, and does not pay for this.
import type { LinkSheet } from '../../lib/workspace/round-send/types'
import { lookSheet, readLinkLook, stampCss, stampUrl } from '../../lib/brand/link-look'

/** Its colours and its logo, over the title: they leave with the list. What came in the link is read here, and nowhere before. */
export function dress(root: HTMLElement, s: LinkSheet): void {
  const k = readLinkLook(s.look), head = root.querySelector('header'); if (!k || !head) return
  // Made by hand: sharing ./dom with this part would cut the page in one piece more, for everybody.
  const sheet = document.createElement('style'); sheet.textContent = lookSheet(k, { fill: '--accent', on: '--on-accent', text: '--accent-text', edge: '--edge' })
  head.prepend(sheet); if (!k.l) return
  const logo = document.createElement('img'); logo.className = 'logo'; logo.src = stampUrl(k.l); logo.alt = s.from
  logo.style.cssText = stampCss(k, document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
  sheet.after(logo)
}
