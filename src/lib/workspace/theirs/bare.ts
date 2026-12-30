import { agree, type Tok } from './romance'
import type { G2 } from './forms'
import { TERMS, type Words } from './terms'
import { named } from './turn'
import { UNSAID } from './unsaid'

/** A sentence that leaves the noun out: what agrees with it changes, and nothing else. */
export function bare(words: Words, lang: string, key: string, said: string): string | undefined {
  const of = UNSAID.get(key)
  if (!of || lang === 'de' || lang === 'en') return undefined
  const turns = of.map((id) => { const was = TERMS.find((t) => t.id === id)?.said[lang]?.[0]?.[2] as G2 | undefined; return [was, (words[id]?.[lang]?.g || was) as G2 | undefined] as const })
  const was = turns[0]![0], to = turns.every((t) => t[1] === turns[0]![1]) ? turns[0]![1] : 'm'
  if (!was || !to || was === to) return undefined
  // "one/several": each is a sentence.
  const all = said.split('/')
  return all.map((s, n) => {
    const parts = s.match(/\{\{[^}]*\}\}|\{[^{}]+\}|\p{L}+’?|\d+(?:[.,]\d+)*|[^\p{L}\d{]+|\{/gu) ?? [s]
    const noun = (many: boolean): Tok[] => [{ s: '', word: true, to: { s: '', g: to, was, many } }, { s: ' ; ', word: false }]
    const go = (nouns: Tok[]): string | undefined => {
      const r = agree(lang, [...nouns, ...parts.map((x, k) => named(parts, k, words.version?.[lang]?.g) ?? { s: x, word: /[\p{L}\d{]/u.test(x) })], true)
      return r?.slice(nouns.length).join('').replace(/ {2,}/g, ' ').replace(/(^| )(de|à|a) (le|el)(?= )/g, (_, sp: string, p: string) => sp + (lang === 'fr' ? (p === 'de' ? 'du' : 'au') : p === 'de' ? 'del' : 'al'))
    }
    // How many? "one/several" says it, and so does a number.
    const many = all.length > 1 ? n > 0 : /\{\{(n|count)\}\}/.test(s) ? true : undefined
    const first = many === undefined ? undefined : go(noun(many))
    return first && first !== s ? first : go([...noun(false), ...noun(true)]) ?? s
  }).join('/')
}
