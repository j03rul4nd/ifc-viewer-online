// ─── What is pasted ──────────────────────────────────────────────────────────
// Two forms of the same: with the name as the link for a chat or a mail, and
// plain for the rest. The name is only here, never in the address. Pure.

export interface Card { name: string; /** Kind, project, state, day: in that order, and what is not known is not said. */ facts: readonly string[]; /** Whole, with its https. '' when it has none to give. */ url: string }
export interface Rich { html: string; plain: string }

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c])
/** One line, whatever it had inside. */
const flat = (s: string): string => s.replace(/\s+/g, ' ').trim()
const factsOf = (c: Card): string => c.facts.map(flat).filter(Boolean).join(' · ')

export function htmlOf(c: Card): string {
  const f = factsOf(c), name = esc(flat(c.name))
  return `${/^https?:\/\//.test(c.url) ? `<a href="${esc(c.url)}">${name}</a>` : name}${f ? ` · ${esc(f)}` : ''}`
}
export const richOf = (c: Card): Rich => ({ html: `<p>${htmlOf(c)}</p>`, plain: [flat(c.name), c.url].filter(Boolean).join('\n') })

/** Several under their titles: the summary of a meeting. */
export function richList(title: string, parts: ReadonlyArray<{ title: string; cards: readonly Card[] }>, foot = ''): Rich {
  const l = parts.filter((p) => p.cards.length)
  return {
    html: `<p><b>${esc(flat(title))}</b></p>${l.map((p) => `<p><b>${esc(flat(p.title))}</b></p><ul>${p.cards.map((c) => `<li>${htmlOf(c)}</li>`).join('')}</ul>`).join('')}${foot ? `<p>${esc(flat(foot))}</p>` : ''}`,
    plain: [flat(title), ...l.map((p) => `${flat(p.title)}\n${p.cards.map((c) => [`- ${flat(c.name)}${factsOf(c) ? ` · ${factsOf(c)}` : ''}`, c.url && `  ${c.url}`].filter(Boolean).join('\n')).join('\n')}`), foot && flat(foot)].filter(Boolean).join('\n\n'),
  }
}

// ── Microsoft Teams ───────────────────────────────────────────────────────────

/** The address that the button of Microsoft opens (docs/LINKS.md). Only the link: no name, no message. */
export const teamsUrl = (url: string): string => `https://teams.microsoft.com/share?href=${encodeURIComponent(url)}&preview=false`
/** Microsoft says: Edge and Chrome, on a computer. */
export const teamsHere = (ua: string): boolean => /\bChrome\/\d/.test(ua) && !/Mobile|Android|OPR\/|SamsungBrowser/.test(ua)
