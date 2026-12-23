import { describe, expect, it } from 'vitest'
import { renderIssue, withUtm } from './render'
import { AUDIENCES, SAMPLE_FACTS, TEMPLATES_V3, factsFrom, nameOf, purposeOf, samplePublication } from './templates'
import { CONTENT, RECORDER } from './content'
import { BLOCK_NAMES, UI } from './Studio'
import { LABELS, LABEL_KEYS, LANGS } from './labels'
import { NEUTRALS, contrast, palette, readableOn } from './tokens'
import { buildIcs } from './ics'

const BASE = 'https://www.ifcvieweronline.eu'
const render = (id: string, lang = 'es', scheme: 'auto' | 'light' | 'dark' = 'auto') => {
  const t = TEMPLATES_V3.find((x) => x.id === id)!
  const pub = samplePublication(lang)
  return renderIssue(t.build({ lang, pub, base: BASE }), pub, { lang, scheme, unsubscribeUrl: `${BASE}/u/abc` })
}

describe('editorial templates', () => {
  it('thirteen templates, every audience covered', () => {
    expect(TEMPLATES_V3).toHaveLength(13)
    expect(new Set(TEMPLATES_V3.map((t) => t.id)).size).toBe(13)
    for (const id of ['invoice', 'inspection', 'shared']) expect(TEMPLATES_V3.some((t) => t.id === id)).toBe(true)
    for (const a of AUDIENCES) expect(TEMPLATES_V3.some((t) => t.audience === a)).toBe(true)
  })

  for (const t of TEMPLATES_V3) {
    describe(t.id, () => {
      for (const lang of ['es', 'en']) {
        it(`${lang}: html snapshot`, () => expect(render(t.id, lang).html).toMatchSnapshot())
        it(`${lang}: plain text snapshot`, () => expect(render(t.id, lang).text).toMatchSnapshot())
      }
      it('stays under 80 KB in every scheme and language (Gmail clips at 102 KB)', () => {
        for (const lang of LANGS) for (const s of ['auto', 'light', 'dark'] as const) expect(new TextEncoder().encode(render(t.id, lang, s).html).length, `${lang}/${s}`).toBeLessThan(80 * 1024)
      })
      it('reads as a letter: no text under 12 px, no spaced capitals, no VML, no centred masthead', () => {
        const { html } = render(t.id)
        for (const m of html.matchAll(/font(?:-size)?:[^;"]*?(\d+)px/g)) if (Number(m[1]) > 1) expect(Number(m[1]), m[0]).toBeGreaterThanOrEqual(12)
        expect(html).not.toMatch(/letter-spacing/)
        expect(html).not.toMatch(/text-transform:uppercase/)
        expect(html).not.toMatch(/v:rect|v:roundrect/)
        expect(html).not.toMatch(/text-align:center/)
        expect(html).toMatch(/width="600"/)
      })
      it('is mail-safe: presentation tables, alt on images, preheader, unsubscribe, no tracking pixel, no script', () => {
        const { html, text, preheader } = render(t.id)
        expect(html).not.toMatch(/<table(?![^>]*role="presentation")/)
        for (const img of (html.match(/<img[^>]*>/g) ?? []).filter((i) => !i.includes('class="logo"'))) expect(img).toMatch(/alt="[^"]+".*width="\d+".*height="\d+"|width="\d+".*height="\d+".*alt="[^"]+"/)
        expect(html).not.toMatch(/width="1" height="1"/)
        expect(html).not.toMatch(/<script/i)
        expect(html).toContain(preheader.slice(0, 20))
        expect(html).toContain('/u/abc')
        expect(text).toContain('/u/abc')
        expect(html).toContain('<!--[if mso]>')
        expect(html).toContain('prefers-color-scheme:dark')
      })
      it('says who it is for and what to do', () => {
        const { html, text } = render(t.id)
        expect(html).toContain('Para')
        expect(text).toMatch(/Para: /)
        expect(text.length).toBeGreaterThan(300)
      })
    })
  }

  it('forced schemes differ and carry no media query', () => {
    const l = render('weekly', 'es', 'light').html, d = render('weekly', 'es', 'dark').html
    expect(l).not.toBe(d)
    expect(d).not.toContain('prefers-color-scheme')
    expect(d).toContain(NEUTRALS.dark.paper)
  })

  it('hidden blocks are left out of html and text', () => {
    const t = TEMPLATES_V3[0], pub = samplePublication('es')
    const issue = t.build({ lang: 'es', pub, base: BASE })
    const cta = issue.blocks.find((b) => b.k === 'cta')!
    cta.hidden = true
    const r = renderIssue(issue, pub, { lang: 'es', unsubscribeUrl: 'x' })
    expect(r.html).not.toContain('Abrir federado P05')
    expect(r.text).not.toContain('Abrir federado P05')
  })

  it('escapes what people type', () => {
    const t = TEMPLATES_V3[0], pub = { ...samplePublication('es'), name: '<script>alert(1)</script>' }
    const r = renderIssue(t.build({ lang: 'es', pub, base: BASE }), pub, { lang: 'es', unsubscribeUrl: 'x' })
    expect(r.html).not.toContain('<script>alert')
  })

  it('adds UTM only when asked, keeps hashes', () => {
    expect(withUtm('https://x.eu/a?b=1#t=2', { source: 'mail', medium: 'email', campaign: 's46' })).toBe('https://x.eu/a?b=1&utm_source=mail&utm_medium=email&utm_campaign=s46#t=2')
    expect(withUtm('https://x.eu/a')).toBe('https://x.eu/a')
    const pub = samplePublication('es'), t = TEMPLATES_V3[0]
    const r = renderIssue(t.build({ lang: 'es', pub, base: BASE }), pub, { lang: 'es', unsubscribeUrl: 'u', utm: { source: 'llv', medium: 'email', campaign: 'w46' } })
    expect(r.html).toContain('utm_campaign=w46')
    expect(r.html).not.toMatch(/\/u\?utm/)
  })

  it('fills figures from workspace data', () => {
    const f = factsFrom({ health: [70, 75], clashes: [{ open: 40 }, { open: 30 }], issues: { opened: 5, closed: 9 }, milestones: [{ name: 'A', date: '1', done: true }, { name: 'B', date: '2', done: false }] })
    expect(f).toMatchObject({ health: 75, healthPrev: 70, clashesOpen: 30, clashesPrev: 40, bcfNew: 5, bcfClosed: 9 })
    expect(f.milestones!.map((m) => m.state)).toEqual(['done', 'next'])
    const pub = samplePublication('es')
    const r = renderIssue(TEMPLATES_V3[0].build({ lang: 'es', pub, base: BASE, facts: f }), pub, { lang: 'es', unsubscribeUrl: 'u' })
    expect(r.subject).toContain('30 colisiones')
    expect(SAMPLE_FACTS.health).toBe(82)
  })
})

describe('brand on the letter', () => {
  const ACCENTS = { 'light yellow': '#ffe066', 'mid blue': '#2f6fd6', 'dark green': '#0b4d2c' }
  for (const [name, accent] of Object.entries(ACCENTS)) it(`${name}: button text, links and every template pass AA`, () => {
    for (const s of ['light', 'dark'] as const) {
      const p = palette(s, accent)
      expect(contrast(p.onFill, p.fill), `${s} button`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(p.accent, p.paper), `${s} link`).toBeGreaterThanOrEqual(4.5)
    }
    for (const t of TEMPLATES_V3) {
      const pub = { ...samplePublication('en'), accent }
      const r = renderIssue(t.build({ lang: 'en', pub, base: BASE }), pub, { lang: 'en', scheme: 'light', unsubscribeUrl: 'u' })
      const btn = r.html.match(/background:(#[0-9a-f]{6});color:(#[0-9a-f]{6});font:600 15px/)
      if (btn) expect(contrast(btn[1], btn[2]), t.id).toBeGreaterThanOrEqual(4.5)
      expect(new TextEncoder().encode(r.html).length).toBeLessThan(80 * 1024)
    }
  })
  it('keeps the brand colour on the button when text reads on it', () => {
    expect(palette('light', '#ffe066').fill).toBe('#ffe066')
    expect(palette('light', '#ffe066').onFill).toBe('#111111')
    expect(palette('light', '#0b4d2c').onFill).toBe('#ffffff')
  })
  it('logo keeps its aspect ratio, height capped at 40 and width at 160', () => {
    const t = TEMPLATES_V3[0]
    const go = (studio: object) => { const pub = { ...samplePublication('en'), studio: { name: 'Acme', logoUrl: 'https://x/l.png', ...studio } }; return renderIssue(t.build({ lang: 'en', pub, base: BASE }), pub, { lang: 'en', unsubscribeUrl: 'u' }).html.match(/<img class="logo"[^>]*>/)![0] }
    expect(go({ logoW: 300, logoH: 100 })).toMatch(/width="96" height="32"/)
    expect(go({ logoW: 1000, logoH: 100 })).toMatch(/width="160" height="16"/)
    expect(go({})).toMatch(/height="32"[^>]*width:auto/)
    expect(go({})).toContain('alt="Acme"')
  })
})

describe('inspection calendar file', () => {
  it('attaches a valid .ics to the inspection reminder', () => {
    const r = render('inspection', 'en')
    expect(r.attachments).toHaveLength(1)
    const a = r.attachments![0]
    expect(a.filename).toMatch(/\.ics$/)
    expect(a.contentType).toContain('text/calendar')
    expect(a.content).toMatch(/^BEGIN:VCALENDAR\r\n/)
    expect(a.content).toContain('DTSTART:20261120T080000Z\r\n')
    expect(a.content).toContain('END:VCALENDAR\r\n')
    expect(r.text).toContain('.ics')
    expect(render('weekly').attachments).toBeUndefined()
  })
  it('escapes text and folds long lines', () => {
    const s = buildIcs({ uid: 'a', start: '2026-01-01T10:00:00Z', end: '2026-01-01T11:00:00Z', summary: 'A, B; C\\D\nE', description: 'x'.repeat(200) })
    expect(s).toContain('SUMMARY:A\\, B\\; C\\\\D\\nE')
    for (const line of s.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(() => buildIcs({ uid: 'a', start: 'nope', end: 'nope', summary: 'x' })).toThrow()
  })
})

describe('labels', () => {
  for (const l of LANGS) it(`${l} has every label`, () => {
    for (const k of LABEL_KEYS) expect(LABELS[l][k], `${l}.${k}`).toBeTruthy()
  })
  it('renders in every language', () => {
    for (const l of LANGS) expect(render('weekly', l).html).toContain(LABELS[l].to)
  })
})

describe('contrast (WCAG 2.2 AA)', () => {
  for (const s of ['light', 'dark'] as const) it(`${s}: text roles pass 4.5:1 on paper`, () => {
    const p = palette(s)
    for (const r of ['ink', 'dim', 'faint', 'accent', 'ok', 'warn', 'danger'] as const) expect(contrast(p[r], p.paper), `${s}.${r}`).toBeGreaterThanOrEqual(4.5)
    expect(contrast(p.onFill, p.fill)).toBeGreaterThanOrEqual(4.5)
  })
  it('a pale brand accent is darkened until it reads', () => {
    const c = readableOn('#ffe066', '#fbfaf7')
    expect(contrast(c, '#fbfaf7')).toBeGreaterThanOrEqual(4.5)
    const p = palette('light', '#ffe066')
    expect(contrast(p.onFill, p.fill)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('template content in ten languages', () => {
  // Every English key the templates and the Studio use, collected the same way
  // scripts/mail/extract-content.mjs does.
  const collect = () => {
    RECORDER.keys = new Map()
    const pub = samplePublication('en')
    for (const t of TEMPLATES_V3) { t.build({ lang: 'en', pub, base: BASE }); nameOf(t, 'en'); purposeOf(t, 'en') }
    const keys = new Set(RECORDER.keys.keys())
    RECORDER.keys = null
    for (const k of Object.keys(UI.en) as (keyof typeof UI.en)[]) keys.add(UI.en[k])
    for (const v of Object.values(BLOCK_NAMES)) keys.add(v.en)
    return [...keys]
  }
  const keys = collect()
  const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join()
  it('finds the texts', () => expect(keys.length).toBeGreaterThan(200))
  for (const [lang, dict] of Object.entries(CONTENT)) {
    it(`${lang}: every text translated, same placeholders, nothing extra`, () => {
      expect(Object.keys(dict).sort()).toEqual([...keys].sort())
      for (const k of keys) {
        expect(dict[k], `${lang}: ${k}`).toBeTruthy()
        expect(ph(dict[k]), `${lang}: ${k}`).toBe(ph(k))
      }
    })
    it(`${lang}: every template renders in its language`, () => {
      for (const t of TEMPLATES_V3) {
        const pub = samplePublication(lang)
        const r = renderIssue(t.build({ lang, pub, base: BASE }), pub, { lang, unsubscribeUrl: 'u' })
        expect(r.html).not.toMatch(/\{\{\w+\}\}/)
        const enPub = samplePublication('en')
        expect(r.subject, `${lang}: ${t.id}`).not.toBe(t.build({ lang: 'en', pub: enPub, base: BASE }).subject)
      }
    })
  }
})
