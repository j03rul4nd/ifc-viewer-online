import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
// @ts-expect-error plain .mjs script
import { LANGS, SVG_TEXTS, svgFile, translateSvg } from './build-blog-svgs.mjs'

describe('blog SVG diagrams per language', () => {
  for (const name of Object.keys(SVG_TEXTS)) it(`${name} is up to date (node scripts/og/build-blog-svgs.mjs)`, () => {
    for (const row of Object.values(SVG_TEXTS[name]) as string[][]) expect(row).toHaveLength(LANGS.length)
    for (const lang of LANGS) expect(readFileSync(svgFile(name, lang), 'utf8'), lang).toBe(translateSvg(name, lang))
  })
})
