// One launch clip (public/media/launch, recorded by scripts/video) as a <figure>
// for a generated landing. Plays the page's language when that clip was
// recorded, else English; returns '' when the manifest has no such clip.

import { SOON, asVideoLang, firstClip, isNewScreen, videoClip } from '../../src/lib/videos/videos-page'

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** What each landing plays under its hero: the product film that shows its
 *  subject (scripts/video/product-films.mjs), or a persona story where there is
 *  none. The other persona stories stay on /videos/. */
export const LANDING_CLIP = {
  validator: 'film-repair',
  cde: firstClip('ws-week', 'film-door', 'persona-studio-owner'),
  contractors: 'film-compare',
  engineering: 'film-trades',
  twin: 'film-scan',
} as const

export function launchClipFigure(id: string, lang: string, label?: string): string {
  const c = videoClip(id, lang)
  if (!c) return ''
  const v = c.landscape
  return `\n        <figure class="shot clip" data-clip="${esc(id)}">
          <video controls${/^(film|ws)-/.test(id) ? '' : ' muted'} playsinline preload="none" width="${v.width}" height="${v.height}" poster="${v.poster}" aria-label="${esc(label ?? c.title)}" style="display:block;width:100%;height:auto">
            <source src="${v.src}" type="video/mp4" />
          </video>${isNewScreen(id) ? `<figcaption>${esc(SOON[asVideoLang(lang)])}</figcaption>` : ''}
        </figure>`
}
