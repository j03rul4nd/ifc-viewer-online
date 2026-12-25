// @vitest-environment node
// The cards of these figures quote IFC files: every quoted piece must be there.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
// @ts-expect-error plain script module
import { FILE_FIGURES } from './figures-files.mjs'

const NEW_VALUES: Record<string, string> = { "'North wall'": "'Hello World Wall 01'", 'WAL-240-Masonry': 'WAL-200-Masonry' }
const OLDER = 'public/samples/ifc/planter-ifc2x3.ifc'

/** The line of the file with this number, spaces out. */
const lineOf = (files: string[], id: string) => files.map((f) => f.match(new RegExp(`^${id}\\s*=.*$`, 'm'))?.[0].replace(/\s*=\s*/, '=') ?? '')

describe('figures that quote a file', () => {
  for (const f of FILE_FIGURES as { slug: string; model: string; code?: { lines: string[] }[] }[]) {
    if (!f.code) continue
    it(`${f.slug} quotes lines of its file`, () => {
      const files = [f.model, ...(f.slug.startsWith('ifc2x3') ? [OLDER] : [])].map((p) => readFileSync(p, 'latin1'))
      for (const quoted of f.code!.flatMap((c) => c.lines)) {
        let text = quoted.replace(/^[-+]/, '')
        // The new line of an edit is the old one with the new value.
        if (quoted.startsWith('+')) for (const [now, before] of Object.entries(NEW_VALUES)) text = text.replace(now, before)
        const lines = lineOf(files, text.match(/^#\d+/)![0])
        const pieces = text.split('…').filter(Boolean)
        const found = lines.some((line) => {
          let at = 0
          return pieces.every((p) => { const i = line.indexOf(p, at); at = i + p.length; return i >= 0 })
        })
        expect(found, `${quoted}\n${lines.join('\n')}`).toBe(true)
      }
    })
  }
})
