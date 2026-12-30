import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FOUNDER_COPY } from '../../lib/founder/founder-list'
import { blogFounderSource } from './BlogFounder'

const LANGS = ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'zh', 'th']
const KEYS = ['title', 'offer', 'price', 'placeholder', 'emailLabel', 'submit', 'thanks', 'already', 'error', 'disabled', 'consent', 'aria']
const blog = (lang: string) => JSON.parse(readFileSync(join(__dirname, '../../locales', lang, 'blog.json'), 'utf8'))

// Nobody's price or place is kept: the offer is for the first purchases, or until its day.
const KEPT = /(keep|kept|hold|sav(e|ed)|secur\w*|reserv\w*|lock\w*)\b.{0,30}(\bprice|−\{|\bdiscount)|price.{0,20}\b(saved|kept|reserved)|(guard|reserv)\w*.{0,30}(precio|preu|preço|−\{)|(precio|preu|preço).{0,25}(guardad|guardat|reservad)|sicher\w*.{0,20}(preis|−\{)|preis.{0,25}(sicher|gesichert|reservier)|(gard\w*|réserv\w*).{0,25}(prix|−\{)|prix.{0,20}réservé|(tieni|tenere|teniamo|prenota).{0,25}(prezzo|−\{)|prezzo.{0,20}riservato|保留.{0,8}(价|首年|−)|价.{0,4}已保留|首发价|(価格|−\{\{?\w+\}\}? %) ?(を|は)(今のうちに)?確保|価格で予約|เก็บ(ราคา|ส่วนลด)|ราคา.{0,15}ถูกเก็บ|จอง Pro/i

describe('no form says that a price is kept', () => {
  it('the search knows the old words', () => {
    for (const s of ['Keep my price', 'your founder price is saved', 'Leave your email and we keep −{{pct}} % on your first year', 'Reserve Pro at launch price', 'te guardamos −{{pct}} % el primer año', 'tu precio de fundador queda guardado', 'Reserva Pro a precio de lanzamiento', 'el teu preu de fundador està guardat', 'wir sichern Ihnen −{{pct}} %', 'Ihr Gründerpreis ist gesichert', 'nous vous gardons −{{pct}} %', 'votre prix fondateur est réservé', 'ti teniamo il −{{pct}} %', 'il tuo prezzo fondatore è riservato', 'guardamos −{{pct}} % no', 'o seu preço de fundador está guardado', '我们为您保留首年', '您的创始价已保留', '価格を確保', '初年度 −{{pct}} % を確保します', 'เก็บราคาของฉัน', 'เราจะเก็บส่วนลด']) expect(s).toMatch(KEPT)
  })
  it.each(LANGS)('%s: blog, account and founder list; and the thanks say that we write', (lang) => {
    const pro = JSON.parse(readFileSync(join(__dirname, '../../locales', lang, 'pro.json'), 'utf8'))
    const f = blog(lang).cta.founder, list = FOUNDER_COPY[lang as keyof typeof FOUNDER_COPY]
    const strings = (v: unknown): string[] => (typeof v === 'string' ? [v] : Object.values(v as object).flatMap(strings))
    for (const s of [...strings(f), ...strings(pro.reserve), ...strings(list)]) expect(s, lang).not.toMatch(KEPT)
    expect(f.submit, lang).toBe(list.submit)
  })
})

describe('blog founder block', () => {
  it('tags the subscribe source with the post slug, within the Worker limits', () => {
    expect(blogFounderSource('reduce-ifc-file-size')).toBe('blog_founder:reduce-ifc-file-size')
    expect(blogFounderSource('a b/ç')).toBe('blog_founder:ab')
    expect(blogFounderSource('x'.repeat(200))).toHaveLength(80)
  })

  it.each(LANGS)('%s: has every founder string, the January 2027 offer and the price as a placeholder', (lang) => {
    const f = blog(lang).cta.founder
    for (const k of KEYS) expect(typeof f[k] === 'string' && f[k].length > 0, `${lang}.${k}`).toBe(true)
    expect(f.offer).toMatch(/2027/)
    expect(f.offer).toContain('{{pct}} %')
    expect(f.price).toContain('{{price}}')
    expect(f.price).not.toMatch(/\d/)
  })
})
