// One launch clip (public/media/launch, recorded by scripts/video) as a <figure>
// for a generated landing. Plays the page's language when that clip was
// recorded, else English; returns '' when the manifest has no such clip.

import { videoClip } from '../../src/lib/videos/videos-page'

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The persona story each landing plays under its hero (manifest `page`). */
export const PERSONA_CLIP = {
  validator: 'persona-bim-coordinator',
  cde: 'persona-studio-owner',
  contractors: 'persona-contractor',
  engineering: 'persona-mep-engineer',
  twin: 'persona-asset-owner',
} as const

export function launchClipFigure(id: string, lang: string, label?: string): string {
  const c = videoClip(id, lang)
  if (!c) return ''
  const v = c.landscape
  return `\n        <figure class="shot clip" data-clip="${esc(id)}">
          <video controls muted playsinline preload="none" width="${v.width}" height="${v.height}" poster="${v.poster}" aria-label="${esc(label ?? c.title)}" style="display:block;width:100%;height:auto">
            <source src="${v.src}" type="video/mp4" />
          </video>
        </figure>`
}
