// @vitest-environment node
// There is one founder offer: PRICES.founder, in the words of founder-terms.ts.
// Until 2026-12 a second one lived in the delivery pages and the mails ("the
// first 10 projects, 30 % for 12 months, for a published case and an interview").
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAIL_KINDS, MAIL_LANGS, renderLeadMail } from '../leads/lead-mail-copy'
import { FOUNDER_COPY } from '../founder/founder-list'
import { FOUNDER_TERMS_LANGS, founderClosingDay, founderTerms } from './founder-terms'
import { founderOfferEnd } from './founder-offer'
import { PRICES } from './plans'
// @ts-expect-error plain JS module
import { FOUNDER, STRINGS } from '../../../cf-jobs/emails.js'

const ROOT = join(__dirname, '../../..')
const END = founderOfferEnd()
const O = { base: 'https://www.ifcvieweronline.eu/', unsubscribeUrl: 'https://x/u' }

/** The old offer, or another like it, in the ten languages. */
const SECOND: RegExp[] = [
  // The first N (other than the real number) projects, customers, companies…
  /\b(?:first|primer[oa]s|ersten|premiers|primi|primeir[oa]s|primers)\s+(?:10|ten|diez|zehn|dix|dieci|dez|deu)\s+(?:projects?|customers?|companies|proyectos|clientes|empresas|projekte?|kunden|unternehmen|projets|clients|entreprises|progetti|clienti|aziende|projetos|projectes|empreses)\b/i,
  /\b(?:10|ten|diez|dix|dez|deu)\s+(?:primer[oa]s|premiers|primeir[oa]s|primers)\s+(?:proyectos|clientes|empresas|projets|clients|entreprises|projetos|projectes|empreses)/i,
  /(?:最初の|先着)\s*10\s*(?:社|件|名|プロジェクト)/, /前\s*10\s*(?:位客户|个项目|家|名客户)/, /(?:ลูกค้า|โครงการ|บริษัท)\s*10\s*(?:ราย)?แรก|10\s*(?:โครงการ|ราย|บริษัท)แรก/,
  // 30 % for months: the offer is the first year of a yearly plan.
  /30\s?%[^.。\n]{0,40}\b12\s?(?:months|meses|monate|mois|mesi|mesos)\b/i, /\b12\s?(?:months|meses|monaten?|mois|mesi|mesos)\b[^.。\n]{0,20}30\s?%/i,
  /12\s*(?:か月|个月|เดือน)[^.。\n]{0,30}30\s?%|30\s?%[^.。\n]{0,30}12\s*(?:か月|个月|เดือน)/,
]
const second = (s: string) => SECOND.some((re) => re.test(s))

describe('one founder offer', () => {
  it('the search knows the old offer in every language', () => {
    for (const s of [
      'For the first 10 projects', 'The first 10 customers get', 'Los 10 primeros clientes', 'Die ersten 10 Kunden', 'Les 10 premiers clients', 'I primi 10 clienti', 'Os 10 primeiros clientes', 'Els 10 primers clients',
      '前 10 位客户', '限前 10 个项目', '最初の 10 社', '先着10プロジェクト', 'ลูกค้า 10 รายแรก', '10 โครงการแรก',
      '−30% for 12 months', '30 % de descuento durante 12 meses', '30 % Rabatt für 12 Monate', '前 12 个月优惠 30 %', '最初の 12 か月間 30 % 割引', 'ลด 30 % ใน 12 เดือนแรก',
    ]) expect(second(s), s).toBe(true)
    for (const l of FOUNDER_TERMS_LANGS) expect(second(founderTerms(l).full), l).toBe(false)
  })

  it('no source, translation or published page has a second one', () => {
    const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', 'src', 'scripts', 'cf-jobs', 'cf-worker', 'cf-pages', 'index.html', 'public/*.html', 'public/*.txt', ':!*.test.*', ':!src/lib/geo'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 })
      .split('\n').filter((f) => /\.(tsx?|mjs|cjs|js|json|html|txt)$/.test(f))
    expect(files.length).toBeGreaterThan(1000)
    const found = files.filter((f) => { try { return second(readFileSync(join(ROOT, f), 'utf8')) } catch { return false } })
    expect(found).toEqual([])
  }, 120_000)

  it('the closing day and the number are not typed in the texts', () => {
    const days = FOUNDER_TERMS_LANGS.map((l) => founderClosingDay(l))
    const typed = ['src/lib/founder', 'src/lib/leads', 'src/locales', 'src/components', 'scripts/seo'].flatMap((d) =>
      execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', d, ':!*.test.*'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 }).split('\n').filter((f) => /\.(tsx?|json)$/.test(f)))
      .filter((f) => { const s = readFileSync(join(ROOT, f), 'utf8'); return days.some((d) => s.includes(d)) })
    expect(typed).toEqual([])
  }, 60_000)

  it('is stated whole in the ten languages: discount, plans, yearly, number and day', () => {
    expect([...FOUNDER_TERMS_LANGS].sort()).toEqual(Object.keys(FOUNDER_COPY).sort())
    expect(founderTerms('en').full).toBe('−30 % on the first year of Pro or Project. Yearly payment only, for the first 50 purchases or until 31 January 2027, whichever comes first. After that year, the normal price.')
    for (const l of FOUNDER_TERMS_LANGS) {
      const { full } = founderTerms(l)
      for (const s of [String(PRICES.founder.discountPct), String(PRICES.founder.customers), founderClosingDay(l), 'Pro']) expect(full, l).toContain(s)
      expect(full, l).not.toContain('{')
    }
    expect(founderClosingDay('ca', '2027-04-02')).toBe('2 d’abril de 2027')
  })
})

describe('the mails', () => {
  const FOUNDER_WORDS = /founder|founding|fundador|gründ(?:er|ung)|fondateur|fondator|创始|創業|ผู้ใช้รุ่นแรก|ผู้ก่อตั้ง|30\s?%/i

  it('name the offer until its day and never after', () => {
    for (const kind of MAIL_KINDS) for (const l of MAIL_LANGS) {
      const open = renderLeadMail(kind, l, { ...O, now: new Date(END - 1000) }), closed = renderLeadMail(kind, l, { ...O, now: new Date(END) })
      for (const m of [open, closed]) for (const s of [m.subject, m.preheader, m.text, m.html]) expect(s, `${kind} ${l}`).not.toMatch(/\[\[|\]\]|\{\{/)
      expect(`${closed.subject} ${closed.preheader} ${closed.text}`, `${kind} ${l}`).not.toMatch(FOUNDER_WORDS)
      const says = open.text.includes(founderTerms(l).full)
      expect(says, `${kind} ${l}`).toBe(kind === 'pro' || kind === 'project_plan' || kind === 'payments_open')
    }
  })

  it('"payments open" links the plans, with the offer and without it', () => {
    for (const l of MAIL_LANGS) for (const now of [new Date(END - 1000), new Date(END)]) {
      expect(renderLeadMail('payments_open', l, { ...O, now }).text, l).toContain('utm_campaign=payments_open')
    }
  })

  it('the trial mails (plain JS) have the same figures and words for it', () => {
    expect(FOUNDER).toEqual({ discountPct: PRICES.founder.discountPct, customers: PRICES.founder.customers })
    for (const l of FOUNDER_TERMS_LANGS) for (const v of ['{d}', '{n}', '{date}', 'Pro']) expect(STRINGS[l].offer, l).toContain(v)
  })
})
