// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PAGES, shellOf } from './Shell'

const NAMES = { '': 'Today', projects: 'Projects', work: 'Work', rules: 'Rules', team: 'Team', tools: 'Tools', settings: 'Settings' } as const
const locale = (l: string): Record<string, string> => JSON.parse(readFileSync(`src/locales/${l}/workspace.json`, 'utf8').replace(/^\uFEFF/, ''))
describe('the first instant of the workspace', () => {
  it('its words are the ones of the menu, in the ten languages', () => {
    const all = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th'].map(locale)
    for (const p of PAGES) expect(p.said.split('|')).toEqual([NAMES[p.id], ...all.map((d) => (d[NAMES[p.id]] ?? NAMES[p.id]).replace(/'/g, '’'))])
  })
  it('is only for the pages of the menu', () => {
    expect(shellOf('/workspace')).toEqual({ id: '', whole: true }); expect(shellOf('/workspace/work/')).toEqual({ id: 'work', whole: true }); expect(shellOf('/workspace/projects/p_1/round/d_2')).toEqual({ id: 'projects', whole: false })
    for (const x of ['/workspace/join/abc', '/workspace/meeting/3', '/workspaces', '/']) expect(shellOf(x), x).toBeNull()
  })
})
