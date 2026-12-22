// ─── search locale key-parity test ────────────────────────────────────────────
// The search box builds its keys at runtime (`commands.${id}.label`,
// `kinds.${id}`), so a missing one renders as the raw key. And a command whose
// label another command shares cannot be told apart in the list.

import { describe, expect, it } from 'vitest'
import { COMMANDS, COMMAND_GROUPS } from '../lib/command-search/commands'
import { ELEMENT_KINDS } from '../lib/command-search/ifc-words'

type Json = { [k: string]: string | Json }
const files = import.meta.glob<{ default: Json }>('./*/search.json', { eager: true })
const flatten = (o: Json, p = ''): Record<string, string> => Object.fromEntries(Object.entries(o).flatMap(([k, v]): Array<[string, string]> =>
  typeof v === 'string' ? [[`${p}${k}`, v]] : Object.entries(flatten(v, `${p}${k}.`))))
const ALL = Object.fromEntries(Object.entries(files).map(([path, m]) => [path.split('/')[1], flatten(m.default)]))
const params = (s: string): string => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join()

describe('search locales', () => {
  it('all ten carry the same keys and the same {{params}}', () => {
    expect(Object.keys(ALL)).toHaveLength(10)
    for (const [lang, d] of Object.entries(ALL)) {
      expect(Object.keys(d).sort(), lang).toEqual(Object.keys(ALL.en).sort())
      for (const [k, v] of Object.entries(d)) {
        expect(v.trim(), `${lang}.${k}`).not.toBe('')
        expect(params(v), `${lang}.${k}`).toBe(params(ALL.en[k]))
        expect(v, `${lang}.${k}`).not.toContain('—')
      }
    }
  })
  it('names every command and every kind of element, each label once', () => {
    for (const [lang, d] of Object.entries(ALL)) {
      for (const c of COMMANDS) { expect(d[`commands.${c.id}.label`], `${lang}.${c.id}`).toBeTruthy(); expect(COMMAND_GROUPS).toContain(c.group) }
      for (const k of ELEMENT_KINDS) expect(d[`kinds.${k.id}`], `${lang}.${k.id}`).toBeTruthy()
      const labels = COMMANDS.map((c) => d[`commands.${c.id}.label`])
      expect(new Set(labels).size, lang).toBe(labels.length)
    }
  })
})
