// References to an article, ready for a thesis, a tender or a project defence.
//   ISO 690:2021 (online), APA 7 (web page, organisation as author) and BibTeX (biblatex @online).
import type { BlogPost } from './blog-posts'
import { articleUrl } from './blog-markdown'

export type CiteStyle = 'iso' | 'apa' | 'bibtex'
export const CITE_STYLES: Array<{ id: CiteStyle; label: string }> = [
  { id: 'iso', label: 'ISO 690' }, { id: 'apa', label: 'APA 7' }, { id: 'bibtex', label: 'BibTeX' },
]
const PUBLISHER = 'IFC Viewer Online'

/** The fixed words of ISO 690, in the languages with an adopted national version; English elsewhere. */
const ISO_WORDS: Record<string, { online: string; updated: string; viewed: string; from: string }> = {
  en: { online: 'online', updated: 'updated', viewed: 'viewed', from: 'Available from' },
  es: { online: 'en línea', updated: 'actualizado', viewed: 'consulta', from: 'Disponible en' },
  ca: { online: 'en línia', updated: 'actualitzat', viewed: 'consulta', from: 'Disponible a' },
  fr: { online: 'en ligne', updated: 'mis à jour le', viewed: 'consulté le', from: 'Disponible à l’adresse' },
  de: { online: 'online', updated: 'aktualisiert', viewed: 'Zugriff am', from: 'Verfügbar unter' },
  pt: { online: 'em linha', updated: 'atualizado', viewed: 'consult.', from: 'Disponível em' },
  it: { online: 'online', updated: 'aggiornato', viewed: 'consultato il', from: 'Disponibile da' },
}
const day = (iso: string, lang: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { ...o, timeZone: 'UTC' })
const stop = (s: string) => (/[.?!。？！]$/.test(s) ? s : `${s}.`)

/** `today` is the date of consultation, YYYY-MM-DD. */
export function cite(post: BlogPost, style: CiteStyle, today: string): string {
  const lang = post.lang ?? 'en', url = articleUrl(post), last = post.dateModified ?? post.date
  if (style === 'iso') {
    const known = lang in ISO_WORDS, w = ISO_WORDS[known ? lang : 'en'], dl = known ? lang : 'en'
    const updated = last !== post.date ? `, ${w.updated} ${day(last, dl)}` : ''
    return `${PUBLISHER.toUpperCase()}. ${post.title} [${w.online}]. ${day(post.date, dl)}${updated} [${w.viewed}: ${day(today, dl)}]. ${w.from}: ${url}`
  }
  if (style === 'apa') {
    const date = lang === 'en' ? `${last.slice(0, 4)}, ${day(last, 'en-US', { month: 'long', day: 'numeric' })}` : day(last, lang)
    return `${PUBLISHER}. (${date}). ${stop(post.title)} ${url}`
  }
  const safe = (s: string) => s.replace(/([&%$#_{}])/g, '\\$1')
  return `@online{ifcvieweronline_${post.slug.replace(/[^a-z0-9]+/gi, '_')},
  author  = {{${PUBLISHER}}},
  title   = {{${safe(post.title)}}},
  date    = {${last}},
  url     = {${url}},
  urldate = {${today}}
}`
}
