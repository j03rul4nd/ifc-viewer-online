// ─── Plan films on the pricing and plan pages ────────────────────────────────
// One Blender film per paid plan (launch-film/scripts/f9_pro.py and the ones
// after it), imported by scripts/video/product-films.mjs into
// public/media/launch/<lang>/film-<plan>.mp4, plus a -vertical cut for phones.
// A plan whose film is not imported yet shows nothing, so pages can be built
// before every film exists. Played only on request, with sound.
import { existsSync } from 'node:fs'
import path from 'node:path'
import { PRODUCT_FILMS, type FilmId } from '../../../src/lib/videos/product-films'
import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'

export type FilmPlan = 'report' | 'pro' | 'project'
export const PLAN_FILM: Record<FilmPlan, FilmId | null> = { report: 'film-report', pro: 'film-pro', project: 'film-project' }

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function planFilm(root: string, lang: PricingLang, plan: FilmPlan): { id: FilmId; src: string; poster: string; tall: string | null; tallPoster: string | null; title: string; line: string } | null {
  const id = PLAN_FILM[plan]
  if (!id) return null
  const base = `/media/launch/${lang}/${id}`
  const has = (p: string) => existsSync(path.join(root, 'public', p))
  if (!has(`${base}.mp4`) || !has(`${base}.jpg`)) return null
  const tall = has(`${base}-vertical.mp4`) && has(`${base}-vertical.jpg`)
  const { title, line } = PRODUCT_FILMS[id][lang]
  return { id, src: `${base}.mp4`, poster: `${base}.jpg`, tall: tall ? `${base}-vertical.mp4` : null, tallPoster: tall ? `${base}-vertical.jpg` : null, title, line }
}

/** A figure with the film; phones get the vertical cut and its poster (FILM_SCRIPT swaps them before anything loads). */
export function filmFigure(root: string, lang: PricingLang, plan: FilmPlan, cls = 'pfilm'): string {
  const f = planFilm(root, lang, plan)
  if (!f) return ''
  const tall = f.tall ? ` data-tall="${f.tall}" data-tall-poster="${f.tallPoster}"` : ''
  return `<figure class="frame ${cls}"><video class="film" controls playsinline preload="none" width="1920" height="1080" poster="${f.poster}" src="${f.src}"${tall} aria-label="${esc(f.title)}"></video><figcaption><strong>${esc(f.title)}</strong> ${esc(f.line)}</figcaption></figure>`
}

export const FILM_H: Record<PricingLang, string> = {
  en: 'Each plan, in twenty seconds', es: 'Cada plan, en veinte segundos', de: 'Jeder Plan in zwanzig Sekunden', fr: 'Chaque formule en vingt secondes',
  pt: 'Cada plano, em vinte segundos', it: 'Ogni piano, in venti secondi', ca: 'Cada pla, en vint segons', zh: '每个方案，二十秒看懂',
  ja: '各プランを 20 秒で', th: 'แต่ละแพ็กเกจ ใน 20 วินาที',
}

export const FILM_CSS = `
.pfilm video{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:#14121f}
.pfilm.tall video{aspect-ratio:9/16;max-height:82vh;margin:0 auto}
.pfilm figcaption{font-size:14px;color:var(--text-2);padding:12px 16px;line-height:1.5}
.pfilm figcaption strong{color:var(--text);font-weight:650;margin-right:4px}
.pfilms{display:grid;gap:20px;margin-top:20px;grid-template-columns:minmax(0,1fr)}
@media (min-width:900px){.pfilms.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.pfilms.n3{grid-template-columns:repeat(3,minmax(0,1fr))}}
`

/** Phones (under 640 px wide) take the vertical cut. Runs before the user can press play. */
export const FILM_SCRIPT = `(function(){if(!matchMedia('(max-width: 639px)').matches)return;[].forEach.call(document.querySelectorAll('video.film[data-tall]'),function(v){v.poster=v.dataset.tallPoster;v.src=v.dataset.tall;v.width=1080;v.height=1920;v.parentNode.classList.add('tall')})})();`
