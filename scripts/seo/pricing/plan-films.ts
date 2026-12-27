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

/** The film under the title of the price page: "The door and the column". Its loop has no sound and no words, and goes round alone while it is seen; the film, with its sound, only when somebody asks for it. */
export const DOOR = { loop: '/media/pricing/door-loop.mp4', tall: '/media/pricing/door-loop-tall.mp4', poster: '/media/pricing/door-loop.jpg', tallPoster: '/media/pricing/door-loop-tall.jpg' }
const DOOR_COPY: Record<PricingLang, { play: string; soon: string }> = {
  en: { play: 'Watch with sound', soon: 'The screens are from the new version, coming soon.' }, es: { play: 'Ver con sonido', soon: 'Las pantallas son de la versión nueva, que llega pronto.' },
  de: { play: 'Mit Ton ansehen', soon: 'Die Bildschirme zeigen die neue Version, die bald kommt.' }, fr: { play: 'Regarder avec le son', soon: 'Les écrans sont ceux de la nouvelle version, qui arrive bientôt.' },
  pt: { play: 'Ver com som', soon: 'Os ecrãs são da nova versão, que chega em breve.' }, it: { play: 'Guarda con l’audio', soon: 'Le schermate sono della nuova versione, in arrivo a breve.' },
  ca: { play: 'Mira’l amb so', soon: 'Les pantalles són de la versió nova, que arriba aviat.' }, zh: { play: '有声观看', soon: '画面来自即将推出的新版本。' },
  ja: { play: '音声付きで見る', soon: '画面は近日公開の新しいバージョンのものです。' }, th: { play: 'ดูแบบมีเสียง', soon: 'หน้าจอในวิดีโอเป็นเวอร์ชันใหม่ที่จะเปิดเร็ว ๆ นี้' },
}
/** Nothing while a file is missing, so the page can be made before the film. */
export function doorFigure(root: string, lang: PricingLang): string {
  const at = `/media/launch/${lang}/film-door`, has = (p: string) => existsSync(path.join(root, 'public', p))
  if (![DOOR.loop, DOOR.poster, DOOR.tall, DOOR.tallPoster, `${at}.mp4`, `${at}-vertical.mp4`].every(has)) return ''
  const { title, line } = PRODUCT_FILMS['film-door'][lang], c = DOOR_COPY[lang]
  return `
    <figure class="wrap door"><div class="door-in"><video muted loop playsinline preload="none" width="1920" height="1080" poster="${DOOR.poster}" data-clip data-wide="${DOOR.loop}" data-tall="${DOOR.tall}" data-tall-poster="${DOOR.tallPoster}" data-film="${at}.mp4" data-film-tall="${at}-vertical.mp4" aria-label="${esc(title)}. ${esc(line)}"></video><button type="button" class="door-play" data-cta="door_film"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M8 5.6v12.8a.8.8 0 0 0 1.2.7l10.4-6.4a.8.8 0 0 0 0-1.4L9.2 4.9A.8.8 0 0 0 8 5.6z"/></svg>${esc(c.play)}</button></div><figcaption>${esc(line)} <span>${esc(c.soon)}</span></figcaption></figure>`
}
/** Before the script that starts the loops: pressing puts the film where the loop was. */
export const DOOR_SCRIPT = `(function(){var b=document.querySelector('.door-play');if(!b)return;b.addEventListener('click',function(){var v=b.parentNode.querySelector('video'),t=matchMedia('(max-width:600px)').matches;v.dataset.done='1';v.removeAttribute('data-clip');v.muted=false;v.loop=false;v.controls=true;v.src=v.getAttribute(t?'data-film-tall':'data-film');b.remove();v.focus();var p=v.play();if(p&&p.catch)p.catch(function(){})})})();`

export const FILM_CSS = `
.door{margin-top:32px;margin-bottom:8px}.door-in{position:relative;border-radius:16px;overflow:hidden;background:#14121f}
.door video{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover}
.door-play{position:absolute;left:20px;bottom:20px;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 18px 0 14px;border:0;border-radius:999px;background:rgba(255,253,248,.94);color:#1c1b16;font:600 15px/1 inherit;font-family:inherit;cursor:pointer}
.door-play:hover{background:#fff}.door-play:focus-visible{outline:3px solid #fff;outline-offset:3px}
.door figcaption{font-size:14px;color:var(--text-2);line-height:1.5;margin-top:12px;max-width:68ch}.door figcaption span{color:var(--text-3)}
@media (max-width:600px){.door video{aspect-ratio:4/5}.door-play{left:14px;bottom:14px}}
.pfilm video{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:#14121f}
.pfilm.tall video{aspect-ratio:9/16;max-height:82vh;margin:0 auto}
.pfilm figcaption{font-size:14px;color:var(--text-2);padding:12px 16px;line-height:1.5}
.pfilm figcaption strong{color:var(--text);font-weight:650;margin-right:4px}
.pfilms{display:grid;gap:20px;margin-top:20px;grid-template-columns:minmax(0,1fr)}
@media (min-width:900px){.pfilms.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.pfilms.n3{grid-template-columns:repeat(3,minmax(0,1fr))}}
`

/** Phones (under 640 px wide) take the vertical cut. Runs before the user can press play. */
export const FILM_SCRIPT = `(function(){if(!matchMedia('(max-width: 639px)').matches)return;[].forEach.call(document.querySelectorAll('video.film[data-tall]'),function(v){v.poster=v.dataset.tallPoster;v.src=v.dataset.tall;v.width=1080;v.height=1920;v.parentNode.classList.add('tall')})})();`
