// ─── Home page: the four «open an IFC» sections as static HTML ───────────────
// Same copy, same order as src/components/landing/HomeOpen.tsx (home-open.ts).

import { homeLang } from '../../src/components/landing/home-copy'
import { guideHref } from '../../src/components/landing/home-guide'
import { OPEN_COPY, PROGRAMS, SAMPLES, SPEED, SPEED_PUBLISHED, USE_ORDER, num, sampleHref } from '../../src/components/landing/home-open'
import { SHOWCASE_COPY } from '../../src/components/landing/home-showcase'
import { clip } from '../../src/components/landing/home-film'
import { shotFigure } from './home-images'

const SITE = 'https://www.ifcvieweronline.eu'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function openSectionsHtml(lang: string): string {
  const l = homeLang(lang)
  const { use, programs, samples, speed } = OPEN_COPY[l]
  const shots = SHOWCASE_COPY[l].shots
  const a = (path: string, text: string) => `<a href="${SITE}/${path}">${esc(text)}</a>`
  const drop = clip('drop', l), tall = clip('drop-tall', l)
  return [
    `<section id="use"><h2>${esc(use.title)}</h2><p>${esc(use.lead)}</p>` +
      `<figure><picture><source media="(max-width: 639px)" type="image/webp" srcset="${tall.poster}"><img src="${drop.poster}" alt="${esc(use.clip.alt)}" width="${drop.width}" height="${drop.height}" loading="lazy" decoding="async"></picture><figcaption>${esc(use.clip.caption)}</figcaption></figure>` +
      USE_ORDER.map((id) => `<article>${shotFigure(l, id)}<h3>${esc(shots[id].title)}</h3><p>${esc(shots[id].body)}</p></article>`).join('') +
      `<p>${esc(use.free)} ${a(guideHref(l, 'pricing'), use.pricing)}</p></section>`,
    `<section id="open-ifc"><h2>${esc(programs.title)}</h2><p>${esc(programs.intro)}</p>` +
      PROGRAMS.map((p) => `<h3>${esc(p.name)}</h3><ol>${programs.steps[p.id].map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` +
        `<p><a href="${p.help}" rel="noopener noreferrer">${esc(programs.help)}: ${esc(p.name)}</a></p>`).join('') +
      `<p>${esc(programs.then)}</p><p>${esc(programs.limits)}</p>` +
      ([['which', 'examples'], ['what', 'validator']] as const).map(([id, to]) =>
        `<article><h3>${esc(programs[id].q)}</h3><p>${esc(programs[id].a)} ${a(guideHref(l, to), programs[id].link)}</p></article>`).join('') +
      '</section>',
    `<section id="samples"><h2>${esc(samples.title)}</h2><p>${esc(samples.body)}</p><ul>` +
      SAMPLES.map((s) => `<li><a href="${SITE}/${sampleHref(l, s.id)}">${esc(samples.items[s.id].name)}</a>, ${num(l, s.mb, 1)} MB, ${s.schema}. ${esc(samples.items[s.id].body)}</li>`).join('') +
      '</ul></section>',
    SPEED_PUBLISHED && `<section id="speed"><h2>${esc(speed.title)}</h2><p>${esc(speed.body)}</p>` +
      `<table><thead><tr>${speed.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>` +
      SPEED.map((r) => `<tr><th scope="row">${r.file}</th><td>${num(l, r.mb, 1)} MB</td><td>${num(l, r.elements)}</td><td>${num(l, r.seconds, 1)}</td></tr>`).join('') +
      `</tbody></table><details><summary>${esc(speed.how)}</summary><p>${esc(speed.machine)} ${esc(speed.method)}</p></details></section>`,
  ].filter(Boolean).join('\n')
}
