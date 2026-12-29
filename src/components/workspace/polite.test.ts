// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// German says Sie and French says vous, in every sheet of words. The talk of the
// example's colleagues (example/corner) is theirs, and they know each other.
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.ts$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []))
const rows = ['src/components', 'src/lib'].flatMap(files).filter((f) => !f.replace(/\\/g, '/').includes('example/corner')).flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l) => l.split('|')).filter((c) => c.length === 10).map((c) => ({ f, fr: c[3], de: c[4] })))
const DU = /(?<![\p{L}])(du|dein(?:e[mnrs]?)?|dich|dir|euch|euer|eure[mnrs]?)(?![\p{L}])/iu
const TU = /(?<![\p{L}])(tu|toi|tes|réponds|envoie-|réessaie|peux-tu|colle-l|ouvre-l|vérifie-l)(?![\p{L}]*\p{Lu})/iu

it('nobody is said du or tu in what the program writes', () => {
  expect(rows.length).toBeGreaterThan(3000)
  expect(rows.filter((r) => DU.test(r.de)).map((r) => `${r.f}: ${r.de}`)).toEqual([])
  expect(rows.filter((r) => TU.test(r.fr) || /(?:^|[.:;] )envoie /iu.test(r.fr)).map((r) => `${r.f}: ${r.fr}`)).toEqual([])
})
it('nor in the older texts', () => {
  const de = Object.values(JSON.parse(readFileSync('src/locales/de/workspace.json', 'utf8')) as Record<string, unknown>).filter((x): x is string => typeof x === 'string'); expect(de.length).toBeGreaterThan(500)
  expect(de.filter((x) => DU.test(x))).toEqual([])
})
