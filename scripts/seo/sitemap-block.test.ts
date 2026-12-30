import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { replaceSitemapBlock } from './sitemap-block'

const B = (n: string, body = 'x') => `  <!-- ${n}:start (gen) -->\n  ${body}\n  <!-- ${n}:end -->\n`
const doc = (...blocks: string[]) => `<urlset>\n${blocks.join('')}</urlset>\n`

describe('replaceSitemapBlock', () => {
  it('replaces only its own block', () => {
    const xml = doc(B('pricing', 'old'), B('plan-detail'), B('other'))
    const out = replaceSitemapBlock(xml, 'pricing', B('pricing', 'new'))
    expect(out).toBe(doc(B('pricing', 'new'), B('plan-detail'), B('other')))
  })

  it('stops when the block is there twice', () => {
    const xml = doc(B('pricing', 'old'), B('other'), B('pricing', 'old'))
    expect(() => replaceSitemapBlock(xml, 'pricing', B('pricing', 'new'))).toThrow(/two blocks/)
  })

  it('works on CRLF files', () => {
    const xml = doc(B('pricing', 'old'), B('other')).replace(/\n/g, '\r\n')
    const out = replaceSitemapBlock(xml, 'pricing', B('pricing', 'new'))
    expect(out).toContain('new')
    expect(out).toContain('other:start')
    expect(out).not.toContain('old')
  })

  it('inserts after another block and keeps that block intact', () => {
    const xml = doc(B('pricing'), B('other'))
    const out = replaceSitemapBlock(xml, 'plan-detail', B('plan-detail'), { after: 'pricing' })
    expect(out).toBe(doc(B('pricing'), B('plan-detail'), B('other')))
  })

  it('appends before </urlset> when nothing to anchor to', () => {
    expect(replaceSitemapBlock(doc(), 'pricing', B('pricing'))).toBe(doc(B('pricing')))
  })

  it('refuses a start without end instead of eating the file', () => {
    const xml = doc('  <!-- pricing:start (gen) -->\n  a\n', B('other'), B('pricing'))
    expect(() => replaceSitemapBlock(xml, 'pricing', B('pricing'))).toThrow(/starts inside|no "pricing:end"/)
  })

  it('refuses a missing end marker', () => {
    const xml = doc('  <!-- pricing:start (gen) -->\n  a\n', B('other'))
    expect(() => replaceSitemapBlock(xml, 'pricing', B('pricing'))).toThrow(/no "pricing:end"/)
  })
})

describe('public/sitemap.xml', () => {
  it('has every start marker paired with its end marker, in order, without nesting', () => {
    const xml = readFileSync(path.resolve(__dirname, '../../public/sitemap.xml'), 'utf-8')
    const markers = [...xml.matchAll(/<!-- ([\w-]+):(start|end)\b/g)].map((m) => `${m[1]}:${m[2]}`)
    const open: string[] = []
    for (const m of markers) {
      const [n, kind] = m.split(':')
      if (kind === 'start') { expect(open, `${n} opens inside ${open.at(-1)}`).toEqual([]); open.push(n) }
      else { expect(open.pop(), `${n}:end without start`).toBe(n) }
    }
    expect(open).toEqual([])
  })
})
