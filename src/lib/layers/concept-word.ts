/**
 * The word a concept's web address ends in, or null when the address is just a
 * page: "…/totaal/HoofdRiool" is a word, "example.org/list.html?id=3" is not.
 */
export function conceptWord(url: string): string | null {
  const m = /^https?:\/\/[^/?#]+\/[^?]*[/#]([\p{L}][\p{L}\d_-]{1,60})$/u.exec(url)
  if (!m) return null
  return m[1].replace(/[_-]+/g, ' ').replace(/(\p{Ll})(\p{Lu})/gu, (_, a: string, b: string) => `${a} ${b.toLowerCase()}`)
}
