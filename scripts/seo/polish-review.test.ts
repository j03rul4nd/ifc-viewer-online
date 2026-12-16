import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'fs'
import path from 'path'
import { SLUGS } from './offer-landings/pages'
import { DELIVERY_LINE, HOME_LANGS } from '../../src/components/landing/home-copy'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string): string => readFileSync(path.join(ROOT, p), 'utf8')

describe('stale plan prices', () => {
  it('core and solution landing copy no longer quote Pro 19 € / Team 35 € / 59 € per editor', () => {
    for (const dir of ['scripts/seo/core-landings', 'scripts/seo/solution-landings']) {
      for (const f of readdirSync(path.join(ROOT, dir)).filter((x) => /^copy-.*\.ts$/.test(x))) {
        const s = read(`${dir}/${f}`)
        expect(s, `${dir}/${f}`).not.toMatch(/Team[^'\n]{0,20}(35|59) ?(€|ユーロ|欧元)|Team[^'\n]{0,20}€ ?(35|59)\b/)
        expect(s, `${dir}/${f}`).not.toMatch(/€59 per editor|59 € (por|per|pro|par) (editor|Bearbeiter|éditeur)/)
        expect(s, `${dir}/${f}`).not.toMatch(/€ ?[27]90\b|\b[27]90 ?€/)
      }
    }
  })

  it('solution landings name the Project plan, not the retired Team plan (D-370)', () => {
    for (const f of readdirSync(path.join(ROOT, 'scripts/seo/solution-landings')).filter((x) => /^copy-.*\.ts$/.test(x))) {
      const s = read(`scripts/seo/solution-landings/${f}`)
      expect(s, f).not.toMatch(/Team( plan|-Plan|-Warteliste| プラン| 方案| waitlist)|(plan|pla|offre|piano|plano|Plano|Plan|Offre|Piano|Pla|แผน) Team\b|IFC Viewer Online Team/)
    }
  })
})

describe('offer pages on narrow screens', () => {
  it('stack the facts table under 480 px', () => {
    const html = read('public/es/control-entregas-ifc/index.html')
    expect(html).toMatch(/@media \(max-width: 480px\)[\s\S]*table\.facts[^{]*\{ display: block/)
  })
})

describe('redirects for offer slugs without their language prefix', () => {
  const vercel = JSON.parse(read('vercel.json')) as { redirects: { source: string; destination: string; permanent: boolean }[] }
  it('301 each localized slug to its language', () => {
    for (const offer of Object.keys(SLUGS) as (keyof typeof SLUGS)[]) {
      for (const [lang, slug] of Object.entries(SLUGS[offer])) {
        if (lang === 'en') continue
        const bare = slug.replace(/^[a-z]{2}\//, '')
        if (bare === SLUGS[offer].en) continue // zh/ja/th reuse the English slug
        for (const src of [`/${bare}`, `/${bare}/`]) {
          const r = vercel.redirects.find((x) => x.source === src)
          expect(r, src).toBeTruthy()
          expect(r!.destination).toBe(`/${slug}/`)
          expect(r!.permanent).toBe(true)
        }
      }
    }
  })
})

describe('SPA shell soft-404 guard', () => {
  it('knows the /delivery/ route', () => {
    const known = read('index.html').replace(/\r\n/g, '\n').match(/var known = (\/.*\/)\n/)
    expect(known).toBeTruthy()
    // eslint-disable-next-line no-new-func
    const re = new Function(`return ${known![1]}`)() as RegExp
    expect(re.test('/delivery/')).toBe(true)
    expect(re.test('/delivery')).toBe(true)
    expect(re.test('/nope/')).toBe(false)
    // The /<lang>/ home shells reuse this template; they must stay indexable.
    for (const l of ['es', 'de', 'ja']) { expect(re.test(`/${l}/`)).toBe(true); expect(re.test(`/${l}`)).toBe(true) }
    expect(re.test('/')).toBe(true)
    expect(re.test('/de/nope/')).toBe(false)
  })
})

describe('home delivery line', () => {
  it('links every home language to its localized delivery-control page', () => {
    for (const l of HOME_LANGS) expect(DELIVERY_LINE[l].href).toBe(`/${SLUGS.delivery[l]}/`)
  })
})

describe('home mobile menu theme toggle', () => {
  it('has a localized light/dark label in every home language', () => {
    const en = JSON.parse(read('src/locales/en/landing.json')).nav
    for (const l of HOME_LANGS) {
      const nav = JSON.parse(read(`src/locales/${l}/landing.json`)).nav
      expect(nav.lightMode, l).toBeTruthy()
      expect(nav.darkMode, l).toBeTruthy()
      if (l !== 'en') expect(nav.lightMode, l).not.toBe(en.lightMode)
    }
  })
})
