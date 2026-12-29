// An article as Markdown: what "Copy as Markdown" puts on the clipboard and what is
// published next to every article at /blog/<slug>.md, for AI assistants and for anyone
// who keeps notes. One serialiser, so the copy and the file cannot differ. Pure: it runs
// in the browser and in the build (scripts/seo/generate-blog-pages.ts).

import type { BlogPost, ContentBlock, RichText } from './blog-posts'
import { editorialCopy } from './blog-editorial-copy'
import { articleToolsCopy } from './article-tools-copy'
import { localizedMediaSrc, localizedSrc } from './blog-image-lang'
import { hasHeroPicture, postHero, shotSrc } from './blog-hero'
import { slugify } from './blog-related'
import { toolById, toolCopy, toolHref } from './blog-tools'

export const SITE = 'https://www.ifcvieweronline.eu'

const prefixOf = (lang: string) => (lang === 'en' ? '' : `${lang}/`)
export const articlePath = (slug: string, lang = 'en') => `/${prefixOf(lang)}blog/${slug}/`
export const markdownPath = (slug: string, lang = 'en') => `/${prefixOf(lang)}blog/${slug}.md`
export const articleUrl = (post: Pick<BlogPost, 'slug' | 'lang'>) => `${SITE}${articlePath(post.slug, post.lang)}`
export const markdownUrl = (post: Pick<BlogPost, 'slug' | 'lang'>) => `${SITE}${markdownPath(post.slug, post.lang)}`

const abs = (src: string) => (/^https?:/i.test(src) ? src : `${SITE}/${src.replace(/^\//, '')}`)
const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n+/g, ' ')
/** Titles are quoted in the front matter; JSON strings are valid YAML. */
const yaml = (s: string) => JSON.stringify(s)

export function plainText(text: RichText): string {
  if (typeof text === 'string') return text
  return text.map((s) => (typeof s === 'string' ? s : s.text ?? '')).join('')
}

function rich(text: RichText, lang: string): string {
  if (typeof text === 'string') return text
  return text.map((s) => {
    if (typeof s === 'string') return s
    if ('def' in s) return `${s.text} (${s.def})`
    if ('cite' in s) return `${s.text ?? ''}[^${s.cite}]`
    if ('to' in s) return `[${s.text}](${SITE}${articlePath(s.to, lang)})`
    return `[${s.text}](${abs(s.href)})`
  }).join('')
}

function blockMarkdown(b: ContentBlock, lang: string): string {
  const ui = editorialCopy(lang), r = (t: RichText) => rich(t, lang)
  const list = (items: string[]) => items.map((i) => `- ${i}`).join('\n')
  const quote = (s: string) => s.split('\n').map((x) => `> ${x}`).join('\n')
  const titled = (title: string | undefined, body: string) => (title ? `**${title}**\n\n${body}` : body)
  const demo = (title: string, text: string, poster?: string, alt?: string) =>
    `**${title}**\n\n${text}${poster ? `\n\n![${alt ?? title}](${abs(shotSrc(poster, lang))})` : ''}`
  switch (b.type) {
    case 'h2': return `## ${b.text}`
    case 'h3': return `### ${b.text}`
    case 'p': return r(b.text)
    case 'ul': return list(b.items)
    case 'ol': return b.items.map((x, i) => `${i + 1}. ${x}`).join('\n')
    case 'code': return `\`\`\`${b.lang ?? ''}\n${b.text}\n\`\`\``
    case 'callout': return quote(`**${b.title ?? ui.callout[b.variant]}:** ${r(b.text)}`)
    case 'bimo-tip': return quote(`**${b.title ?? ui.callout.tip}:** ${r(b.text)}`)
    case 'bimo-quiz': return titled(b.title, b.questions.map((q, n) => `${n + 1}. ${q.q}\n${q.options.map((o, i) => `   - ${o}${i === q.answer ? ' ✓' : ''}`).join('\n')}${q.why ? `\n\n   ${r(q.why)}` : ''}`).join('\n'))
    case 'bimo-checklist': return titled(b.title, b.items.map((i) => `- [ ] ${r(i.label)}${i.hint ? `. ${r(i.hint)}` : ''}`).join('\n'))
    case 'takeaways': return titled(b.title ?? ui.takeaways, list(b.items.map(r)))
    case 'steps': return b.items.map((s, n) => `${n + 1}. **${s.title}**${s.body ? `\n   ${r(s.body)}` : ''}${s.detail ? `\n   ${r(s.detail)}` : ''}`).join('\n')
    case 'decision': return titled(b.question, list(b.options.map((o) => `${o.label}: **${o.verdict}** ${r(o.body)}${o.to ? ` [${o.linkText ?? ui.readGuide}](${SITE}${articlePath(o.to, lang)})` : ''}`)))
    case 'related': return quote(`${b.why ? `${b.why} ` : ''}[${b.section ?? ui.relatedGuide}](${SITE}${articlePath(b.to, lang)}${b.section ? `#${slugify(b.section)}` : ''})`)
    case 'tool': {
      const tool = toolById(b.id)
      if (!tool) return ''
      const t = toolCopy(tool, lang)
      return quote(`[${t.name}](${abs(toolHref(tool, lang))}): ${b.why ?? t.blurb}`)
    }
    case 'bars': return titled(b.title, `${list(b.items.map((i) => `${i.label}: ${i.value}${b.unit ?? ''}${i.note ? ` (${i.note})` : ''}`))}${b.caption ? `\n\n*${b.caption}*` : ''}`)
    case 'foldable-check': return titled(b.title, list(Object.values(b.labels.verdicts)))
    case 'flood-hazard': return titled(b.title, `${b.labels.rating}: HR = d × (v + 0.5) + DF\n\n${list(['< 0.75', '0.75–1.25', '1.25–2.0', '> 2.0'].map((x, i) => `${x}: ${b.labels.classes[i]}. ${b.labels.notes[i]}`))}${b.caption ? `\n\n*${b.caption}*` : ''}`)
    case 'feature-grid': return list(b.items.map((i) => `**${i.title}:** ${i.body}`))
    case 'stat-row': return list(b.stats.map((s) => `**${s.prefix ?? ''}${s.value}${s.suffix ?? ''}** ${s.label}`))
    case 'comparison': return [b.left, b.right].map((s) => `**${s.label}**\n\n${list(s.items)}`).join('\n\n')
    case 'ifc-demo': return demo(b.title, `${b.description} (${b.schema}, ${b.size})`)
    case 'tool-demo':
    case 'sketch-demo':
    case 'spatial-demo': return demo(b.title, b.description, b.poster, b.posterAlt)
    case 'embed-configurator': return b.title ? demo(b.title, b.description ?? '') : ''
    // Drawn or interactive only in the page; the text around them says the same.
    case 'explainer':
    case 'feature-demo': return ''
    case 'video': return `**${b.title}**\n\n${b.description}${b.src ? `\n\n[${b.title}](${abs(localizedMediaSrc(b.src, b.localized, lang))})` : ''}`
    case 'image': return `${b.before ? `![${b.before.alt}](${abs(b.before.src)})\n\n` : ''}![${b.alt}](${abs(localizedSrc(b.src, b.localized, lang))})${b.caption || b.credit ? `\n\n*${[b.caption, b.credit].filter(Boolean).join(' · ')}*` : ''}`
    case 'table': return `| ${b.headers.map(cell).join(' | ')} |\n| ${b.headers.map(() => '---').join(' | ')} |\n${b.rows.map((x) => `| ${x.map(cell).join(' | ')} |`).join('\n')}${b.caption ? `\n\n*${b.caption}*` : ''}`
    case 'health-score': return list(b.items.map((i) => `**${i.score}/100** ${i.label}`))
    case 'pull-quote': return quote(`${b.text}${b.cite ? `\n\n${b.cite}` : ''}`)
    case 'ebook-cta': return ''
  }
}

/** The whole article, with the facts a reader needs to cite it at the top. */
export function postMarkdown(post: BlogPost): string {
  const lang = post.lang ?? 'en', ui = editorialCopy(lang), t = articleToolsCopy(lang)
  const front = ['---', `title: ${yaml(post.title)}`, `description: ${yaml(post.seoDescription ?? post.excerpt)}`, `author: ${yaml(post.author)}`,
    'publisher: "IFC Viewer Online"', `published: ${post.date}`, `updated: ${post.dateModified ?? post.date}`, `language: ${lang}`,
    `topic: ${yaml(post.category)}`, `canonical: ${articleUrl(post)}`, '---'].join('\n')
  const hero = hasHeroPicture(post) ? `![${post.heroAlt ?? post.title}](${abs(postHero(post)!)})` : ''
  const faqs = post.faqs?.length ? `## ${t.faq}\n\n${post.faqs.map((f) => `### ${f.q}\n\n${f.a}`).join('\n\n')}` : ''
  const refs = post.references?.length ? `## ${ui.references}\n\n${post.references.map((r) =>
    `[^${r.id}]: ${r.url ? `[${r.title}](${r.url})` : r.to ? `[${r.title}](${SITE}${articlePath(r.to, lang)})` : r.title}${r.source ? `, ${r.source}` : ''}${r.year ? ` (${r.year})` : ''}${r.note ? `. ${r.note}` : ''}`).join('\n')}` : ''
  return [front, `# ${post.title}`, post.excerpt, hero, ...post.content.map((b) => blockMarkdown(b, lang)), faqs, refs,
    '---', `${t.sourceLine}: [${post.title}](${articleUrl(post)}), IFC Viewer Online.`].filter(Boolean).join('\n\n') + '\n'
}

/** What to paste above a link in Teams, LinkedIn or a mail: the claim, up to three takeaways, the address. */
export function postSummary(post: BlogPost): string {
  const block = post.content.find((b): b is Extract<ContentBlock, { type: 'takeaways' }> => b.type === 'takeaways')
  const points = (block?.items ?? []).slice(0, 3).map((i) => `• ${plainText(i)}`)
  return [post.title, points.length ? points.join('\n') : post.excerpt, articleUrl(post)].join('\n\n')
}
