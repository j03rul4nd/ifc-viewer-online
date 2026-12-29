import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'

const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
/** «…never leave this device / your computer», as each language used to say it. */
const NEVER = /never leave|nunca salen|no salen de|nie\.|verlassen|quittent|nunca saem|não saem|non lasciano|no surten|不会离开|から出ません|外に出る|ไม่ออกจาก|nothing uploaded|sin subir nada/i

describe('the Compare window', () => {
  it.each(LANGS)('%s: says files are not uploaded unless you choose to', (l) => {
    const { rc } = JSON.parse(readFileSync(`src/locales/${l}/compare.json`, 'utf8')) as { rc: { local: string; tour: { local: { title: string; body: string } } } }
    for (const s of [rc.local, rc.tour.local.title, rc.tour.local.body]) expect(s).not.toMatch(NEVER)
    if (l === 'en') expect(rc.local).toContain('not uploaded unless you choose to')
    if (l === 'es') expect(rc.local).toContain('no se suben salvo que tú lo elijas')
  })

  // A server started from another folder read that folder's Tailwind config and
  // sources: the light theme's card colour was missing, dark text on a dark card.
  it('gets its light theme colours wherever the server is started from', () => {
    const url = (f: string): string => JSON.stringify(pathToFileURL(resolve(f)).href)
    const script = `
      import { createRequire } from 'node:module'
      const require = createRequire(${url('package.json')})
      const { default: conf } = await import(${url('postcss.config.js')})
      const plugins = [require('tailwindcss')(conf.plugins.tailwindcss)]
      process.stdout.write((await require('postcss')(plugins).process('@tailwind utilities', { from: undefined })).css)`
    const css = execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: tmpdir(), encoding: 'utf8', maxBuffer: 1 << 26 })
    expect(css).toContain('[data-theme=light] .\\[\\[data-theme\\=light\\]_\\&\\]\\:bg-\\[var\\(--bg-surface\\)\\]')
  }, 180_000) // the whole style sheet: 50 s on a busy machine
})
