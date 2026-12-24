// @vitest-environment jsdom
// The words of these folders, what leaves with a link, and which button is the main one.
import { readdirSync, readFileSync } from 'node:fs'
import { Blob as NodeBlob } from 'node:buffer'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { openSheet } from '../../../../../lib/workspace/round-send/link-open'
import { MAX_MAILTO } from '../../../../../lib/workspace/round-send/mail'
import type { LinkSheet } from '../../../../../lib/workspace/round-send/types'
import { LANGS } from '../../projects/strings'
import { linkOf, linkUrl, mailFor, rulesUrl } from './out'
import { isSendPath, sendPath } from './SendBar'
import { saidText } from './said'
import { DICT, sayT } from './strings'

// The one of jsdom has no stream().
vi.stubGlobal('Blob', NodeBlob)

const DIR = join(process.env.R ?? process.cwd(), 'src/components/workspace/sections/round')
const code = ['send', 'cost'].flatMap((d) => readdirSync(join(DIR, d)).filter((f) => /\.tsx?$/.test(f) && f !== 'strings.ts' && !f.includes('.test.')).map((f) => readFileSync(join(DIR, d, f), 'utf8'))).join('\n') + readFileSync(join(DIR, 'RoundPage.tsx'), 'utf8')

describe('the words', () => {
  it('are in the ten languages, with the same holes', () => {
    const holes = (t: string): string[] => (t.match(/\{\{\w+\}\}/g) ?? []).sort()
    for (const [en, row] of Object.entries(DICT)) { expect(row, en).toHaveLength(LANGS.length); for (const t of row) { expect(t.trim(), en).toBeTruthy(); expect(holes(t), `${en} → ${t}`).toEqual(holes(en)) } }
    expect(sayT('es-MX', 'Send {{label}}', { label: 'P02' })).toBe('Enviar P02')
  })
  it('are all used and none is missing', () => {
    const said = new Set([...code.matchAll(/\bs\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
    expect([...said].filter((x) => !DICT[x])).toEqual([])
    expect(Object.keys(DICT).filter((x) => !said.has(x))).toEqual([])
  })
  it('never say that the app sent something', () => { for (const [en] of Object.entries(DICT)) expect(en).not.toMatch(/\bsent\b/i) })
})

const sheet = (n: number, els = 3): LinkSheet => ({ v: 1, project: 'Casa Ivo', version: 'P02', date: '2026-12-20', from: 'Joel', who: 'Marta', items: Array.from({ length: n }, (_, i) => ({ n: i + 1, title: `Muro sin nombre ${i * 7919}`, priority: 'normal', els: Array.from({ length: els }, (_, k): [string, string, string, string] => [`Muro ${i * 131 + k}`, 'IFCWALL', 'Planta 1', `1Ab${i * 7}${k * 13}xYz`]) })) })

describe('the link', () => {
  it('opens for somebody without the switch', () => {
    expect(linkUrl('abc', undefined)).toBe(`${location.origin}/round/?round=1#l=abc`)
    expect(linkUrl('abc', 'true')).toBe(`${location.origin}/round/#l=abc`)
    expect([rulesUrl('abc'), rulesUrl('', 'true')]).toEqual([`${location.origin}/round/?round=1#k=abc`, `${location.origin}/round/#k`])
  })
  it('says what did not fit', async () => {
    expect(await linkOf(sheet(2))).toMatchObject({ issues: 0, elements: false })
    const big = await linkOf(sheet(400, 6))
    expect(big.url.length).toBeLessThanOrEqual(6000)
    expect(big.issues > 0 || big.elements).toBe(true)
  })
  it('goes in a mail that opens, shorter if it must', async () => {
    const body = (url: string): string => `Hola, Marta:\n\nTienes ${40} incidencias.\n\n${url}`
    for (const s of [sheet(2), sheet(60, 6)]) {
      const to = (await mailFor('Casa Ivo · P02', body, s, await linkOf(s)))!
      expect(to.length).toBeLessThanOrEqual(MAX_MAILTO)
      const url = new URLSearchParams(to.slice(8)).get('body')!.split('\r\n').pop()!, back = (await openSheet(url.split('#l=')[1]))!
      expect(back.items.length + (back.more ?? 0)).toBe(s.items.length)
    }
    const s = sheet(3); expect(await mailFor('x', (u) => 'ñ'.repeat(1500) + u, s, await linkOf(s))).toBeNull()
  })
  it('has an address of its own', () => { expect(isSendPath(sendPath('p', 'd'))).toBe(true); expect(isSendPath('/workspace/projects/p/round/send')).toBe(false) })
})

it('what they said is always theirs, and a version that says otherwise only says what it found', () => {
  const say: Parameters<typeof saidText>[0] = (k, v) => sayT('es', k, v as Record<string, string | number> | undefined), marta = { what: 'done' as const, by: 'Marta', label: 'v3' }
  expect([saidText(say, marta), saidText(say, marta, 'v4'), saidText(say, { ...marta, what: 'question' }, 'v4')]).toEqual(['Marta dice que está hecha (v3)', 'Marta dijo que estaba hecha en la v3. En la v4 sigue ahí.', 'Marta necesita hablarlo (v3)'])
})
